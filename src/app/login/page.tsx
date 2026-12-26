"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { MOTION_EASE, PRESS_TRANSITION } from "@/components/motion/app-motion";
import { authClient } from "@/lib/auth-client";
import { clearAuthTokenCache, primeAuthToken } from "@/lib/auth-runtime";
import { clearCustomerResourceCache } from "@/hooks/use-customer-resource";
import { clearProfileUpdate } from "@/lib/profile-sync";
import { apiRequest } from "@/lib/api";
import { getAuthErrorMessage } from "@/lib/auth-messages";
import {
  CUSTOMER_PICKUP_PATH,
  getPostAuthDestination,
  getRegisterHref,
  getSafeRedirect,
} from "@/lib/auth-redirect";
import { Icons } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { AuthPageSkeleton } from "@/components/ui/skeletons";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const next = getSafeRedirect(searchParams?.get("next"));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setError("");
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!email) nextFieldErrors.email = "Email address is required.";
    else if (!EMAIL_PATTERN.test(email)) nextFieldErrors.email = "Enter a valid email address.";
    if (!password) nextFieldErrors.password = "Password is required.";
    setFieldErrors(nextFieldErrors);

    if (nextFieldErrors.email || nextFieldErrors.password) {
      toast.error("Check your sign-in details", nextFieldErrors.email ?? nextFieldErrors.password);
      return;
    }

    setLoading(true);
    try {
      const { error: authError } = await authClient.signIn.email({ email, password });
      if (authError) {
        const message = getAuthErrorMessage(authError, "signin");
        setError(message);
        toast.error("Sign in failed", message);
        return;
      }

      // A new session must never reuse a token or cached resource data from a previous user.
      clearAuthTokenCache();
      clearCustomerResourceCache();
      clearProfileUpdate();

      const { data: tokenData, error: tokenError } = await authClient.token();
      if (tokenError || !tokenData?.token) {
        const message = "We couldn't verify your session. Please try again.";
        setError(message);
        toast.error("Sign in failed", message);
        return;
      }

      primeAuthToken(tokenData.token);

      let role = "CUSTOMER";
      try {
        const result = await apiRequest<{ success: boolean; user: { id: string; email: string; role: string } }>("/me", {
          token: tokenData.token,
        });
        role = result.user.role;
      } catch {
        const message = "You were signed in, but we couldn't load your profile. Please try again.";
        setError(message);
        toast.error("Sign in failed", message);
        return;
      }

      const destination = getPostAuthDestination(role, next);
      toast.success(
        "Signed in successfully",
        destination === CUSTOMER_PICKUP_PATH
          ? "You're signed in. Let's schedule your pickup."
          : "Welcome back. Opening your dashboard.",
      );
      router.replace(destination);
      router.refresh();
    } catch (caught) {
      const message = getAuthErrorMessage(caught, "signin");
      setError(message);
      toast.error("Sign in failed", message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (loading) return;
    setError("");
    setFieldErrors({});
    setLoading(true);
    try {
      clearCustomerResourceCache();
      clearProfileUpdate();
      const callbackURL = next ?? "/dashboard";
      const { error: authError } = await authClient.signIn.social({ provider: "google", callbackURL });
      if (authError) {
        const message = getAuthErrorMessage(authError, "social");
        setError(message);
        toast.error("Google sign-in failed", message);
        setLoading(false);
      }
    } catch (caught) {
      const message = getAuthErrorMessage(caught, "social");
      setError(message);
      toast.error("Google sign-in failed", message);
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--background)]">
      <div className="eco-container grid min-h-screen items-center gap-10 py-10 lg:grid-cols-2 lg:py-16">
        <div className="hidden lg:block">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary)] text-white"><Icons.leaf size={22} /></span>
            <span className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Eco<span className="text-[var(--primary)]">Cycle</span></span>
          </Link>
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Welcome back</p>
          <h1 className="mt-4 max-w-lg text-4xl font-bold tracking-tight text-[var(--foreground)] xl:text-5xl">Manage waste collection with confidence.</h1>
          <p className="mt-5 max-w-lg text-base leading-8 text-[var(--muted)]">Sign in to track requests, manage pickups, review recycling outcomes, and keep your community cleaner.</p>
          <div className="mt-10 space-y-4">
            {["Track collection requests in real time", "Role-based dashboards for every workflow", "Transparent fees and recycling results"].map((t) => (
              <div key={t} className="flex items-center gap-3 text-sm text-[var(--foreground)]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Icons.checkCircle size={16} /></span>
                {t}
              </div>
            ))}
          </div>
          <div className="mt-12 overflow-hidden rounded-[1.5rem] border border-[var(--border)] shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1200&q=80" alt="Recyclable materials sorted for collection" className="h-72 w-full object-cover" />
          </div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 text-center lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)] text-white"><Icons.leaf size={20} /></span>
              <span className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Eco<span className="text-[var(--primary)]">Cycle</span></span>
            </Link>
          </div>
          <motion.div
            className="eco-card p-7 sm:p-8"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: MOTION_EASE }}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">Sign in</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[var(--foreground)]">Welcome back</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              {next === CUSTOMER_PICKUP_PATH
                ? "Sign in to continue to your pickup request."
                : "Enter your details to access your EcoCycle dashboard."}
            </p>

            <form onSubmit={handleLogin} className="mt-7 space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-gray-700">Email address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                  onChange={() => setFieldErrors((current) => ({ ...current, email: undefined }))}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
                />
                {fieldErrors.email && <p id="email-error" className="mt-1.5 text-sm text-red-600">{fieldErrors.email}</p>}
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-gray-700">Password</label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="Enter your password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? "password-error" : undefined}
                    onChange={() => setFieldErrors((current) => ({ ...current, password: undefined }))}
                    className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 pr-12 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
                  />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]">
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {fieldErrors.password && <p id="password-error" className="mt-1.5 text-sm text-red-600">{fieldErrors.password}</p>}
              </div>

              {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

              <motion.button type="submit" disabled={loading} whileTap={{ scale: 0.99 }} transition={PRESS_TRANSITION} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60">
                {loading && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                {loading ? "Signing in..." : "Sign in"}
              </motion.button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--border)]" />
              <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Or continue with</span>
              <div className="h-px flex-1 bg-[var(--border)]" />
            </div>

            <motion.button type="button" onClick={handleGoogleLogin} disabled={loading} whileTap={{ scale: 0.99 }} transition={PRESS_TRANSITION} className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC5E" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              Continue with Google
            </motion.button>

            <p className="mt-7 text-center text-sm text-[var(--muted)]">
              Don&apos;t have an account? <Link href={getRegisterHref(next)} className="font-semibold text-[var(--primary)] hover:underline">Create one</Link>
            </p>
          </motion.div>
          <p className="mt-6 text-center text-xs text-[var(--muted)]"><Link href="/" className="hover:text-[var(--foreground)] hover:underline">Back to home</Link></p>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton label="Loading sign-in form" />}>
      <LoginForm />
    </Suspense>
  );
}
