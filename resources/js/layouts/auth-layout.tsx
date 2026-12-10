import * as React from 'react';
import { router } from '@inertiajs/react';

import { useAuth } from '@/contexts/auth-context';
import { Spinner } from '@/components/ui/spinner';

export default function AuthLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { user, loading } = useAuth();

    React.useEffect(() => {
        if (!loading && user) {
            router.visit('/dashboard', { replace: true });
        }
    }, [loading, user]);

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-paper">
                <Spinner size="lg" />
            </div>
        );
    }

    if (user) return null;

    return <>{children}</>;
}
