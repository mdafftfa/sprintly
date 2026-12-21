"use client";

import * as React from "react";
import { usePage } from "@inertiajs/react";
import {
  CalendarDays,
  CircleCheck,
  ClipboardList,
  GitBranch,
  History,
  Link2,
  Mail,
  MapPin,
  MessageSquare,
  UserPlus,
  Users,
} from "lucide-react";

import api, { apiErrorMessage } from "@/lib/api";
import { getDashboardPath } from "@/lib/dashboard-path";
import { useAuth } from "@/contexts/auth-context";
import { ActivityFeed } from "@/components/activity/activity-feed";
import { BackLink } from "@/components/layout/back-link";
import { EmptyState } from "@/components/layout/empty-state";
import { Metric, MetricGrid } from "@/components/layout/metric";
import {
  PageContainer,
  PageHeader,
} from "@/components/layout/page-container";
import { SectionCard } from "@/components/layout/section-card";
import { UserAvatar } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";
import type { ActivityLog } from "@/types";

type ProfileResponse = {
  profile: {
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
    role?: { name: string; label: string } | null;
    createdAt?: string | null;
  };
  stats: {
    assigned: number;
    completed: number;
    comments: number;
    activities: number;
  };
  activities: ActivityLog[];
};

const joinedDateFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default function ProfilePage() {
  const { userId } = usePage<{ userId: string }>().props;
  const { user } = useAuth();
  const [data, setData] = React.useState<ProfileResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadProfile = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<ProfileResponse>(
        `/users/${userId}/profile`,
      );
      setData(response.data);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "Profil gagal dimuat."));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  React.useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (loading && !data) {
    return <Spinner size="lg" className="h-64" />;
  }

  if (error || !data) {
    return (
      <PageContainer className="py-10">
        <BackLink href={getDashboardPath(user?.role?.name)}>
          Kembali ke dashboard
        </BackLink>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          {error ?? "Pengguna tidak ditemukan."}
        </div>
      </PageContainer>
    );
  }

  const { profile, stats, activities } = data;

  return (
    <PageContainer className="py-8 sm:py-10">
      <BackLink href={getDashboardPath(user?.role?.name)}>
        Kembali ke dashboard
      </BackLink>

      <PageHeader
        title={profile.name}
        description={
          profile.role?.label
            ? `${profile.role.label} · Profil dan aktivitas terbaru`
            : "Profil dan aktivitas terbaru"
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <MetricGrid label="Ringkasan aktivitas pengguna">
            <Metric
              icon={ClipboardList}
              label="Tugas ditugaskan"
              value={stats.assigned}
            />
            <Metric
              icon={CircleCheck}
              label="Tugas selesai"
              value={stats.completed}
              tone="success"
            />
            <Metric
              icon={MessageSquare}
              label="Komentar"
              value={stats.comments}
            />
            <Metric
              icon={History}
              label="Aktivitas"
              value={stats.activities}
            />
          </MetricGrid>

          <SectionCard
            title="Aktivitas terbaru"
            description="Riwayat pekerjaan pengguna ini di workspace dan card."
            icon={History}
            count={activities.length}
          >
            {activities.length > 0 ? (
              <div className="p-4 sm:p-5">
                <ActivityFeed logs={activities} />
              </div>
            ) : (
              <EmptyState
                icon={History}
                title="Belum ada aktivitas"
                description="Aktivitas pengguna ini akan muncul di sini."
              />
            )}
          </SectionCard>
        </div>

        <aside className="min-w-0">
          <SectionCard title="Informasi profil" icon={Mail}>
            <div className="flex flex-col items-center px-5 py-6 text-center">
              <UserAvatar
                name={profile.name}
                src={profile.avatarUrl}
                size="xl"
              />
              <p className="mt-3 font-display text-lg font-semibold text-slate-900">
                {profile.name}
              </p>
              {profile.role?.label ? (
                <span className="mt-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 ring-1 ring-brand-100">
                  {profile.role.label}
                </span>
              ) : null}
              {profile.bio ? (
                <p className="mt-3 w-full whitespace-pre-line text-sm leading-6 text-slate-600">
                  {profile.bio}
                </p>
              ) : null}

              <dl className="mt-5 w-full space-y-3 text-left text-sm">
                <div className="flex items-start gap-2.5">
                  <Mail
                    size={15}
                    className="mt-0.5 shrink-0 text-slate-400"
                  />
                  <div className="min-w-0">
                    <dt className="text-[11px] text-slate-400">Email</dt>
                    <dd className="break-all text-slate-700">
                      {profile.email}
                    </dd>
                  </div>
                </div>
                {profile.location ? (
                  <div className="flex items-start gap-2.5">
                    <MapPin
                      size={15}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <dt className="text-[11px] text-slate-400">Lokasi</dt>
                      <dd className="break-words text-slate-700">
                        {profile.location}
                      </dd>
                    </div>
                  </div>
                ) : null}
                {profile.website ? (
                  <div className="flex items-start gap-2.5">
                    <Link2
                      size={15}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <dt className="text-[11px] text-slate-400">Website</dt>
                      <dd className="break-all text-slate-700">
                        <a
                          href={profile.website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-brand-700 hover:underline"
                        >
                          {profile.website}
                        </a>
                      </dd>
                    </div>
                  </div>
                ) : null}
                <div className="flex items-start gap-2.5">
                  <Users
                    size={15}
                    className="mt-0.5 shrink-0 text-slate-400"
                  />
                  <div className="min-w-0">
                    <dt className="text-[11px] text-slate-400">Pengikut</dt>
                    <dd className="text-slate-700">
                      {profile.followers ?? 0}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <UserPlus
                    size={15}
                    className="mt-0.5 shrink-0 text-slate-400"
                  />
                  <div className="min-w-0">
                    <dt className="text-[11px] text-slate-400">Mengikuti</dt>
                    <dd className="text-slate-700">
                      {profile.following ?? 0}
                    </dd>
                  </div>
                </div>
                {profile.giteaUsername ? (
                  <div className="flex items-start gap-2.5">
                    <GitBranch
                      size={15}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <dt className="text-[11px] text-slate-400">Gitea</dt>
                      <dd className="break-all text-slate-700">
                        {profile.htmlUrl ? (
                          <a
                            href={profile.htmlUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-brand-700 hover:underline"
                          >
                            @{profile.giteaUsername}
                          </a>
                        ) : (
                          <>@{profile.giteaUsername}</>
                        )}
                      </dd>
                    </div>
                  </div>
                ) : null}
                {profile.joinedAt ?? profile.createdAt ? (
                  <div className="flex items-start gap-2.5">
                    <CalendarDays
                      size={15}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <dt className="text-[11px] text-slate-400">
                        Bergabung
                      </dt>
                      <dd className="text-slate-700">
                        {joinedDateFormat.format(
                          new Date(
                            (profile.joinedAt ?? profile.createdAt) as string,
                          ),
                        )}
                      </dd>
                    </div>
                  </div>
                ) : null}
              </dl>
            </div>
          </SectionCard>
        </aside>
      </div>
    </PageContainer>
  );
}
