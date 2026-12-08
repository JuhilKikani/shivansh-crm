"use client";

import { ThemeProvider } from "next-themes";
import { Tooltip } from "radix-ui";
import { Toaster } from "sonner";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
    <Tooltip.Provider delayDuration={350}>{children}</Tooltip.Provider>
    <Toaster position="bottom-right" richColors closeButton />
  </ThemeProvider>;
}
