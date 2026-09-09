// src/pages/GiteaCallbackPage.jsx
import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import Button from "../components/ui/Button";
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
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-slate-100 p-4">
      <div className="w-full max-w-sm text-center">
        {error ? (
          <div className="card">
            <AlertCircle size={32} className="mx-auto mb-3 text-red-500" />
            <p className="mb-1 font-medium text-slate-800">Login Gitea gagal</p>
            <p className="mb-4 text-sm text-slate-500">{error}</p>
            <Button
              onClick={() => navigate("/login", { replace: true })}
              className="w-full"
            >
              Kembali ke Login
            </Button>
          </div>
        ) : (
          <div className="card">
            <Loader2
              size={32}
              className="mx-auto mb-3 animate-spin text-brand-600"
            />
            <p className="text-sm text-slate-600">
              Menyelesaikan login dengan Gitea...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
