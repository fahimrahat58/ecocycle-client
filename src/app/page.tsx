"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";

export default function Home() {
  const [status, setStatus] = useState("Checking backend...");

  useEffect(() => {
    apiRequest<{ success: boolean; message: string }>("/health")
      .then((data) => {
        setStatus(data.message);
      })
      .catch(() => {
        setStatus("Backend connection failed");
      });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-950 text-white">
      <div className="rounded-xl border border-gray-700 p-8 text-center">
        <h1 className="mb-4 text-3xl font-bold">EcoCycle</h1>
        <p>Backend Status: {status}</p>
      </div>
    </main>
  );
}
