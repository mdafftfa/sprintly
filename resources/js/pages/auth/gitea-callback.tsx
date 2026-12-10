import { Suspense } from "react";

import { Spinner } from "@/components/ui/spinner";
import { GiteaCallbackClient } from "./gitea-callback-client";

export default function GiteaCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <GiteaCallbackClient />
    </Suspense>
  );
}
