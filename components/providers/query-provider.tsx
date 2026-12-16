"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { UI_MODE_WRITE_MESSAGE } from "@/lib/mock-api";
import { toast } from "@/stores/toast-store";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      /** Teks toast saat berhasil; fungsi menerima variabel mutasi. */
      success?: string | ((variables: unknown) => string);
      /** Tampilkan kegagalan sebagai toast (untuk aksi di luar form; form menampilkan error-nya sendiri). */
      errorToast?: boolean;
    };
  }
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 },
        },
        mutationCache: new MutationCache({
          onSuccess: (_data, variables, _context, mutation) => {
            const success = mutation.meta?.success;
            if (success) toast("success", typeof success === "function" ? success(variables) : success);
          },
          onError: (error, _variables, _context, mutation) => {
            if (mutation.meta?.errorToast) toast(error.message === UI_MODE_WRITE_MESSAGE ? "info" : "error", error.message);
          },
        }),
      }),
  );
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
