import { admin, member, superadmin } from "@/routes/role-settings";

export function getSettingsPath(roleName?: string | null): string {
  if (roleName === "super_admin") {
    return superadmin.url();
  }

  if (roleName === "member") {
    return member.url();
  }

  return admin.url();
}

export function isSettingsPath(path: string): boolean {
  return (
    path === "/settings" ||
    path === admin.url() ||
    path === member.url() ||
    path === superadmin.url()
  );
}
