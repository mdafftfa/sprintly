"use client";

import * as React from "react";
import { Link, usePage } from "@inertiajs/react";
import {
  LayoutDashboard,
  Menu,
  Settings,
  X,
} from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand/brand-logo";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { TimerWidget } from "@/components/time/timer-widget";

function NavLink({
  href,
  active,
  onNavigate,
  children,
}: {
  href: string;
  active: boolean;
  onNavigate?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xl font-medium transition-colors",
        active
          ? "bg-white/[0.08] text-white before:absolute before:top-1/2 before:left-0 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-ember"
          : "text-plum-100/75 hover:bg-white/[0.06] hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const pathname = usePage().url.split("?")[0];

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-7 pb-6">
        <Link
          href="/dashboard"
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
        <p className="px-3.5 pb-2.5 font-mono text-[11px] text-plum-200/60">
          Menu
        </p>
        <div className="space-y-1.5">
          <NavLink
            href="/dashboard"
            active={pathname === "/dashboard"}
            onNavigate={onNavigate}
          >
            <LayoutDashboard size={20} strokeWidth={1.9} />
            Dashboard
          </NavLink>
          <NavLink
            href="/settings"
            active={pathname === "/settings"}
            onNavigate={onNavigate}
          >
            <Settings size={20} strokeWidth={1.9} />
            Settings
          </NavLink>
        </div>
      </nav>

      <div className="mt-auto px-3.5 pb-4">
        <div className="mb-2.5">
          <TimerWidget />
        </div>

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
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePage().url.split("?")[0];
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
        <main
          className="min-h-0 flex-1 overflow-auto"
        >
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={() => setMobileOpen(true)}
            className="fixed right-5 bottom-5 z-40 size-12 rounded-full shadow-lg lg:hidden"
            title="Buka menu"
            aria-label="Buka menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
          >
            <Menu className="size-6" />
          </Button>
          {children}
        </main>
      </div>
    </div>
  );
}
