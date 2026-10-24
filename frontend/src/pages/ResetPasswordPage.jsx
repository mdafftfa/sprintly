// src/pages/ResetPasswordPage.jsx
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import AuthLayout from "../components/auth/AuthLayout";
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
      <AuthLayout
        title="Link Tidak Valid"
        subtitle="Link reset password sudah kedaluwarsa atau tidak lengkap"
        maxWidth="max-w-sm"
      >
        <div className="card p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
            <AlertCircle size={24} className="text-red-500" />
          </div>
          <p className="mb-5 text-sm text-slate-600">
            Minta link reset password baru untuk melanjutkan.
          </p>
          <Link to="/forgot-password" className="btn-primary w-full">
            Minta Link Baru
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Buat Password Baru"
      subtitle="Pilih password baru untuk akun kamu"
      footer={
        <p className="text-center text-sm text-slate-600">
          <Link
            to="/login"
            className="font-medium text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline"
          >
            Kembali ke Login
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="card p-5 sm:p-6">
        <Input
          label="Password Baru"
          type="password"
          autoComplete="new-password"
          placeholder="Minimal 6 karakter"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((prev) => ({ ...prev, password: undefined }));
          }}
          error={errors.password}
          help="Gunakan minimal 6 karakter"
        />
        <Input
          label="Konfirmasi Password Baru"
          type="password"
          autoComplete="new-password"
          placeholder="Ulangi password baru"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
          }}
          error={errors.confirmPassword}
        />
        <Button type="submit" loading={loading} className="mt-1 w-full">
          Simpan Password Baru
        </Button>
      </form>
    </AuthLayout>
  );
}
