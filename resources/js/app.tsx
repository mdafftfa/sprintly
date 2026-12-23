import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import type { ComponentType, ReactNode } from 'react';

import { AuthProvider } from '@/contexts/auth-context';
import { Toaster } from '@/components/ui/sonner';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';

const appPages = new Set([
    'dashboard',
    'super-admin-users',
    'audit-log',
    'board',
    'card',
    'profile',
    'organizations',
    'organization-profile',
    'workspace-profile',
    'settings',
    'wiki',
    'notifications',
    'workspace-archive',
]);
const guestPages = new Set(['auth/login', 'auth/register']);

type LayoutComponent = ComponentType & {
    layout?: (page: ReactNode) => ReactNode;
};

const appName = import.meta.env.VITE_APP_NAME || 'AGSATU Task Manager';

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    progress: {
        color: '#0e5c4a',
    },
    resolve: async (name) => {
        const pages = import.meta.glob('./pages/**/*.tsx') as Record<
            string,
            () => Promise<{ default: LayoutComponent }>
        >;
        const importer = pages[`./pages/${name}.tsx`];

        if (!importer) {
            throw new Error(`Inertia page not found: ${name}`);
        }

        const page = await importer();

        if (appPages.has(name)) {
            page.default.layout = (children) => (
                <AppLayout>{children}</AppLayout>
            );
        } else if (guestPages.has(name)) {
            page.default.layout = (children) => (
                <AuthLayout>{children}</AuthLayout>
            );
        }

        return page.default;
    },
    setup({ el, App, props }) {
        createRoot(el).render(
            <AuthProvider>
                <ConfirmProvider>
                    <App {...props} />
                    <Toaster />
                </ConfirmProvider>
            </AuthProvider>,
        );
    },
});
