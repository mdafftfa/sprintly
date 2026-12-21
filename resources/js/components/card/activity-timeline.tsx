"use client";

import * as React from "react";

import api from "@/lib/api";
import { ActivityFeed } from "@/components/activity/activity-feed";
import type { ActivityLog } from "@/types";

export function ActivityTimeline({ cardId }: { cardId: string }) {
  const [logs, setLogs] = React.useState<ActivityLog[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get<{ logs: ActivityLog[] }>(`/cards/${cardId}/activity`)
      .then(({ data }) => {
        if (active) setLogs(data.logs);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cardId]);

  return <ActivityFeed logs={logs} loading={loading} />;
}
