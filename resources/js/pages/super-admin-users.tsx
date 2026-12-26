"use client";

import * as React from "react";
import { Mail, Pencil, Plus, Search, UserCheck, Users, UserX } from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { EmptyState } from "@/components/layout/empty-state";
import { Metric, MetricGrid } from "@/components/layout/metric";
import { SectionCard } from "@/components/layout/section-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";

type ManagedUser = {
  id: string;
  name: string;
  email: string;
  giteaUsername?: string | null;
  isActive?: boolean;
  emailVerified?: boolean;
  pendingVerification?: boolean;
  role?: { name: string; label: string; permissions: string[] } | null;
};

type RoleOption = {
  id: string;
  name: string;
  label: string;
};

const ROLE_BADGE: Record<string, "blue" | "purple" | "slate"> = {
  super_admin: "blue",
  admin: "purple",
  member: "slate",
};

export default function SuperAdminUsersPage() {
  const { user: currentUser } = useAuth();
  const confirm = useConfirm();

  const [users, setUsers] = React.useState<ManagedUser[]>([]);
  const [roles, setRoles] = React.useState<RoleOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const [resendingId, setResendingId] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [createForm, setCreateForm] = React.useState({
    giteaUsername: "",
    roleId: "",
  });

  const [editingUser, setEditingUser] = React.useState<ManagedUser | null>(null);
  const [savingUser, setSavingUser] = React.useState(false);
  const [editForm, setEditForm] = React.useState({
    name: "",
    email: "",
    giteaUsername: "",
    roleId: "",
    isActive: true,
    password: "",
  });

  const loadUsers = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get<{
        users: ManagedUser[];
        roles: RoleOption[];
      }>("/super-admin/users");

      setUsers(data.users);
      setRoles(data.roles);
      setCreateForm((current) =>
        current.roleId || data.roles.length === 0
          ? current
          : { ...current, roleId: data.roles[0].id },
      );
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, "Daftar pengguna gagal dimuat."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const submitCreateUser = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreating(true);

    try {
      const { data } = await api.post<{ emailSent?: boolean }>(
        "/super-admin/users",
        createForm,
      );
      if (data.emailSent) {
        toast.success("Pengguna dibuat. Email verifikasi sudah dikirim.");
      } else {
        toast.error(
          "Pengguna dibuat, tetapi email verifikasi gagal dikirim. Periksa konfigurasi SMTP.",
        );
      }
      setCreateOpen(false);
      setCreateForm({
        giteaUsername: "",
        roleId: roles[0]?.id ?? "",
      });
      await loadUsers();
    } catch (requestError) {
      toast.error(apiErrorMessage(requestError, "Gagal membuat pengguna"));
    } finally {
      setCreating(false);
    }
  };

  const openEditUser = (managedUser: ManagedUser) => {
    setEditingUser(managedUser);
    setEditForm({
      name: managedUser.name,
      email: managedUser.email,
      giteaUsername: managedUser.giteaUsername ?? "",
      roleId:
        roles.find((role) => role.name === managedUser.role?.name)?.id ?? "",
      isActive: managedUser.isActive !== false,
      password: "",
    });
  };

  const resendVerification = async (managedUser: ManagedUser) => {
    setResendingId(managedUser.id);

    try {
      await api.post(`/super-admin/users/${managedUser.id}/resend-verification`);
      toast.success("Email verifikasi sudah dikirim ulang");
      await loadUsers();
    } catch (requestError) {
      toast.error(
        apiErrorMessage(requestError, "Gagal mengirim ulang email verifikasi"),
      );
    } finally {
      setResendingId(null);
    }
  };

  const toggleActive = async (managedUser: ManagedUser) => {
    const active = managedUser.isActive !== false;

    if (
      !(await confirm({
        title: active
          ? `Nonaktifkan ${managedUser.name}?`
          : `Aktifkan ${managedUser.name}?`,
        description: active
          ? "Akun tidak bisa login sampai diaktifkan kembali."
          : "Akun bisa login kembali sesuai role-nya.",
        confirmLabel: active ? "Nonaktifkan" : "Aktifkan",
        tone: active ? "danger" : "default",
      }))
    ) {
      return;
    }

    setTogglingId(managedUser.id);

    try {
      await api.patch(`/super-admin/users/${managedUser.id}`, {
        isActive: !active,
      });
      toast.success(active ? "Akun dinonaktifkan" : "Akun diaktifkan");
      await loadUsers();
    } catch (requestError) {
      toast.error(
        apiErrorMessage(requestError, "Gagal mengubah status akun"),
      );
    } finally {
      setTogglingId(null);
    }
  };

  const isEditingSelf = editingUser?.id === currentUser?.id;

  const submitEditUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingUser) return;

    setSavingUser(true);

    try {
      const payload: Record<string, unknown> = {
        name: editForm.name,
        email: editForm.email,
        giteaUsername: editForm.giteaUsername,
      };

      if (!isEditingSelf) {
        payload.roleId = editForm.roleId;
        payload.isActive = editForm.isActive;
      }

      if (editForm.password.trim() !== "") {
        payload.password = editForm.password;
      }

      await api.patch(`/super-admin/users/${editingUser.id}`, payload);
      toast.success("Pengguna berhasil diperbarui");
      setEditingUser(null);
      await loadUsers();
    } catch (requestError) {
      toast.error(apiErrorMessage(requestError, "Gagal memperbarui pengguna"));
    } finally {
      setSavingUser(false);
    }
  };

  const term = query.trim().toLowerCase();
  const filteredUsers = term
    ? users.filter((managedUser) =>
        [managedUser.name, managedUser.email, managedUser.role?.label]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(term)),
      )
    : users;

  const activeCount = users.filter((managedUser) => managedUser.isActive !== false).length;

  return (
    <PageContainer className="py-8 sm:py-10">
      <PageHeader
        title="Pengguna"
        description="Buat akun, atur role, dan nonaktifkan akses pengguna platform."
        actions={
          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="gap-1.5"
          >
            <Plus size={16} /> Tambah pengguna
          </Button>
        }
      />

      <MetricGrid label="Ringkasan pengguna" className="mb-5 grid-cols-3 sm:grid-cols-3">
        <Metric icon={Users} label="Total pengguna" value={users.length} />
        <Metric
          icon={UserCheck}
          label="Aktif"
          value={activeCount}
          tone="success"
        />
        <Metric
          icon={UserX}
          label="Nonaktif"
          value={users.length - activeCount}
          tone="warning"
        />
      </MetricGrid>

      <SectionCard
        title="Daftar pengguna"
        icon={Users}
        count={filteredUsers.length}
        action={
          <div className="relative w-full sm:w-72">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama, email, role..."
              className="h-9 pl-8"
            />
          </div>
        }
      >
        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : error ? (
          <div className="m-5 flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
            <p>{error}</p>
            <Button variant="secondary" size="sm" onClick={() => void loadUsers()}>
              Coba lagi
            </Button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title={term ? "Tidak ada pengguna yang cocok" : "Belum ada pengguna"}
            description={
              term
                ? "Coba kata kunci lain atau kosongkan pencarian."
                : "Tambahkan pengguna baru lewat tombol Tambah pengguna."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table
              aria-label="Daftar pengguna"
              className="w-full min-w-[42rem] border-collapse text-left"
            >
              <thead className="bg-brand-50/60">
                <tr className="text-xs font-semibold text-slate-600">
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Nama
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Email
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Role
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-3">
                    Status
                  </th>
                  <th
                    scope="col"
                    className="border-b border-border px-4 py-3 text-right"
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((managedUser) => {
                  const isSelf = managedUser.id === currentUser?.id;
                  const active = managedUser.isActive !== false;

                  return (
                    <tr
                      key={managedUser.id}
                      className="text-sm transition-colors hover:bg-brand-50/30"
                    >
                      <td className="border-b border-border px-4 py-3 font-medium text-slate-800">
                        <span className="inline-flex items-center gap-1.5">
                          {managedUser.name}
                          {isSelf && (
                            <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                              kamu
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="break-all border-b border-border px-4 py-3 text-slate-600">
                        {managedUser.email}
                      </td>
                      <td className="border-b border-border px-4 py-3">
                        {managedUser.role ? (
                          <Badge
                            color={
                              ROLE_BADGE[managedUser.role.name] ?? "slate"
                            }
                          >
                            {managedUser.role.label}
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="border-b border-border px-4 py-3">
                        {managedUser.pendingVerification ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                            <Mail size={12} /> Menunggu verifikasi
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                              active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {active ? (
                              <UserCheck size={12} />
                            ) : (
                              <UserX size={12} />
                            )}
                            {active ? "Aktif" : "Nonaktif"}
                          </span>
                        )}
                      </td>
                      <td className="border-b border-border px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditUser(managedUser)}
                            className="gap-1.5"
                          >
                            <Pencil size={14} /> Edit
                          </Button>
                          {managedUser.pendingVerification ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={resendingId === managedUser.id}
                              disabled={resendingId !== null}
                              onClick={() => void resendVerification(managedUser)}
                              className="gap-1.5"
                              title="Kirim ulang email verifikasi"
                            >
                              <Mail size={14} /> Kirim ulang
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant={active ? "outline" : "success"}
                            size="sm"
                            loading={togglingId === managedUser.id}
                            disabled={isSelf || togglingId !== null}
                            onClick={() => void toggleActive(managedUser)}
                            title={
                              isSelf
                                ? "Tidak bisa menonaktifkan akun sendiri"
                                : active
                                  ? "Nonaktifkan akun"
                                  : "Aktifkan akun"
                            }
                            className={
                              active
                                ? "gap-1.5 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                                : "gap-1.5"
                            }
                          >
                            {active ? (
                              <>
                                <UserX size={14} /> Nonaktifkan
                              </>
                            ) : (
                              <>
                                <UserCheck size={14} /> Aktifkan
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* Modal tambah */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah pengguna"
        size="sm"
      >
        <form onSubmit={submitCreateUser} className="space-y-4">
          <div>
            <Label htmlFor="new-user-gitea">Username Gitea</Label>
            <Input
              id="new-user-gitea"
              value={createForm.giteaUsername}
              onChange={(event) =>
                setCreateForm({
                  ...createForm,
                  giteaUsername: event.target.value,
                })
              }
              placeholder="mis. daffa-gitea"
              required
              className="mt-1.5"
            />
            <p className="mt-1 text-xs text-slate-500">
              Nama, email, dan avatar diambil dari akun Gitea. Email verifikasi
              dikirim ke email akun Gitea tersebut.
            </p>
          </div>
          <div>
            <Label htmlFor="new-user-role">Role</Label>
            <NativeSelect
              id="new-user-role"
              value={createForm.roleId}
              onChange={(event) =>
                setCreateForm({ ...createForm, roleId: event.target.value })
              }
              required
              className="mt-1.5"
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <p className="rounded-lg border border-border/70 bg-paper/60 px-3 py-2 text-xs leading-5 text-slate-500">
            Pengguna akan menerima <strong>email verifikasi</strong> di email akun
            Gitea untuk memverifikasi akun dan membuat password sendiri.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={creating}>
              Submit
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal edit */}
      <Modal
        open={editingUser !== null}
        onClose={() => setEditingUser(null)}
        title={`Edit pengguna${editingUser ? ` — ${editingUser.name}` : ""}`}
        size="sm"
      >
        <form onSubmit={submitEditUser} className="space-y-4">
          {isEditingSelf && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Ini akunmu. Role & status aktif tidak bisa diubah sendiri.
            </p>
          )}

          <div>
            <Label htmlFor="edit-user-name">Nama</Label>
            <Input
              id="edit-user-name"
              value={editForm.name}
              onChange={(event) =>
                setEditForm({ ...editForm, name: event.target.value })
              }
              required
              minLength={2}
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="edit-user-email">Email</Label>
            <Input
              id="edit-user-email"
              type="email"
              value={editForm.email}
              onChange={(event) =>
                setEditForm({ ...editForm, email: event.target.value })
              }
              required
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="edit-user-gitea">Username Gitea (opsional)</Label>
            <Input
              id="edit-user-gitea"
              value={editForm.giteaUsername}
              onChange={(event) =>
                setEditForm({ ...editForm, giteaUsername: event.target.value })
              }
              placeholder="mis. daffa-gitea"
              className="mt-1.5"
            />
            <p className="mt-1 text-xs text-slate-500">
              Isi agar akun langsung tertaut ke anggota organisasi Gitea.
            </p>
          </div>
          <div>
            <Label htmlFor="edit-user-role">Role</Label>
            <NativeSelect
              id="edit-user-role"
              value={editForm.roleId}
              onChange={(event) =>
                setEditForm({ ...editForm, roleId: event.target.value })
              }
              disabled={isEditingSelf}
              className="mt-1.5"
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor="edit-user-active">Status</Label>
            <NativeSelect
              id="edit-user-active"
              value={editForm.isActive ? "active" : "inactive"}
              onChange={(event) =>
                setEditForm({
                  ...editForm,
                  isActive: event.target.value === "active",
                })
              }
              disabled={isEditingSelf}
              className="mt-1.5"
            >
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor="edit-user-password">Password baru (opsional)</Label>
            <Input
              id="edit-user-password"
              type="password"
              value={editForm.password}
              onChange={(event) =>
                setEditForm({ ...editForm, password: event.target.value })
              }
              minLength={8}
              placeholder="Kosongkan bila tidak diganti"
              className="mt-1.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditingUser(null)}
            >
              Batal
            </Button>
            <Button type="submit" loading={savingUser}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
