"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import { ChevronLeft, Loader2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { useDebounce } from "@/hooks/use-debounce";
import { useWorkspaceMembers } from "@/hooks/use-workspace-members";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { UserAvatar } from "@/components/ui/avatar";
import { Badge, type BadgeColor } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import type { Role, User, Workspace } from "@/types";

const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

const ROLE_BADGE_COLOR: Record<Role, BadgeColor> = {
  owner: "blue",
  admin: "purple",
  member: "slate",
};

export default function WorkspaceMembersPage() {
  const { workspaceId } = usePage<{ workspaceId: string }>().props;
  const { user } = useAuth();

  const [workspace, setWorkspace] = React.useState<Workspace | null>(null);
  const [loading, setLoading] = React.useState(true);

  const {
    owner: ownerInfo,
    members,
    loading: membersLoading,
    reload: reloadMembers,
  } = useWorkspaceMembers(workspaceId);

  const [inviteForm, setInviteForm] = React.useState<{
    email: string;
    role: "member" | "admin";
  }>({ email: "", role: "member" });
  const [inviting, setInviting] = React.useState(false);
  const [removingUserId, setRemovingUserId] = React.useState<string | null>(
    null,
  );

  const [inviteQuery, setInviteQuery] = React.useState("");
  const debouncedInviteQuery = useDebounce(inviteQuery, 300);
  const [inviteResults, setInviteResults] = React.useState<User[]>([]);
  const [searchingInvite, setSearchingInvite] = React.useState(false);
  const [showInviteDropdown, setShowInviteDropdown] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    api
      .get<{ workspaces: Workspace[] }>("/workspaces")
      .then(({ data }) => {
        if (active) {
          setWorkspace(
            data.workspaces.find((item) => item.id === workspaceId) ?? null,
          );
        }
      })
      .catch((error) => {
        toast.error(apiErrorMessage(error, "Gagal memuat workspace"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceId]);

  React.useEffect(() => {
    if (
      !debouncedInviteQuery.trim() ||
      debouncedInviteQuery.trim().length < 2
    ) {
      setInviteResults([]);
      return;
    }

    let active = true;
    setSearchingInvite(true);
    api
      .get<{ users: User[] }>(`/workspaces/${workspaceId}/members/search`, {
        params: { q: debouncedInviteQuery.trim() },
      })
      .then(({ data }) => {
        if (active) setInviteResults(data.users);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setSearchingInvite(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedInviteQuery, workspaceId]);

  const selectInviteCandidate = (candidate: User) => {
    setInviteForm({ ...inviteForm, email: candidate.email });
    setInviteQuery(`${candidate.name} (${candidate.email})`);
    setShowInviteDropdown(false);
  };

  const inviteMember = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inviteForm.email) return;
    setInviting(true);
    try {
      await api.post(`/workspaces/${workspaceId}/members`, inviteForm);
      toast.success("Undangan terkirim! Menunggu member menerima.");
      setInviteForm({ email: "", role: "member" });
      setInviteQuery("");
      setInviteResults([]);
      await reloadMembers();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal menambahkan member"));
    } finally {
      setInviting(false);
    }
  };

  const removeMember = async (targetUserId: string) => {
    const isSelf = targetUserId === user?.id;
    const target = members.find((m) => m.userId === targetUserId);
    const message = isSelf
      ? "Keluar dari workspace ini? Kamu akan kehilangan akses ke semua board di workspace ini."
      : target?.status === "pending"
        ? `Batalkan undangan untuk ${target?.user?.name || "user ini"}?`
        : `Keluarkan ${target?.user?.name || "member ini"} dari workspace?`;

    if (!confirm(message)) return;
    setRemovingUserId(targetUserId);
    try {
      await api.delete(`/workspaces/${workspaceId}/members/${targetUserId}`);
      toast.success("Member dikeluarkan");
      await reloadMembers();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengeluarkan member"));
    } finally {
      setRemovingUserId(null);
    }
  };

  if (loading) return <Spinner size="lg" className="h-64" />;

  if (!workspace) {
    return (
      <PageContainer className="py-10">
        <p className="text-sm text-slate-500">
          Workspace tidak ditemukan.{" "}
          <Link
            href="/admin/workspace"
            className="font-medium text-brand-700 hover:underline"
          >
            Kembali ke workspace
          </Link>
        </p>
      </PageContainer>
    );
  }

  const canManage = workspace.role === "owner" || workspace.role === "admin";

  return (
    <PageContainer className="py-8 sm:py-10">
      <Link
        href="/admin/workspace"
        className="mb-4 inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs text-slate-500 transition-colors hover:bg-secondary hover:text-slate-800"
      >
        <ChevronLeft size={14} /> Workspace
      </Link>

      <PageHeader
        title="Members"
        description={`Anggota tim di workspace ${workspace.name}.`}
      />

      <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_10px_30px_-24px_rgba(26,10,46,0.35)]">
        {membersLoading ? (
          <Spinner size="md" className="py-8" />
        ) : (
          <div className="space-y-2">
            {ownerInfo && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                <UserAvatar
                  name={ownerInfo.name}
                  src={ownerInfo.avatarUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {ownerInfo.name}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {ownerInfo.email}
                  </p>
                </div>
                <Badge color={ROLE_BADGE_COLOR.owner}>
                  {ROLE_LABEL.owner}
                </Badge>
              </div>
            )}

            {members.map((member) => (
              <div
                key={member.userId}
                className="flex items-center gap-3 rounded-lg border border-slate-200 p-3"
              >
                <UserAvatar
                  name={member.user.name}
                  src={member.user.avatarUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {member.user.name}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {member.user.email}
                  </p>
                </div>
                <Badge color={ROLE_BADGE_COLOR[member.role] || "slate"}>
                  {ROLE_LABEL[member.role]}
                </Badge>
                {member.status === "pending" && (
                  <Badge color="yellow">menunggu</Badge>
                )}
                {(canManage || member.userId === user?.id) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeMember(member.userId)}
                    disabled={removingUserId === member.userId}
                    className="size-7 text-red-400 hover:bg-red-50 hover:text-red-600 [&_svg]:size-3.5"
                    title={
                      member.userId === user?.id
                        ? "Keluar dari workspace"
                        : member.status === "pending"
                          ? "Batalkan undangan"
                          : "Keluarkan member"
                    }
                  >
                    {removingUserId === member.userId ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <X size={14} />
                    )}
                  </Button>
                )}
              </div>
            ))}

            {members.length === 0 && (
              <p className="py-4 text-center text-sm text-slate-400">
                Belum ada member selain owner.
              </p>
            )}
          </div>
        )}

        {canManage && (
          <form
            onSubmit={inviteMember}
            className="mt-5 border-t border-slate-200 pt-4"
          >
            <p className="mb-2 text-xs font-medium text-slate-600">
              Undang member baru (harus sudah punya akun)
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Input
                  type="text"
                  required
                  placeholder="Cari nama atau email..."
                  value={inviteQuery}
                  onChange={(event) => {
                    setInviteQuery(event.target.value);
                    setInviteForm({ ...inviteForm, email: "" });
                    setShowInviteDropdown(true);
                  }}
                  onFocus={() => setShowInviteDropdown(true)}
                />
                {showInviteDropdown && inviteQuery.trim().length >= 2 && (
                  <div className="absolute z-10 mt-1 w-full rounded-md border border-slate-200 bg-white shadow-lg">
                    {searchingInvite ? (
                      <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400">
                        <Loader2 size={12} className="animate-spin" /> Mencari...
                      </div>
                    ) : inviteResults.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-slate-400">
                        Tidak ada user yang cocok
                      </p>
                    ) : (
                      inviteResults.map((candidate) => (
                        <Button
                          type="button"
                          key={candidate.id}
                          variant="ghost"
                          onClick={() => selectInviteCandidate(candidate)}
                          className="h-auto w-full justify-start gap-2 rounded-none px-3 py-2 text-left text-sm font-normal"
                        >
                          <UserAvatar
                            name={candidate.name}
                            src={candidate.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-700">
                              {candidate.name}
                            </p>
                            <p className="truncate text-xs text-slate-400">
                              {candidate.email}
                            </p>
                          </div>
                        </Button>
                      ))
                    )}
                  </div>
                )}
              </div>
              <NativeSelect
                value={inviteForm.role}
                onChange={(event) =>
                  setInviteForm({
                    ...inviteForm,
                    role: event.target.value as "member" | "admin",
                  })
                }
                className="w-full sm:w-32"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </NativeSelect>
              <Button type="submit" variant="success" loading={inviting} disabled={!inviteForm.email}>
                <UserPlus size={14} /> Undang
              </Button>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Pilih user dari hasil pencarian dulu sebelum kirim undangan.
            </p>
          </form>
        )}
      </div>
    </PageContainer>
  );
}
