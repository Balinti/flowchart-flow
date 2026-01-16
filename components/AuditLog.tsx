"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

interface AuditEvent {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  created_at: string;
  actor_id: string | null;
}

interface AuditLogProps {
  workflowId: string;
  versionId?: string;
}

export function AuditLog({ workflowId, versionId }: AuditLogProps) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, [workflowId, versionId]);

  const loadEvents = async () => {
    const supabase = createClient();

    let query = supabase
      .from("audit_events")
      .select("*")
      .eq("workflow_id", workflowId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (versionId) {
      query = query.eq("version_id", versionId);
    }

    const { data } = await query;
    setEvents(data || []);
    setLoading(false);
  };

  const formatEventType = (type: string) => {
    return type
      .split(".")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="space-y-3">
            <div className="h-4 bg-gray-200 rounded w-full"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Audit Log</h2>

      {events.length === 0 ? (
        <p className="text-gray-500">No audit events recorded.</p>
      ) : (
        <div className="space-y-4">
          {events.map((event) => (
            <div
              key={event.id}
              className="flex items-start gap-4 pb-4 border-b border-gray-100 last:border-0"
            >
              <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900">
                    {formatEventType(event.type)}
                  </span>
                  <span className="text-xs text-gray-400">
                    {new Date(event.created_at).toLocaleString()}
                  </span>
                </div>
                {event.payload && Object.keys(event.payload).length > 0 && (
                  <div className="mt-1 text-sm text-gray-500">
                    {Object.entries(event.payload).map(([key, value]) => (
                      <span key={key} className="mr-4">
                        {key}: {String(value)}
                      </span>
                    ))}
                  </div>
                )}
                {event.actor_id && (
                  <span className="text-xs text-gray-400">
                    by {event.actor_id.slice(0, 8)}...
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
