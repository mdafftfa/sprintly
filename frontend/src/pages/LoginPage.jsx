// src/pages/LoginPage.jsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GitBranch } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import AuthLayout from "../components/auth/AuthLayout";
import toast from "react-hot-toast";
import api from "../services/api";

export default function LoginPage() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const setField = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    // Hapus pesan error field ini begitu user mulai memperbaiki isinya.
    setErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev,
    );
  };

  const validate = () => {
    const newErrors = {};
    if (!form.email.trim()) newErrors.email = "Email wajib diisi";
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
      newErrors.email = "Format email tidak valid";
    if (!form.password) newErrors.password = "Password wajib diisi";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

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
    <AuthLayout
      title="Selamat Datang"
      subtitle="Masuk untuk lanjut mengelola tugas tim kamu"
      footer={
        <p className="text-center text-sm text-slate-600">
          Belum punya akun?{" "}
          <Link
            to="/register"
            className="font-medium text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline"
          >
            Daftar
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="card p-5 sm:p-6">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="nama@agsatu.net"
          value={form.email}
          onChange={setField("email")}
          error={errors.email}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={form.password}
          onChange={setField("password")}
          error={errors.password}
        />
        <div className="-mt-1 mb-4 flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-medium text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline"
          >
            Lupa password?
          </Link>
        </div>
        <Button type="submit" loading={loading} className="w-full">
          Masuk
        </Button>

        <div className="my-5 flex items-center gap-3">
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
          <GitBranch size={16} /> Masuk dengan Gitea
        </Button>
      </form>
    </AuthLayout>
  );
}
