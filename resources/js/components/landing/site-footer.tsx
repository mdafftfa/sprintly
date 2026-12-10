import { Link } from "@inertiajs/react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { login, register } from "@/routes";

// Nilai stabil: tahun dihitung sekali saat modul dimuat, bukan tiap render.
const COPYRIGHT_YEAR = new Date().getFullYear();

const groups = [
  {
    title: "Produk",
    links: [
      { href: "#alur", label: "Alur kerja" },
      { href: "#fitur", label: "Fitur" },
      { href: "#gitea", label: "Integrasi Gitea" },
    ],
  },
  {
    title: "Akun",
    links: [
      { href: register.url(), label: "Buat akun" },
      { href: login.url(), label: "Masuk" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#1a0a2e]">
      <div className="landing-shell py-20 lg:py-24">
        <div className="flex flex-col gap-12 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            <BrandLogo
              variant="horizontal"
              tone="dark"
              className="h-16 w-auto"
            />
            <p className="mt-6 text-[18px] leading-8 text-plum-100/80">
              Ruang kerja tim AGSATU: board kanban, catatan wiki, dan riwayat
              Gitea dalam satu alur.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-16 gap-y-10">
            {groups.map((group) => (
              <div key={group.title}>
                <p className="text-[17px] font-semibold text-white">
                  {group.title}
                </p>
                <ul className="mt-5 space-y-3">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="rounded text-[18px] text-plum-100/80 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a0a2e]"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 border-t border-white/10 pt-8 text-[15px] text-plum-100/70">
          <p>
            © {COPYRIGHT_YEAR} AGSATU. Dibuat untuk tim yang bekerja di
            satu repo.
          </p>
        </div>
      </div>
    </footer>
  );
}
