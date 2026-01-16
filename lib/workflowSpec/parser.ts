import { v4 as uuidv4 } from "uuid";
import type { WorkflowNode, WorkflowSnapshot } from "./schema";

function detectNodeType(text: string): "step" | "decision" {
  const decisionPatterns = [
    /\bif\b/i,
    /\belse\b/i,
    /\?$/,
    /yes\s*\/\s*no/i,
    /\bdecision\b/i,
    /\bchoose\b/i,
    /\bdetermine\b/i,
  ];

  for (const pattern of decisionPatterns) {
    if (pattern.test(text)) {
      return "decision";
    }
  }
  return "step";
}

export function parseMarkdown(markdown: string): WorkflowSnapshot {
  const lines = markdown.split("\n").filter((l) => l.trim());
  const nodes: WorkflowNode[] = [];

  // Add start node
  const startId = uuidv4();
  nodes.push({
    node_id: startId,
    type: "start",
    title: "Start",
    next: null,
  });

  let previousNodeId = startId;
  let yPosition = 0;

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip empty lines and markdown headers that are just titles
    if (!trimmed || trimmed.startsWith("# ")) continue;

    let title = trimmed;

    // Handle headings
    if (trimmed.startsWith("## ") || trimmed.startsWith("### ")) {
      title = trimmed.replace(/^#{2,3}\s*/, "");
    }
    // Handle list items
    else if (trimmed.match(/^[-*]\s+/) || trimmed.match(/^\d+\.\s+/)) {
      title = trimmed.replace(/^[-*]\s+/, "").replace(/^\d+\.\s+/, "");
    }
    // Skip lines that don't look like steps
    else if (title.length < 3) {
      continue;
    }

    const nodeType = detectNodeType(title);
    const nodeId = uuidv4();
    yPosition += 100;

    const node: WorkflowNode = {
      node_id: nodeId,
      type: nodeType,
      title: title,
      position: { x: 0, y: yPosition },
    };

    if (nodeType === "decision") {
      node.yes_next = null;
      node.no_next = null;
    } else {
      node.next = null;
    }

    // Link previous node to this one
    const prevNode = nodes.find((n) => n.node_id === previousNodeId);
    if (prevNode) {
      if (prevNode.type === "decision") {
        if (!prevNode.yes_next) {
          prevNode.yes_next = nodeId;
        } else if (!prevNode.no_next) {
          prevNode.no_next = nodeId;
        }
      } else {
        prevNode.next = nodeId;
      }
    }

    nodes.push(node);
    previousNodeId = nodeId;
  }

  // Add end node
  const endId = uuidv4();
  nodes.push({
    node_id: endId,
    type: "end",
    title: "End",
    position: { x: 0, y: yPosition + 100 },
  });

  // Link last node to end
  const lastNode = nodes.find((n) => n.node_id === previousNodeId);
  if (lastNode && lastNode.type !== "end") {
    if (lastNode.type === "decision") {
      if (!lastNode.yes_next) lastNode.yes_next = endId;
      if (!lastNode.no_next) lastNode.no_next = endId;
    } else {
      lastNode.next = endId;
    }
  }

  return {
    version: 1,
    nodes,
    metadata: {
      created_at: new Date().toISOString(),
    },
  };
}

export function parseCSV(csv: string): WorkflowSnapshot {
  const lines = csv.split("\n").filter((l) => l.trim());
  if (lines.length === 0) {
    return {
      version: 1,
      nodes: [],
      metadata: { created_at: new Date().toISOString() },
    };
  }

  const headerLine = lines[0];
  const headers = headerLine.split(",").map((h) => h.trim().toLowerCase());

  const stepIdx = headers.indexOf("step");
  const titleIdx = headers.indexOf("title");
  const ownerIdx = headers.indexOf("owner");
  const inputsIdx = headers.indexOf("inputs");
  const outputsIdx = headers.indexOf("outputs");
  const decisionIdx = headers.indexOf("decision");
  const nextYesIdx = headers.indexOf("next_yes");
  const nextNoIdx = headers.indexOf("next_no");

  const nodes: WorkflowNode[] = [];
  const idMap: Record<string, string> = {};

  // Add start node
  const startId = uuidv4();
  nodes.push({
    node_id: startId,
    type: "start",
    title: "Start",
    next: null,
  });

  // First pass: create all nodes and map step numbers to UUIDs
  let yPosition = 0;
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",").map((v) => v.trim());
    const stepNum = stepIdx >= 0 ? values[stepIdx] : String(i);
    const nodeId = uuidv4();
    idMap[stepNum] = nodeId;
    yPosition += 100;

    const isDecision = decisionIdx >= 0 && values[decisionIdx]?.toLowerCase() === "yes";

    const node: WorkflowNode = {
      node_id: nodeId,
      type: isDecision ? "decision" : "step",
      title: titleIdx >= 0 ? values[titleIdx] || `Step ${stepNum}` : `Step ${stepNum}`,
      position: { x: 0, y: yPosition },
    };

    if (ownerIdx >= 0 && values[ownerIdx]) {
      node.owner = values[ownerIdx];
    }

    if (inputsIdx >= 0 && values[inputsIdx]) {
      node.inputs = values[inputsIdx].split(";").map((s) => s.trim());
    }

    if (outputsIdx >= 0 && values[outputsIdx]) {
      node.outputs = values[outputsIdx].split(";").map((s) => s.trim());
    }

    nodes.push(node);
  }

  // Add end node
  const endId = uuidv4();
  yPosition += 100;
  nodes.push({
    node_id: endId,
    type: "end",
    title: "End",
    position: { x: 0, y: yPosition },
  });

  // Second pass: link nodes
  let previousNodeId = startId;
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",").map((v) => v.trim());
    const stepNum = stepIdx >= 0 ? values[stepIdx] : String(i);
    const nodeId = idMap[stepNum];
    const node = nodes.find((n) => n.node_id === nodeId);

    if (!node) continue;

    const isDecision = decisionIdx >= 0 && values[decisionIdx]?.toLowerCase() === "yes";

    if (isDecision) {
      const yesNext = nextYesIdx >= 0 ? values[nextYesIdx] : null;
      const noNext = nextNoIdx >= 0 ? values[nextNoIdx] : null;
      node.yes_next = yesNext && idMap[yesNext] ? idMap[yesNext] : endId;
      node.no_next = noNext && idMap[noNext] ? idMap[noNext] : endId;
    } else {
      // Get next step number
      const nextStepNum = String(parseInt(stepNum) + 1);
      node.next = idMap[nextStepNum] || endId;
    }

    // Link previous node to this one
    const prevNode = nodes.find((n) => n.node_id === previousNodeId);
    if (prevNode && prevNode.node_id !== nodeId) {
      if (prevNode.type === "start" || prevNode.type === "step") {
        prevNode.next = nodeId;
      }
    }

    previousNodeId = nodeId;
  }

  return {
    version: 1,
    nodes,
    metadata: {
      created_at: new Date().toISOString(),
    },
  };
}

export function parseInput(input: string): WorkflowSnapshot {
  const trimmed = input.trim();

  // Detect CSV by checking if first line looks like headers
  const firstLine = trimmed.split("\n")[0];
  const hasCommas = firstLine.includes(",");
  const looksLikeCSVHeaders = hasCommas &&
    (firstLine.toLowerCase().includes("step") ||
     firstLine.toLowerCase().includes("title"));

  if (looksLikeCSVHeaders) {
    return parseCSV(trimmed);
  }

  return parseMarkdown(trimmed);
}
