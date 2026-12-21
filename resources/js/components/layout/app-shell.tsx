"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import {
  BellRing,
  Building2,
  FolderKanban,
  LayoutDashboard,
  Menu,
  ScrollText,
  Settings,
  Users,
  X,
} from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { getDashboardPath, getWorkspacePath } from "@/lib/dashboard-path";
import { getSettingsPath, isSettingsPath } from "@/lib/settings-path";
import { cn } from "@/lib/utils";
import { useNotificationsCount } from "@/hooks/use-notifications-count";
import { BrandLogo } from "@/components/brand/brand-logo";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { TimerWidget } from "@/components/time/timer-widget";

function NavLink({
  href,
  active,
  onNavigate,
  badge,
  children,
}: {
  href: string;
  active: boolean;
  onNavigate?: () => void;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium leading-5 transition-colors",
        active
          ? "bg-white/[0.08] text-white before:absolute before:top-1/2 before:left-0 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-green-500"
          : "text-plum-100/75 hover:bg-white/[0.06] hover:text-white",
      )}
    >
      {children}
      {typeof badge === "number" && badge > 0 && (
        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const notificationsCount = useNotificationsCount();
  const pageUrl = usePage().url;
  const pathname = pageUrl.split(/[?#]/)[0];
  const activeSection = pageUrl.split("#")[1]?.split("?")[0] ?? "";
  const dashboardPath = getDashboardPath(user?.role?.name);
  const settingsPath = getSettingsPath(user?.role?.name);
  const profilePath = user?.id ? `/profile/${user.id}` : null;
  const dashboardLinks =
    user?.role?.name === "super_admin"
      ? [
          {
            label: "Dashboard",
            href: dashboardPath,
            icon: <LayoutDashboard size={18} strokeWidth={1.9} />,
          },
          {
            label: "Workspace",
            href: "/superadmin/workspace",
            icon: <FolderKanban size={18} strokeWidth={1.9} />,
          },
          {
            label: "Organisasi",
            href: "/organizations",
            icon: <Building2 size={18} strokeWidth={1.9} />,
          },
          {
            label: "Pengguna",
            href: "/superadmin/users",
            icon: <Users size={18} strokeWidth={1.9} />,
          },
          {
            label: "Audit",
            href: "/audit-log",
            icon: <ScrollText size={18} strokeWidth={1.9} />,
          },
        ]
      : user?.role?.name === "member"
        ? [
            {
              label: "Dashboard",
              href: dashboardPath,
              icon: <LayoutDashboard size={18} strokeWidth={1.9} />,
            },
            {
              label: "Workspace",
              href: "/member/workspace",
              icon: <FolderKanban size={18} strokeWidth={1.9} />,
            },
            {
              label: "Organisasi",
              href: "/organizations",
              icon: <Building2 size={18} strokeWidth={1.9} />,
            },
          ]
        : [
            {
              label: "Dashboard",
              href: dashboardPath,
              icon: <LayoutDashboard size={18} strokeWidth={1.9} />,
            },
            {
              label: "Workspace",
              href: getWorkspacePath(user?.role?.name),
              icon: <FolderKanban size={18} strokeWidth={1.9} />,
            },
            {
              label: "Organisasi",
              href: "/organizations",
              icon: <Building2 size={18} strokeWidth={1.9} />,
            },
            {
              label: "Audit",
              href: "/audit-log",
              icon: <ScrollText size={18} strokeWidth={1.9} />,
            },
          ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 px-5 pt-7 pb-6">
        <Link
          href={dashboardPath}
          onClick={onNavigate}
          aria-label="AGSATU, ke dashboard"
          className="flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-offset-4 focus-visible:ring-offset-[#1a0a2e]"
        >
          <BrandLogo
            variant="horizontal"
            tone="dark"
            priority
            className="h-10 w-auto"
          />
        </Link>
      </div>

      <nav className="px-3.5" aria-label="Navigasi utama">
        <div className="space-y-6">
          <section aria-label="Navigasi pekerjaan">
            <p className="px-3.5 pb-2.5 text-xs font-medium text-plum-200/60">
              Menu
            </p>
            <div className="space-y-1">
              {dashboardLinks.map((item) => (
                <NavLink
                  key={item.label}
                  href={item.href}
                  active={
                    pathname === item.href.split("#")[0] &&
                    activeSection === (item.href.split("#")[1] ?? "")
                  }
                  onNavigate={onNavigate}
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              ))}
            </div>
          </section>

          <section aria-label="Pengaturan akun">
            <p className="px-3.5 pb-2.5 text-xs font-medium text-plum-200/60">
              Akun
            </p>
            <div className="space-y-1">
              <NavLink
                href="/notifications"
                active={pathname === "/notifications"}
                onNavigate={onNavigate}
                badge={notificationsCount}
              >
                <BellRing size={18} strokeWidth={1.9} />
                Notifications
              </NavLink>
              <NavLink
                href={settingsPath}
                active={isSettingsPath(pathname)}
                onNavigate={onNavigate}
              >
                <Settings size={18} strokeWidth={1.9} />
                Settings
              </NavLink>
            </div>
          </section>
        </div>
      </nav>

      <div className="mt-auto px-3.5 pb-4">
        <div className="mb-2.5">
          <TimerWidget />
        </div>

        {profilePath ? (
          <Link
            href={profilePath}
            onClick={onNavigate}
            aria-label="Buka profil pengguna"
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 transition-colors hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            <UserAvatar name={user?.name} src={user?.avatarUrl} size="lg" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-medium text-white">
                {user?.name}
              </p>
              <p className="mt-1 truncate text-xs text-plum-200/60">
                {user?.email}
              </p>
            </div>
            {user?.role?.label && (
              <span className="shrink-0 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-plum-100/90">
                {user.role.label}
              </span>
            )}
          </Link>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <UserAvatar name={user?.name} src={user?.avatarUrl} size="lg" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-medium text-white">
                {user?.name}
              </p>
              <p className="mt-1 truncate text-xs text-plum-200/60">
                {user?.email}
              </p>
            </div>
            {user?.role?.label && (
              <span className="shrink-0 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-plum-100/90">
                {user.role.label}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const dashboardPath = getDashboardPath(user?.role?.name);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  return (
    <div className="flex h-screen overflow-hidden bg-paper">
      <aside
        id="app-sidebar"
        className="relative z-30 hidden w-[18rem] shrink-0 flex-col bg-[#1a0a2e] lg:flex"
      >
        <SidebarNav />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-[#1a0a2e]/70 backdrop-blur-sm"
          />
          <div
            id="mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="relative flex h-full w-[19rem] max-w-[88vw] flex-col bg-[#1a0a2e] shadow-[0_24px_60px_-20px_rgba(26,10,46,0.6)]"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(false)}
              className="absolute top-5 right-3 z-10 size-12 text-plum-100/70 hover:bg-white/10 hover:text-white"
              aria-label="Tutup menu"
            >
              <X className="size-8" />
            </Button>
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-40 flex h-20 shrink-0 items-center gap-3 border-b border-border bg-card px-4 sm:px-5 lg:hidden">
          <Link
            href={dashboardPath}
            className="flex min-w-0 shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2"
            aria-label="AGSATU, ke dashboard"
          >
            <BrandLogo
              variant="horizontal"
              tone="light"
              priority
              className="h-11 w-auto"
            />
          </Link>

          <div className="ml-auto flex items-center gap-1.5">
            <div className="hidden sm:block lg:hidden">
              <TimerWidget />
            </div>
            <Link
              href="/notifications"
              aria-label="Notifikasi"
              title="Notifikasi"
              className="relative inline-flex size-12 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-secondary hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2"
            >
              <BellRing className="size-8" />
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(true)}
              className="size-12 text-slate-500 hover:bg-secondary hover:text-slate-900 lg:hidden"
              title="Buka menu"
              aria-label="Buka menu"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
            >
              <Menu className="size-8" />
            </Button>
          </div>
        </header>

        <main
          className="min-h-0 flex-1 overflow-auto"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
