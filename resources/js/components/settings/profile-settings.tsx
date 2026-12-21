"use client";

import * as React from "react";
import {
  CalendarDays,
  GitBranch,
  Link2,
  Mail,
  MapPin,
  Save,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import api, { apiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";
import { SectionCard } from "@/components/layout/section-card";
import type { User } from "@/types";

type ProfileData = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  giteaUsername?: string | null;
  bio?: string | null;
  location?: string | null;
  website?: string | null;
  followers?: number;
  following?: number;
  joinedAt?: string | null;
  htmlUrl?: string | null;
  giteaProfileSynced?: boolean;
};

type ProfileResponse = {
  profile: ProfileData;
};

const joinedDateFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function ProfileSettingsSection() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = React.useState<ProfileData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [website, setWebsite] = React.useState("");

  const canEdit =
    user?.role?.name === "super_admin" || user?.role?.name === "admin";

  const applyProfile = React.useCallback((data: ProfileData) => {
    setProfile(data);
    setName(data.name ?? "");
    setEmail(data.email ?? "");
    setBio(data.bio ?? "");
    setLocation(data.location ?? "");
    setWebsite(data.website ?? "");
  }, []);

  const loadProfile = React.useCallback(async () => {
    if (!user) {
      return;
    }

    setLoading(true);

    try {
      const { data } = await api.get<ProfileResponse>(
        `/users/${user.id}/profile`,
      );
      applyProfile(data.profile);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Profil gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }, [applyProfile, user]);

  React.useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);

    try {
      const { data } = await api.patch<{ user: User; message?: string }>(
        "/profile",
        {
          name: name.trim(),
          email: email.trim(),
          bio: bio.trim() || null,
          location: location.trim() || null,
          website: website.trim() || null,
        },
      );

      updateUser(data.user);
      toast.success(data.message ?? "Profil berhasil disimpan.");
      await loadProfile();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Profil gagal disimpan."));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !profile) {
    return (
      <SectionCard title="Profil" icon={UserRound}>
        <div className="p-6">
          <Spinner size="sm" />
        </div>
      </SectionCard>
    );
  }

  if (!profile) {
    return null;
  }

  const syncedWithGitea = Boolean(profile.giteaUsername);

  return (
    <SectionCard
      title="Profil"
      description={
        syncedWithGitea
          ? "Data profil mengikuti akun Gitea secara otomatis."
          : "Kelola profil akun Sprintly kamu."
      }
      icon={UserRound}
      action={
        syncedWithGitea ? (
          <Badge color="green">
            <GitBranch size={11} /> Tersambung Gitea
          </Badge>
        ) : null
      }
    >
      <div className="space-y-5 p-5">
        <div className="flex items-center gap-4">
          <UserAvatar name={profile.name} src={profile.avatarUrl} size="xl" />
          <div className="min-w-0">
            <p className="truncate font-display text-base font-semibold text-slate-900">
              {profile.name}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              {syncedWithGitea
                ? "Nama, foto, bio, dan data lain diambil langsung dari Gitea."
                : "Foto dan data profil disimpan di Sprintly."}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/70 bg-paper/40 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Users size={12} /> Pengikut
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">
              {profile.followers ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-paper/40 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <UserPlus size={12} /> Mengikuti
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">
              {profile.following ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-paper/40 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <CalendarDays size={12} /> Bergabung
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">
              {profile.joinedAt
                ? joinedDateFormat.format(new Date(profile.joinedAt))
                : "—"}
            </p>
          </div>
        </div>

        {canEdit ? (
          <form onSubmit={(event) => void save(event)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="profile-name">Nama</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={100}
                  required
                />
              </div>
              <div>
                <Label htmlFor="profile-email">Email</Label>
                <Input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={255}
                  required
                />
              </div>
              <div>
                <Label htmlFor="profile-location">Lokasi</Label>
                <Input
                  id="profile-location"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  maxLength={50}
                  placeholder="Mis. Bandung, Indonesia"
                />
              </div>
              <div>
                <Label htmlFor="profile-website">Website</Label>
                <Input
                  id="profile-website"
                  type="url"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  maxLength={255}
                  placeholder="https://contoh.com"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="profile-bio">Bio</Label>
              <Textarea
                id="profile-bio"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={255}
                rows={3}
                placeholder="Ceritakan singkat tentang kamu"
              />
            </div>
            <div className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-slate-400">
                {syncedWithGitea
                  ? "Perubahan akan dikirim ke profil Gitea kamu agar tetap sama persis."
                  : "Perubahan disimpan di profil Sprintly kamu."}
              </p>
              <Button type="submit" loading={saving} className="shrink-0">
                <Save size={15} /> Simpan profil
              </Button>
            </div>
          </form>
        ) : (
          <dl className="divide-y divide-border/70 border-y border-border/70">
            <ProfileRow icon={Mail} label="Email" value={profile.email} />
            {profile.bio ? (
              <ProfileRow icon={UserRound} label="Bio" value={profile.bio} />
            ) : null}
            {profile.location ? (
              <ProfileRow
                icon={MapPin}
                label="Lokasi"
                value={profile.location}
              />
            ) : null}
            {profile.website ? (
              <ProfileRow
                icon={Link2}
                label="Website"
                value={
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-brand-700 hover:underline"
                  >
                    {profile.website}
                  </a>
                }
              />
            ) : null}
            <p className="py-3 text-xs leading-5 text-slate-400">
              Profil pengguna mengikuti akun Gitea. Hanya Superadmin dan Admin
              yang dapat mengubah profil sendiri.
            </p>
          </dl>
        )}
      </div>
    </SectionCard>
  );
}

function ProfileRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
        <Icon size={13} className="text-slate-400" /> {label}
      </dt>
      <dd className="min-w-0 break-words text-right text-sm font-medium text-slate-800">
        {value}
      </dd>
    </div>
  );
}
