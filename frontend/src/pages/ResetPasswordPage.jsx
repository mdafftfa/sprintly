// src/pages/ResetPasswordPage.jsx
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import api from "../services/api";
import toast from "react-hot-toast";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!password || password.length < 6)
      newErrors.password = "Password minimal 6 karakter";
    if (password !== confirmPassword)
      newErrors.confirmPassword = "Konfirmasi password tidak cocok";
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      toast.success("Password berhasil diubah! Silakan login.");
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal mereset password");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-slate-100 p-4">
        <div className="card w-full max-w-sm text-center">
          <AlertCircle size={32} className="mx-auto mb-3 text-red-500" />
          <p className="mb-4 text-sm text-slate-600">
            Link reset password tidak valid.
          </p>
          <Link
            to="/forgot-password"
            className="inline-block py-1 text-sm font-medium text-brand-600 hover:underline"
          >
            Minta link baru
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-slate-100 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-600 text-xl font-bold text-white shadow-lg">
            A
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Buat Password Baru
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="card">
          <Input
            label="Password Baru"
            type="password"
            placeholder="Minimal 6 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <Input
            label="Konfirmasi Password Baru"
            type="password"
            placeholder="Ulangi password baru"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={errors.confirmPassword}
          />
          <Button type="submit" loading={loading} className="mt-2 w-full">
            Simpan Password Baru
          </Button>
        </form>
      </div>
    </div>
  );
}
