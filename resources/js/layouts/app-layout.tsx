import * as React from 'react';
import { router } from '@inertiajs/react';

import { useAuth } from '@/contexts/auth-context';
import { AppShell } from '@/components/layout/app-shell';
import { Spinner } from '@/components/ui/spinner';
import { TimerProvider } from '@/contexts/timer-context';

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();

    React.useEffect(() => {
        if (!loading && !user) {
            router.visit('/login', { replace: true });
        }
    }, [loading, user]);

    if (loading || !user) {
        return (
            <div className="flex h-screen items-center justify-center bg-paper">
                <Spinner size="lg" />
            </div>
        );
    }

    return (
        <TimerProvider>
            <AppShell>{children}</AppShell>
        </TimerProvider>
    );
}
