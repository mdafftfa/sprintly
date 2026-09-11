// src/pages/RegisterPage.jsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!form.name || form.name.length < 2)
      newErrors.name = "Nama minimal 2 karakter";
    if (!form.email) newErrors.email = "Email required";
    if (!form.password || form.password.length < 6)
      newErrors.password = "Password minimal 6 karakter";
    if (!form.confirmPassword)
      newErrors.confirmPassword = "Konfirmasi password wajib diisi";
    else if (form.password !== form.confirmPassword)
      newErrors.confirmPassword =
        "Konfirmasi password tidak cocok dengan Password";
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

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
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-slate-100 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-600 text-xl font-bold text-white shadow-lg">
            A
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Buat Akun</h1>
          <p className="mt-1 text-sm text-slate-600">
            Daftar untuk mulai mengelola tugas
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card">
          <Input
            label="Nama"
            placeholder="Nama lengkap"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={errors.name}
          />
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
            placeholder="Minimal 6 karakter"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            error={errors.password}
          />
          <Input
            label="Konfirmasi Password"
            type="password"
            placeholder="Ulangi password"
            value={form.confirmPassword}
            onChange={(e) =>
              setForm({ ...form, confirmPassword: e.target.value })
            }
            error={errors.confirmPassword}
          />
          <Button type="submit" loading={loading} className="mt-2 w-full">
            Daftar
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
          Daftar dengan Gitea
        </Button>

        <p className="mt-4 text-center text-sm text-slate-600">
          Sudah punya akun?{" "}
          <Link
            to="/login"
            className="inline-block py-1 font-medium text-brand-600 hover:underline"
          >
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}
