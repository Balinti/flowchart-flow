"use client";

import { useState, useEffect } from "react";

interface Approval {
  version_id: string;
  approver_user_id: string;
  status: "pending" | "approved" | "changes_requested";
  decided_at: string | null;
}

interface ApprovalsPanelProps {
  versionId: string;
}

export function ApprovalsPanel({ versionId }: ApprovalsPanelProps) {
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadApprovals();
  }, [versionId]);

  const loadApprovals = async () => {
    try {
      const response = await fetch(`/api/versions/${versionId}/approvals`);
      const data = await response.json();
      setApprovals(data.approvals || []);
    } catch {
      // Ignore errors
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (status: "approved" | "changes_requested") => {
    setSubmitting(true);
    try {
      const response = await fetch(`/api/versions/${versionId}/approvals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      const data = await response.json();
      if (data.error) {
        alert(data.error);
      } else {
        loadApprovals();
      }
    } catch {
      alert("Failed to submit approval");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  const approvedCount = approvals.filter((a) => a.status === "approved").length;
  const changesRequestedCount = approvals.filter(
    (a) => a.status === "changes_requested"
  ).length;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Approvals</h2>

      {/* Summary */}
      <div className="flex gap-4 mb-6">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500"></div>
          <span className="text-sm text-gray-600">
            {approvedCount} approved
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-amber-500"></div>
          <span className="text-sm text-gray-600">
            {changesRequestedCount} changes requested
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gray-300"></div>
          <span className="text-sm text-gray-600">
            {approvals.filter((a) => a.status === "pending").length} pending
          </span>
        </div>
      </div>

      {/* Approval list */}
      {approvals.length > 0 ? (
        <div className="space-y-3 mb-6">
          {approvals.map((approval) => (
            <div
              key={approval.approver_user_id}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
            >
              <span className="text-sm text-gray-600">
                {approval.approver_user_id.slice(0, 8)}...
              </span>
              <span
                className={`px-2 py-0.5 text-xs font-medium rounded ${
                  approval.status === "approved"
                    ? "bg-green-100 text-green-700"
                    : approval.status === "changes_requested"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                {approval.status.replace("_", " ")}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-gray-500 mb-6">No approvals yet.</p>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={() => handleApprove("approved")}
          disabled={submitting}
          className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          Approve
        </button>
        <button
          onClick={() => handleApprove("changes_requested")}
          disabled={submitting}
          className="flex-1 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 transition-colors"
        >
          Request changes
        </button>
      </div>
    </div>
  );
}
