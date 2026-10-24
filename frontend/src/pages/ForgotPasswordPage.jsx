// src/pages/ForgotPasswordPage.jsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import AuthLayout from "../components/auth/AuthLayout";
import api from "../services/api";
import toast from "react-hot-toast";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Email wajib diisi");
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setSent(true);
    } catch (err) {
      toast.error(
        err.response?.data?.error || "Gagal mengirim permintaan reset",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Lupa Password"
      subtitle="Masukkan email akun kamu, kami kirim link reset-nya"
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
      <div className="card p-5 sm:p-6">
        {sent ? (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-50">
              <MailCheck size={24} className="text-green-600" />
            </div>
            <p className="text-sm text-slate-600">
              Kalau <span className="font-medium text-slate-800">{email}</span>{" "}
              terdaftar, link reset password sudah dikirim. Cek inbox (atau
              folder spam) kamu.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="nama@agsatu.net"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" loading={loading} className="mt-1 w-full">
              Kirim Link Reset
            </Button>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
