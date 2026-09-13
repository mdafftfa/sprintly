// src/pages/RegisterPage.jsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GitBranch } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import AuthLayout from "../components/auth/AuthLayout";
import toast from "react-hot-toast";
import api from "../services/api";

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const setField = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev,
    );
  };

  const validate = () => {
    const newErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2)
      newErrors.name = "Nama minimal 2 karakter";
    if (!form.email.trim()) newErrors.email = "Email wajib diisi";
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
      newErrors.email = "Format email tidak valid";
    if (!form.password || form.password.length < 6)
      newErrors.password = "Password minimal 6 karakter";
    if (!form.confirmPassword)
      newErrors.confirmPassword = "Konfirmasi password wajib diisi";
    else if (form.password !== form.confirmPassword)
      newErrors.confirmPassword = "Konfirmasi password tidak cocok";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      await register(form.name, form.email, form.password);
      toast.success("Registrasi berhasil!");
      navigate("/");
    } catch (err) {
      toast.error(err.response?.data?.error || "Registrasi gagal");
    } finally {
      setLoading(false);
    }
  };

  const handleGiteaAuth = () => {
    window.location.href = `${api.defaults.baseURL}/auth/gitea/authorize`;
  };

  return (
    <AuthLayout
      title="Buat Akun"
      subtitle="Daftar untuk mulai mengelola tugas bersama tim"
      footer={
        <p className="text-center text-sm text-slate-600">
          Sudah punya akun?{" "}
          <Link
            to="/login"
            className="font-medium text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline"
          >
            Masuk
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="card p-5 sm:p-6">
        <Input
          label="Nama"
          autoComplete="name"
          placeholder="Nama lengkap"
          value={form.name}
          onChange={setField("name")}
          error={errors.name}
        />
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
          autoComplete="new-password"
          placeholder="Minimal 6 karakter"
          value={form.password}
          onChange={setField("password")}
          error={errors.password}
          help="Gunakan minimal 6 karakter"
        />
        <Input
          label="Konfirmasi Password"
          type="password"
          autoComplete="new-password"
          placeholder="Ulangi password"
          value={form.confirmPassword}
          onChange={setField("confirmPassword")}
          error={errors.confirmPassword}
        />
        <Button
          type="submit"
          loading={loading}
          className="mt-1 w-full"
        >
          Daftar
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
          <GitBranch size={16} /> Daftar dengan Gitea
        </Button>
      </form>
    </AuthLayout>
  );
}
