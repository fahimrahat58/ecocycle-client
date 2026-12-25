import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PublicSiteFooter } from "@/components/public-site-footer";
import { PublicSiteHeader } from "@/components/public-site-header";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";
import { ToastProvider } from "@/components/ui/toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EcoCycle - Recycling Collection Platform",
  description:
    "Submit multi-category recycling collection requests, provide service-area pickup details, follow operator assignment and collection records, review processing results and fees, and complete Stripe test-mode checkout where configured.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ToastProvider>
          <ConfirmDialogProvider>
            <Suspense fallback={null}>
              <PublicSiteHeader />
            </Suspense>
            {children}
            <Suspense fallback={null}>
              <PublicSiteFooter />
            </Suspense>
          </ConfirmDialogProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
