"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";

const stats = [
  {
    title: "Total Requests",
    value: "0",
    icon: "📦",
    color: "bg-blue-50 text-blue-700",
  },
  {
    title: "Pending Pickups",
    value: "0",
    icon: "⏳",
    color: "bg-amber-50 text-amber-700",
  },
  {
    title: "Completed",
    value: "0",
    icon: "♻️",
    color: "bg-green-50 text-green-700",
  },
  {
    title: "Total Payments",
    value: "৳0",
    icon: "💳",
    color: "bg-purple-50 text-purple-700",
  },
];

export default function CustomerDashboard() {
  const router = useRouter();

  const { data: session, isPending } = authClient.useSession();

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  const handleLogout = async () => {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  };

  if (isPending || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <Link href="/" className="text-2xl font-bold text-green-700">
            EcoCycle
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="font-semibold text-gray-800">{session.user.name}</p>
              <p className="text-xs text-gray-500">Customer</p>
            </div>

            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-8">
          <p className="text-sm font-medium text-green-700">
            CUSTOMER DASHBOARD
          </p>

          <h1 className="mt-2 text-3xl font-bold text-gray-900">
            Welcome, {session.user.name}!
          </h1>

          <p className="mt-2 text-gray-500">
            Manage your waste collection and recycling activities.
          </p>
        </div>

        {/* Profile */}
        <section className="mb-8 rounded-2xl border bg-white p-6">
          <h2 className="mb-4 text-lg font-bold text-gray-900">My Profile</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm text-gray-500">Full Name</p>
              <p className="font-medium text-gray-800">{session.user.name}</p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Email Address</p>
              <p className="font-medium text-gray-800">{session.user.email}</p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Account Role</p>
              <p className="font-medium text-green-700">Customer</p>
            </div>
          </div>
        </section>

        {/* Statistics */}
        <section>
          <h2 className="mb-5 text-xl font-bold text-gray-900">
            My Activities
          </h2>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.title}
                className="rounded-2xl border bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">{stat.title}</p>

                  <span className={`rounded-xl p-3 ${stat.color}`}>
                    {stat.icon}
                  </span>
                </div>

                <h3 className="mt-4 text-3xl font-bold text-gray-900">
                  {stat.value}
                </h3>
              </div>
            ))}
          </div>
        </section>

        {/* Pickup Request */}
        <section className="mt-8 rounded-2xl bg-green-700 p-8 text-white">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold">Ready to recycle?</h2>

            <p className="mt-2 text-green-100">
              Schedule a waste collection request and help make your community
              cleaner.
            </p>

            <button
              disabled
              className="mt-6 cursor-not-allowed rounded-lg bg-white/60 px-6 py-3 font-semibold text-green-900"
              title="Pickup request feature is under development"
            >
              Pickup Request — Coming Soon
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
