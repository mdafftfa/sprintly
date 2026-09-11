// src/pages/ForgotPasswordPage.jsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import api from "../services/api";
import toast from "react-hot-toast";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;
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
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-slate-100 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-600 text-xl font-bold text-white shadow-lg">
            A
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Lupa Password</h1>
          <p className="mt-1 text-sm text-slate-600">
            Masukkan email akun kamu, kami kirim link reset-nya
          </p>
        </div>

        <div className="card">
          {sent ? (
            <div className="text-center">
              <MailCheck size={32} className="mx-auto mb-3 text-green-600" />
              <p className="text-sm text-slate-700">
                Kalau <span className="font-medium">{email}</span> terdaftar,
                link reset password sudah dikirim. Cek inbox (atau folder spam)
                kamu.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <Input
                label="Email"
                type="email"
                placeholder="nama@agsatu.net"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" loading={loading} className="mt-2 w-full">
                Kirim Link Reset
              </Button>
            </form>
          )}
        </div>

        <p className="mt-4 text-center text-sm text-slate-600">
          <Link
            to="/login"
            className="inline-block py-1 font-medium text-brand-600 hover:underline"
          >
            Kembali ke Login
          </Link>
        </p>
      </div>
    </div>
  );
}
