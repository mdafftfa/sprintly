import { admin, member, superadmin } from "@/routes/role";

export function getDashboardPath(roleName?: string | null): string {
  if (roleName === "super_admin") {
    return superadmin.url();
  }

  if (roleName === "member") {
    return member.url();
  }

  return admin.url();
}

/** Halaman daftar workspace sesuai role (member punya rute sendiri). */
export function getWorkspacePath(roleName?: string | null): string {
  if (roleName === "member") {
    return "/member/workspace";
  }

  if (roleName === "super_admin") {
    return "/superadmin/workspace";
  }

  return "/admin/workspace";
}
