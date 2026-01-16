import { NextResponse } from "next/server";
import { parseInput } from "@/lib/workflowSpec/parser";
import { createClient } from "@/lib/supabase/server";
import type { WorkflowSnapshot } from "@/lib/workflowSpec/schema";

export async function POST(request: Request) {
  try {
    const { input, workspaceId } = await request.json();

    if (!input || typeof input !== "string") {
      return NextResponse.json(
        { error: "Input is required" },
        { status: 400 }
      );
    }

    // Check if we should use AI parsing
    const useAI = !!process.env.OPENAI_API_KEY;

    let snapshot: WorkflowSnapshot;

    if (useAI) {
      // Check AI credits if user is authenticated
      if (workspaceId) {
        const supabase = await createClient();
        const { data: entitlements } = await supabase
          .from("entitlements")
          .select("ai_credits_remaining")
          .eq("workspace_id", workspaceId)
          .single();

        if (entitlements && entitlements.ai_credits_remaining <= 0) {
          // Fall back to deterministic parser
          snapshot = parseInput(input);
          return NextResponse.json({
            snapshot,
            method: "deterministic",
            message: "AI credits exhausted, using deterministic parser",
          });
        }

        // Decrement AI credits
        await supabase
          .from("entitlements")
          .update({
            ai_credits_remaining: (entitlements?.ai_credits_remaining ?? 10) - 1,
            updated_at: new Date().toISOString(),
          })
          .eq("workspace_id", workspaceId);
      }

      // Call OpenAI API
      try {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "system",
                content: `You are a workflow parser. Convert the given SOP/checklist into a structured workflow.

Output a JSON object with:
- version: 1
- nodes: array of workflow nodes
- metadata: { created_at: ISO timestamp }

Each node must have:
- node_id: a UUID v4 string
- type: "start" | "step" | "decision" | "end"
- title: string (the step title)
- description: optional string
- owner: optional string (who is responsible)
- inputs: optional array of strings
- outputs: optional array of strings
- next: UUID of next node (for step nodes) or null
- yes_next: UUID for yes branch (for decision nodes)
- no_next: UUID for no branch (for decision nodes)
- position: { x: number, y: number } for visualization

Always include a "start" node at the beginning and "end" node at the end.
Detect decision points by looking for questions, "if/else" patterns, or "Yes/No" choices.
Link nodes in logical order.

Return ONLY valid JSON, no markdown formatting.`,
              },
              {
                role: "user",
                content: input,
              },
            ],
            temperature: 0.1,
            response_format: { type: "json_object" },
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content;
          if (content) {
            snapshot = JSON.parse(content);
            return NextResponse.json({
              snapshot,
              method: "ai",
            });
          }
        }
      } catch {
        // Fall through to deterministic parser
      }
    }

    // Fallback to deterministic parser
    snapshot = parseInput(input);

    return NextResponse.json({
      snapshot,
      method: "deterministic",
    });
  } catch (error) {
    console.error("Parse error:", error);
    return NextResponse.json(
      { error: "Failed to parse input" },
      { status: 500 }
    );
  }
}
