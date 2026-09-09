// src/components/Layout.jsx
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { LayoutDashboard, Settings, LogOut } from "lucide-react";
import Avatar from "./ui/Avatar";
import PendingInvites from "./PendingInvites";

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-sm">
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-bold text-brand-700"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded bg-brand-600 text-xs font-bold text-white">
            A
          </span>
          AGSATU Task Manager
        </Link>

        <nav className="flex items-center gap-1">
          <Link
            to="/"
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
              location.pathname === "/"
                ? "bg-brand-50 text-brand-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <LayoutDashboard size={16} /> Dashboard
          </Link>
          <Link
            to="/settings"
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
              location.pathname === "/settings"
                ? "bg-brand-50 text-brand-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Settings size={16} /> Settings
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <PendingInvites />
          <div className="flex items-center gap-2">
            <Avatar name={user?.name} src={user?.avatarUrl} size="md" />
            <span className="text-sm font-medium text-slate-700">
              {user?.name}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="btn-ghost p-2"
            title="Logout"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
