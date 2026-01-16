"use client";

import { useState } from "react";
import type { LocalComment } from "@/lib/storage/anon";

interface CommentsPanelProps {
  nodeId: string | null;
  comments: LocalComment[];
  onAddComment: (nodeId: string, body: string) => Promise<void>;
}

export function CommentsPanel({ nodeId, comments, onAddComment }: CommentsPanelProps) {
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!nodeId || !newComment.trim()) return;

    setSubmitting(true);
    try {
      await onAddComment(nodeId, newComment.trim());
      setNewComment("");
    } finally {
      setSubmitting(false);
    }
  };

  if (!nodeId) {
    return (
      <div className="p-4 text-center text-gray-500">
        <p>Select a step to view and add comments</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <h2 className="font-medium text-gray-900">Comments</h2>
        <p className="text-sm text-gray-500">
          {comments.length} comment{comments.length !== 1 ? "s" : ""} on this step
        </p>
      </div>

      {/* Comments list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {comments.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-4">
            No comments yet. Be the first to comment!
          </p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="bg-gray-50 rounded-lg p-3">
              <p className="text-sm text-gray-900 whitespace-pre-wrap">{comment.body}</p>
              <p className="text-xs text-gray-400 mt-2">
                {new Date(comment.createdAt).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Add comment form */}
      <div className="p-4 border-t bg-gray-50">
        <textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment..."
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        />
        <button
          onClick={handleSubmit}
          disabled={!newComment.trim() || submitting}
          className="mt-2 w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
        >
          {submitting ? "Adding..." : "Add comment"}
        </button>
      </div>
    </div>
  );
}
