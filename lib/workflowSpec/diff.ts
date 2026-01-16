import type { WorkflowSnapshot, WorkflowNode, DiffItem, Diff } from "./schema";

const COMPARABLE_FIELDS: (keyof WorkflowNode)[] = [
  "type",
  "title",
  "description",
  "owner",
  "next",
  "yes_next",
  "no_next",
];

export function computeDiff(
  oldSnapshot: WorkflowSnapshot | null,
  newSnapshot: WorkflowSnapshot
): Diff {
  const items: DiffItem[] = [];

  const oldNodesMap = new Map<string, WorkflowNode>();
  const newNodesMap = new Map<string, WorkflowNode>();

  if (oldSnapshot) {
    for (const node of oldSnapshot.nodes) {
      oldNodesMap.set(node.node_id, node);
    }
  }

  for (const node of newSnapshot.nodes) {
    newNodesMap.set(node.node_id, node);
  }

  // Find removed nodes
  if (oldSnapshot) {
    for (const [nodeId, oldNode] of oldNodesMap) {
      if (!newNodesMap.has(nodeId)) {
        items.push({
          type: "removed",
          node_id: nodeId,
          old_value: oldNode.title,
        });
      }
    }
  }

  // Find added and modified nodes
  for (const [nodeId, newNode] of newNodesMap) {
    const oldNode = oldNodesMap.get(nodeId);

    if (!oldNode) {
      items.push({
        type: "added",
        node_id: nodeId,
        new_value: newNode.title,
      });
    } else {
      // Check for modifications
      for (const field of COMPARABLE_FIELDS) {
        const oldValue = oldNode[field];
        const newValue = newNode[field];

        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
          items.push({
            type: "modified",
            node_id: nodeId,
            field,
            old_value: oldValue,
            new_value: newValue,
          });
        }
      }

      // Check inputs and outputs arrays
      if (JSON.stringify(oldNode.inputs) !== JSON.stringify(newNode.inputs)) {
        items.push({
          type: "modified",
          node_id: nodeId,
          field: "inputs",
          old_value: oldNode.inputs,
          new_value: newNode.inputs,
        });
      }

      if (JSON.stringify(oldNode.outputs) !== JSON.stringify(newNode.outputs)) {
        items.push({
          type: "modified",
          node_id: nodeId,
          field: "outputs",
          old_value: oldNode.outputs,
          new_value: newNode.outputs,
        });
      }
    }
  }

  // Generate summary
  const added = items.filter((i) => i.type === "added").length;
  const removed = items.filter((i) => i.type === "removed").length;
  const modified = items.filter((i) => i.type === "modified").length;

  const parts: string[] = [];
  if (added > 0) parts.push(`${added} node${added > 1 ? "s" : ""} added`);
  if (removed > 0) parts.push(`${removed} node${removed > 1 ? "s" : ""} removed`);
  if (modified > 0) parts.push(`${modified} field${modified > 1 ? "s" : ""} modified`);

  const summary = parts.length > 0 ? parts.join(", ") : "No changes";

  return { items, summary };
}
