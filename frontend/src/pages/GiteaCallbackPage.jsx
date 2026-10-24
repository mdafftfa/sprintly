// src/pages/GiteaCallbackPage.jsx
import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import Button from "../components/ui/Button";
import AuthLayout from "../components/auth/AuthLayout";
import toast from "react-hot-toast";

export default function GiteaCallbackPage() {
  const [searchParams] = useSearchParams();
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const ranOnce = useRef(false);

  useEffect(() => {
    if (ranOnce.current) return;
    ranOnce.current = true;

    const token = searchParams.get("token");
    const oauthError = searchParams.get("error");

    if (oauthError) {
      setError(oauthError);
      return;
    }
    if (!token) {
      setError("Token tidak ditemukan dari Gitea");
      return;
    }

    loginWithToken(token)
      .then(() => {
        toast.success("Berhasil masuk dengan Gitea!");
        navigate("/", { replace: true });
      })
      .catch(() => {
        setError("Gagal menyelesaikan login Gitea");
      });
  }, [searchParams, loginWithToken, navigate]);

  return (
    <AuthLayout
      title={error ? "Login Gitea Gagal" : "Menyelesaikan Login"}
      subtitle={
        error
          ? "Kami tidak bisa menyelesaikan proses masuk dengan Gitea"
          : "Sebentar ya, kami sedang memverifikasi akun Gitea kamu"
      }
      maxWidth="max-w-sm"
    >
      {error ? (
        <div className="card p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
            <AlertCircle size={24} className="text-red-500" />
          </div>
          <p className="mb-5 text-sm text-slate-600">{error}</p>
          <Button
            onClick={() => navigate("/login", { replace: true })}
            className="w-full"
          >
            Kembali ke Login
          </Button>
        </div>
      ) : (
        <div className="card flex flex-col items-center p-8">
          <Loader2 size={28} className="animate-spin text-brand-600" />
          <p className="mt-3 text-sm text-slate-500">
            Menyelesaikan login dengan Gitea...
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
