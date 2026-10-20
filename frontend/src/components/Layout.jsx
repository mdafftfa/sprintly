// src/components/Layout.jsx
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import logoMark from "../assets/logo-mark.png";
import { LayoutDashboard, Settings, LogOut } from "lucide-react";
import Avatar from "./ui/Avatar";
import Notifications from "./Notifications";

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="app-shell flex flex-col overflow-hidden">
      <header className="safe-top flex min-h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-1 sm:min-h-14 sm:px-6">
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2 rounded-md p-1 text-lg font-semibold text-slate-900"
          >
            <img src={logoMark} alt="Logo AGSATU" className="h-8 w-8 shrink-0" />
            <span className="hidden truncate sm:inline">
              <span className="font-semibold text-slate-900">AGSATU</span>{" "}
              <span className="font-normal text-slate-500">Task Manager</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1">
            <Link
              to="/"
              title="Dashboard"
              className={`flex items-center gap-1.5 rounded-md p-2.5 text-sm font-medium transition sm:px-3 sm:py-1.5 ${
                location.pathname === "/"
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <LayoutDashboard size={16} />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
            <Link
              to="/settings"
              title="Pengaturan"
              className={`flex items-center gap-1.5 rounded-md p-2.5 text-sm font-medium transition sm:px-3 sm:py-1.5 ${
                location.pathname === "/settings"
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Settings size={16} />
              <span className="hidden sm:inline">Pengaturan</span>
            </Link>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <Notifications />
          <div className="flex items-center gap-2">
            <Avatar name={user?.name} src={user?.avatarUrl} size="md" />
            <span className="hidden max-w-[12rem] truncate text-sm font-medium text-slate-700 lg:inline">
              {user?.name}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="flex h-10 w-10 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            title="Keluar"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <main className="safe-bottom flex-1 overflow-y-auto overflow-x-hidden">
        <Outlet />
      </main>
    </div>
  );
}
