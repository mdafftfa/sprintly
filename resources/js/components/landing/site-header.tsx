"use client";

import * as React from "react";
import { Link } from "@inertiajs/react";
import { Menu, X } from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { getDashboardPath } from "@/lib/dashboard-path";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { login, register } from "@/routes";

const navLinks = [
  { href: "#alur", label: "Alur kerja" },
  { href: "#fitur", label: "Board" },
  { href: "#wiki", label: "Wiki" },
  { href: "#gitea", label: "Gitea" },
];

const linkBase =
  "rounded-md text-[18px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";

const linkOnLight =
  "text-slate-600 hover:text-brand-700 focus-visible:ring-ring/45 focus-visible:ring-offset-background";

const linkOnDark =
  "text-plum-100/85 hover:text-white focus-visible:ring-white/60 focus-visible:ring-offset-[#1a0a2e]";

export function SiteHeader() {
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState("");
  const [pastHero, setPastHero] = React.useState(false);
  const headerRef = React.useRef<HTMLElement | null>(null);
  const { user } = useAuth();

  // Navbar ikut warna hero begitu hero keluar dari area atas layar.
  React.useEffect(() => {
    const hero = document.querySelector<HTMLElement>(".landing-hero");
    const header = headerRef.current;
    if (!hero || !header) return;

    const update = () => {
      const headerHeight = header.getBoundingClientRect().height;
      setPastHero(hero.getBoundingClientRect().bottom <= headerHeight);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  React.useEffect(() => {
    const ids = [...navLinks.map((link) => link.href.slice(1)), "mulai"];
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => Boolean(section));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const href = `#${entry.target.id}`;
          if (entry.isIntersecting) {
            setActive(href);
          } else {
            setActive((current) => (current === href ? "" : current));
          }
        });
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash;
      if (hash) setActive(hash);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header
      ref={headerRef}
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300",
        pastHero ? "border-white/10 bg-[#1a0a2e]" : "border-border bg-card",
      )}
    >
      <div className="landing-shell flex h-24 items-center gap-4 lg:h-28">
        <Link
          href="/"
          aria-label="AGSATU, ke beranda"
          className="flex shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <BrandLogo
            variant="horizontal"
            tone={pastHero ? "dark" : "light"}
            priority
            className="h-14 w-auto sm:h-16"
          />
        </Link>

        <nav
          aria-label="Navigasi halaman"
          className="ml-auto hidden items-center gap-6 md:flex lg:gap-8"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={active === link.href ? "location" : undefined}
              className={cn(
                linkBase,
                pastHero ? linkOnDark : linkOnLight,
                "relative",
                active === link.href &&
                  (pastHero ? "text-white" : "text-brand-700"),
                active === link.href &&
                  "after:absolute after:-bottom-2 after:left-0 after:h-[2px] after:w-full after:rounded-full after:bg-ember",
              )}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-4 hidden items-center gap-2 md:flex">
          {user ? (
            <Button
              asChild
              className="bg-green-700 text-[18px] font-semibold text-white hover:bg-green-800"
            >
              <Link href={getDashboardPath(user.role?.name)}>Buka dashboard</Link>
            </Button>
          ) : (
            <>
              <Button
                asChild
                variant="outline"
                className={cn(
                  "text-[18px]",
                  pastHero
                    ? "border-white/30 bg-white/5 text-white hover:border-white/40 hover:bg-white/10"
                    : "border-border bg-white text-slate-700 hover:border-slate-300 hover:bg-secondary/70",
                )}
              >
                <Link href={login.url()}>Masuk</Link>
              </Button>
              <Button
                asChild
                className="bg-green-700 text-[18px] font-semibold text-white hover:bg-green-800"
              >
                <Link href={register.url()}>Buat akun</Link>
              </Button>
            </>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "ml-auto size-12 md:hidden",
            pastHero
              ? "text-plum-100/90 hover:bg-white/10 hover:text-white"
              : "text-slate-600 hover:bg-secondary hover:text-slate-900",
          )}
          aria-label={open ? "Tutup menu" : "Buka menu"}
          aria-expanded={open}
          aria-controls="landing-mobile-nav"
        >
          {open ? (
            <X className="size-8" />
          ) : (
            <Menu className="size-8" />
          )}
        </Button>
      </div>

      {open ? (
        <div
          id="landing-mobile-nav"
          className={cn(
            "border-t md:hidden",
            pastHero ? "border-white/10 bg-[#1a0a2e]" : "border-border bg-card",
          )}
        >
          <nav
            aria-label="Navigasi halaman"
            className="landing-shell flex flex-col gap-1 py-4"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                aria-current={active === link.href ? "location" : undefined}
                className={cn(
                  linkBase,
                  pastHero ? linkOnDark : linkOnLight,
                  "px-2 py-3.5 text-[18px]",
                  active === link.href &&
                    (pastHero
                      ? "bg-white/10 text-white"
                      : "bg-brand-50 text-brand-800"),
                )}
              >
                {link.label}
              </a>
            ))}
            <div className="mt-3 flex gap-2">
              {user ? (
                <Button
                  asChild
                  className="h-12 flex-1 bg-green-700 text-[18px] font-semibold text-white hover:bg-green-800"
                >
                  <Link href={getDashboardPath(user.role?.name)}>Buka dashboard</Link>
                </Button>
              ) : (
                <>
                  <Button
                    asChild
                    variant="outline"
                    className={cn(
                      "h-12 flex-1 text-[18px]",
                      pastHero
                        ? "border-white/30 bg-white/5 text-white hover:border-white/40 hover:bg-white/10"
                        : "border-border bg-white text-slate-700 hover:border-slate-300 hover:bg-secondary/70",
                    )}
                  >
                    <Link href={login.url()}>Masuk</Link>
                  </Button>
                  <Button
                    asChild
                    className="h-12 flex-1 bg-green-700 text-[18px] font-semibold text-white hover:bg-green-800"
                  >
                    <Link href={register.url()}>Buat akun</Link>
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
