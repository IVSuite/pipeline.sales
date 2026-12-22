"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { Suspense, useState } from "react";
import { PwaRegister } from "@/components/shared/pwa-register";
import { IvSuiteBridge } from "@/components/shared/iv-suite-bridge";
import { RealtimeSync } from "@/components/shared/realtime-sync";
import { LanguageProvider, useI18n } from "@/lib/i18n/language-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <LanguageProvider>
        <QueryClientProvider client={queryClient}>
          <PwaRegister />
          {/* Leads, deals, companies and tasks are shared with the Marketing
              module; refetch whenever the shared rows change anywhere. */}
          <RealtimeSync />
          {/* Suspense because the bridge reads useSearchParams, and /login is
              statically rendered — without it the whole page opts out of static
              generation and gets slower, which is the opposite of the goal. */}
          <Suspense fallback={null}>
            <IvSuiteBridge />
          </Suspense>
          {children}
          <LocalizedToaster />
        </QueryClientProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

/** Toasts follow the reading direction: top-right in English, top-left in Arabic. */
function LocalizedToaster() {
  const { dir } = useI18n();
  return (
    <Toaster richColors position={dir === "rtl" ? "top-left" : "top-right"} theme="system" dir={dir} />
  );
}
