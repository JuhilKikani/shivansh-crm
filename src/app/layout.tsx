import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";
import "./dashboard.css";
import "./features.css";
import "./workspace-styles.css";

export const metadata: Metadata = {
  title: { default: "Shivansh CRM", template: "%s | Shivansh CRM" },
  description: "Sales and customer relationship management for your companies.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning><body><Providers>{children}</Providers></body></html>;
}
