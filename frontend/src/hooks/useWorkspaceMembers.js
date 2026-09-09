// src/hooks/useWorkspaceMembers.js
import { useState, useEffect, useCallback } from "react";
import api from "../services/api";

/**
 * Ambil daftar owner + member sebuah workspace.
 *
 * Dipakai di dua tempat yang sebelumnya masing-masing nulis logic fetch-nya
 * sendiri: CardModal (buat dropdown "+ Tambah assignee") dan DashboardPage
 * (buat modal "Kelola Member"). Sekarang tinggal panggil hook ini.
 *
 * @param {string|null|undefined} workspaceId - kalau falsy, hook tidak fetch apa-apa.
 */
export function useWorkspaceMembers(workspaceId) {
  const [owner, setOwner] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!workspaceId) {
      setOwner(null);
      setMembers([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(`/workspaces/${workspaceId}/members`);
      setOwner(data.workspace.owner);
      setMembers(data.workspace.members || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Bentuk flat (owner + semua member jadi satu array User) — praktis buat
  // dropdown assignee yang nggak peduli siapa owner siapa member.
  const allUsers = [owner, ...members.map((m) => m.user)].filter(Boolean);

  return { owner, members, allUsers, loading, error, reload };
}
