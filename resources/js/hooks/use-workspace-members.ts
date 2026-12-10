"use client";

import * as React from "react";

import api from "@/lib/api";
import type { User, WorkspaceMember } from "@/types";

/**
 * Ambil daftar owner + member sebuah workspace.
 *
 * Dipakai di dua tempat: CardModal (dropdown "+ Tambah assignee") dan
 * DashboardPage (modal "Kelola Member").
 *
 * @param workspaceId - kalau falsy, hook tidak fetch apa-apa.
 */
export function useWorkspaceMembers(workspaceId?: string | null) {
  const [owner, setOwner] = React.useState<User | null>(null);
  const [members, setMembers] = React.useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);

  const reload = React.useCallback(async () => {
    if (!workspaceId) {
      setOwner(null);
      setMembers([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{
        workspace: { owner: User | null; members?: WorkspaceMember[] };
      }>(`/workspaces/${workspaceId}/members`);
      setOwner(data.workspace.owner);
      setMembers(data.workspace.members || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  React.useEffect(() => {
    reload();
  }, [reload]);

  // Bentuk flat (owner + member yang SUDAH accepted) — dipakai buat dropdown
  // assignee. Member berstatus "pending" sengaja tidak ikut.
  const allUsers = React.useMemo(
    () =>
      [
        owner,
        ...members
          .filter((m) => m.status === "accepted")
          .map((m) => m.user),
      ].filter((u): u is User => Boolean(u)),
    [owner, members],
  );

  return { owner, members, allUsers, loading, error, reload };
}
