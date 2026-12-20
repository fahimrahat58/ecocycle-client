"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Icons } from "@/components/ui/icons";

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    setError("");
    setSuccess("");
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const phoneNumber = String(formData.get("phoneNumber") || "").trim();
    const password = String(formData.get("password") || "");
    if (!name || !email || !phoneNumber || !password) { setError("Please fill in all fields."); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    setLoading(true);
    try {
      const { error: authError } = await authClient.signUp.email({ name, email, password, phoneNumber });
      if (authError) { setError(authError.message || "Registration failed."); return; }
      setSuccess("Account created successfully. Redirecting to your dashboard...");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const { error: authError } = await authClient.signIn.social({ provider: "google", callbackURL: "/dashboard" });
      if (authError) { setError(authError.message || "Google sign-up failed."); setLoading(false); }
    } catch {
      setError("Unable to continue with Google.");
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
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Join EcoCycle</p>
          <h1 className="mt-4 max-w-lg text-4xl font-bold tracking-tight text-[var(--foreground)] xl:text-5xl">Start your smarter recycling journey.</h1>
          <p className="mt-5 max-w-lg text-base leading-8 text-[var(--muted)]">Create a customer account to request pickups, track collection progress, and see your recycling impact  -  all in one place.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {[
              { title: "Easy requests", text: "Schedule pickups in a guided flow." },
              { title: "Live tracking", text: "Follow every status update." },
              { title: "Clear pricing", text: "Fees based on collected weights." },
              { title: "Real impact", text: "See recycling outcomes." },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-[var(--border)] bg-white p-4">
                <p className="text-sm font-semibold text-[var(--foreground)]">{item.title}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">{item.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 text-center lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)] text-white"><Icons.leaf size={20} /></span>
              <span className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Eco<span className="text-[var(--primary)]">Cycle</span></span>
            </Link>
          </div>
          <div className="eco-card p-7 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">Create account</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[var(--foreground)]">Get started with EcoCycle</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Create your customer account to request and track waste pickups.</p>

            <form onSubmit={handleRegister} className="mt-7 space-y-4">
              <div>
                <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-gray-700">Full name</label>
                <input id="name" name="name" type="text" autoComplete="name" required placeholder="Enter your full name"
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
              </div>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-gray-700">Email address</label>
                <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com"
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
              </div>
              <div>
                <label htmlFor="phoneNumber" className="mb-1.5 block text-sm font-medium text-gray-700">Phone number</label>
                <input id="phoneNumber" name="phoneNumber" type="tel" autoComplete="tel" required placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-gray-700">Password</label>
                <div className="relative">
                  <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} required placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 pr-12 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]">
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[var(--muted)]">Must be at least 8 characters.</p>
              </div>

              {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
              {success && <div role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{success}</div>}

              <button type="submit" disabled={loading} className="inline-flex w-full items-center justify-center rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60">
                {loading ? "Creating account..." : "Create account"}
              </button>
            </form>

            <p className="mt-4 text-center text-xs leading-5 text-[var(--muted)]">By creating an account, you agree to use EcoCycle responsibly. Public registration creates a customer account only.</p>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--border)]" />
              <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Or continue with</span>
              <div className="h-px flex-1 bg-[var(--border)]" />
            </div>

            <button type="button" onClick={handleGoogleRegister} disabled={loading} className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC5E" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              Continue with Google
            </button>

            <p className="mt-7 text-center text-sm text-[var(--muted)]">
              Already have an account? <Link href="/login" className="font-semibold text-[var(--primary)] hover:underline">Sign in</Link>
            </p>
          </div>
          <p className="mt-6 text-center text-xs text-[var(--muted)]"><Link href="/" className="hover:text-[var(--foreground)] hover:underline">? Back to home</Link></p>
        </div>
      </div>
    </main>
  );
}
