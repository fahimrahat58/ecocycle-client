import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PublicSiteFooter } from "@/components/public-site-footer";
import { PublicSiteHeader } from "@/components/public-site-header";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";
import { ToastProvider } from "@/components/ui/toast";
import { AppMotionProvider, RouteTransition } from "@/components/motion/app-motion";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Runs before body content paints so persisted dark mode applies without a flash.
const themeInitScript = `(function(){try{if(window.localStorage.getItem("ecocycle-theme")==="dark"){document.documentElement.classList.add("dark");}else{document.documentElement.classList.remove("dark");}}catch(e){}})();`;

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
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <AppMotionProvider>
          <ToastProvider>
            <ConfirmDialogProvider>
              <Suspense fallback={null}>
                <PublicSiteHeader />
              </Suspense>
              <RouteTransition>{children}</RouteTransition>
              <Suspense fallback={null}>
                <PublicSiteFooter />
              </Suspense>
            </ConfirmDialogProvider>
          </ToastProvider>
        </AppMotionProvider>
      </body>
    </html>
  );
}
