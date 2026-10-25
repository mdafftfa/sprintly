// src/pages/SettingsPage.jsx
import { useState, useEffect } from "react";
import { Key, Link2, Unlink, Save, Loader2, CheckCircle2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../services/api";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import PhotoUploadWithCrop from "../components/upload/PhotoUploadWithCrop";
import toast from "react-hot-toast";
import { useConfirm } from "../contexts/ConfirmContext";
import { joinCounts } from "../utils/joinCounts";

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const confirm = useConfirm();
  const [pat, setPat] = useState("");
  const [username, setUsername] = useState(user?.giteaUsername || "");
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  // `hasPat` = PAT tersimpan (bisa diganti/diputus manual). `hasGiteaAccess` =
  // API Gitea bisa dipakai, entah lewat PAT atau lewat login "Masuk dengan Gitea".
  const hasPat = !!user?.hasGiteaPat;
  const hasGiteaAccess = !!user?.hasGiteaAccess;

  // Berapa banyak tautan yang bergantung pada akun Gitea ini — dipakai buat
  // peringatan sebelum diputuskan. Hanya diambil kalau akunnya memang aktif.
  const [giteaImpact, setGiteaImpact] = useState(null);
  useEffect(() => {
    if (!hasGiteaAccess) {
      setGiteaImpact(null);
      return;
    }
    let active = true;
    api
      .get("/auth/gitea/impact")
      .then(({ data }) => {
        if (active) setGiteaImpact(data.impact);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hasGiteaAccess]);

  const saveGitea = async (e) => {
    e.preventDefault();
    if (!pat) {
      toast.error("PAT diperlukan");
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.patch("/auth/gitea", { pat, username });
      updateUser(data.user);
      toast.success("Gitea terhubung!");
      setPat("");
    } catch (err) {
      toast.error(err.response?.data?.error || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const disconnectGitea = async () => {
    const links = giteaImpact
      ? joinCounts([
          ["tautan issue di card", giteaImpact.linkedIssues],
          ["item checklist kolom", giteaImpact.linkedChecklistItems],
        ])
      : null;

    const ok = await confirm({
      title: "Putuskan koneksi Gitea?",
      description: [
        links
          ? `Akun ini dipakai oleh ${links} di ${giteaImpact.workspacesWithRepo} workspace. Tautan yang sudah ada tidak akan hilang.`
          : "Tautan issue yang sudah ada tidak akan hilang.",
        "Fitur Gitea (import issue, tautkan issue, daftar repo) tidak bisa dipakai sampai kamu menghubungkannya lagi.",
      ].join(" "),
      confirmLabel: "Putuskan",
    });
    if (!ok) return;
    setDisconnecting(true);
    try {
      const { data } = await api.delete("/auth/gitea");
      updateUser(data.user);
      toast.success("Gitea terputus");
    } catch {
      toast.error("Gagal memutuskan koneksi");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <h1 className="mb-1 text-xl font-semibold tracking-tight text-slate-900">Pengaturan</h1>
      <p className="mb-6 text-sm text-slate-500 sm:mb-8">
        Kelola akun dan integrasi Gitea kamu
      </p>

      {/* Profile Section */}
      <div className="mb-6 card">
        <h2 className="mb-4 text-base font-semibold tracking-tight text-slate-800">
          Profil
        </h2>

        <div className="mb-5">
          <label className="label">Foto Profil</label>
          <PhotoUploadWithCrop user={user} onUpdated={updateUser} />
        </div>

        <div className="grid gap-3">
          <div>
            <label className="label">Nama</label>
            <input
              className="input bg-slate-50"
              value={user?.name || ""}
              disabled
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              className="input bg-slate-50"
              value={user?.email || ""}
              disabled
            />
          </div>
        </div>
      </div>

      {/* Gitea Section */}
      <div className="card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-slate-800">
            Integrasi Gitea
          </h2>
          {hasGiteaAccess ? (
            <span className="badge bg-green-50 text-green-700">
              <CheckCircle2 size={16} className="mr-1 inline" /> Terhubung
            </span>
          ) : (
            <span className="badge bg-slate-100 text-slate-500">Terputus</span>
          )}
        </div>

        {hasGiteaAccess && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-green-50 p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-green-800">
                Akun: {user.giteaUsername}
              </p>
              <p className="break-all text-xs text-green-600">
                https://gitea.agsatu.net/{user.giteaUsername}
              </p>
              {giteaImpact &&
                (giteaImpact.linkedIssues > 0 ||
                  giteaImpact.linkedChecklistItems > 0) && (
                  <p className="mt-1 text-xs text-green-700">
                    Dipakai oleh {giteaImpact.linkedIssues} tautan issue di card
                    dan {giteaImpact.linkedChecklistItems} item checklist kolom.
                  </p>
                )}
            </div>
            {hasPat ? (
              <Button
                variant="danger"
                onClick={disconnectGitea}
                loading={disconnecting}
                className="text-xs"
              >
                <Unlink size={16} /> Putuskan
              </Button>
            ) : (
              <p className="text-xs text-green-700">
                Akses lewat login Gitea (token dikelola otomatis)
              </p>
            )}
          </div>
        )}

        <form onSubmit={saveGitea}>
          <Input
            label="Gitea Personal Access Token"
            type="password"
            value={pat}
            onChange={(e) => setPat(e.target.value)}
            placeholder={
              hasPat ? "Isi untuk mengganti PAT..." : "gpat_xxxxxxxxxxxx"
            }
            help="Buat PAT di https://gitea.agsatu.net/user/settings/applications"
          />
          <Input
            label="Username Gitea (opsional)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username-gitea"
          />
          <Button type="submit" loading={saving} className="mt-2">
            <Save size={16} />{" "}
            {hasPat ? "Perbarui PAT" : "Hubungkan Gitea"}
          </Button>
        </form>

        <div className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
          <strong>Catatan keamanan:</strong> PAT kamu akan dienkripsi
          menggunakan AES-256-GCM sebelum disimpan di database. Kami tidak
          pernah menampilkan PAT dalam bentuk plain text.
        </div>
      </div>
    </div>
  );
}
