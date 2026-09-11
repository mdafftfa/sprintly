// src/pages/LoginPage.jsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import toast from "react-hot-toast";
import api from "../services/api";

export default function LoginPage() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!form.email) newErrors.email = "Email required";
    if (!form.password) newErrors.password = "Password required";
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success("Login berhasil!");
      navigate("/");
    } catch (err) {
      const msg = err.response?.data?.error || "Login gagal";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGiteaAuth = () => {
    // Full page redirect (bukan fetch biasa) karena harus pindah domain ke Gitea buat authorize
    window.location.href = `${api.defaults.baseURL}/auth/gitea/authorize`;
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-slate-100 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-600 text-xl font-bold text-white shadow-lg">
            A
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Selamat Datang</h1>
          <p className="mt-1 text-sm text-slate-600">
            Masuk ke AGSATU Task Manager
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card">
          <Input
            label="Email"
            type="email"
            placeholder="nama@agsatu.net"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            error={errors.email}
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            error={errors.password}
          />
          <div className="-mt-2 mb-2 text-right">
            <Link
              to="/forgot-password"
              className="inline-block py-1 text-xs font-medium text-brand-600 hover:underline"
            >
              Lupa password?
            </Link>
          </div>
          <Button type="submit" loading={loading} className="mt-2 w-full">
            Masuk
          </Button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs text-slate-400">atau</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <Button
          variant="secondary"
          type="button"
          onClick={handleGiteaAuth}
          className="w-full"
        >
          Masuk dengan Gitea
        </Button>

        <p className="mt-4 text-center text-sm text-slate-600">
          Belum punya akun?{" "}
          <Link
            to="/register"
            className="inline-block py-1 font-medium text-brand-600 hover:underline"
          >
            Daftar
          </Link>
        </p>
      </div>
    </div>
  );
}
