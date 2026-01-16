import { z } from "zod";

export const NodeTypeSchema = z.enum(["step", "decision", "start", "end"]);

export const WorkflowNodeSchema = z.object({
  node_id: z.string().uuid(),
  type: NodeTypeSchema,
  title: z.string().min(1),
  description: z.string().optional(),
  owner: z.string().optional(),
  inputs: z.array(z.string()).optional(),
  outputs: z.array(z.string()).optional(),
  // For decision nodes
  yes_next: z.string().uuid().nullable().optional(),
  no_next: z.string().uuid().nullable().optional(),
  // For step nodes
  next: z.string().uuid().nullable().optional(),
  // Position for visualization
  position: z.object({
    x: z.number(),
    y: z.number(),
  }).optional(),
});

export const WorkflowSnapshotSchema = z.object({
  version: z.literal(1),
  nodes: z.array(WorkflowNodeSchema),
  metadata: z.object({
    created_at: z.string(),
    created_by: z.string().optional(),
  }),
});

export const DiffItemSchema = z.object({
  type: z.enum(["added", "removed", "modified"]),
  node_id: z.string().uuid(),
  field: z.string().optional(),
  old_value: z.unknown().optional(),
  new_value: z.unknown().optional(),
});

export const DiffSchema = z.object({
  items: z.array(DiffItemSchema),
  summary: z.string(),
});

export type NodeType = z.infer<typeof NodeTypeSchema>;
export type WorkflowNode = z.infer<typeof WorkflowNodeSchema>;
export type WorkflowSnapshot = z.infer<typeof WorkflowSnapshotSchema>;
export type DiffItem = z.infer<typeof DiffItemSchema>;
export type Diff = z.infer<typeof DiffSchema>;
