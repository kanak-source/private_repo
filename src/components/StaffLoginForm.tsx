"use client";

import { FormEvent, useState } from "react";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { getFirebaseClientAuth } from "@/lib/firebase/client";

export default function StaffLoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");

    try {
      if (email.toLowerCase() === "seller@kbm.local") {
        const response = await fetch("/api/staff/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Demo seller access is unavailable.");
        }
      } else {
        const auth = getFirebaseClientAuth();
        const credential = await signInWithEmailAndPassword(auth, email, password);
        const idToken = await credential.user.getIdToken();
        const response = await fetch("/api/staff/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });
        const result = await response.json();
        if (!response.ok) {
          await signOut(auth);
          throw new Error(result.error || "Seller access is unavailable.");
        }
      }

      const requestedPath = new URLSearchParams(window.location.search).get("next");
      const destination = requestedPath?.startsWith("/seller")
        ? requestedPath
        : "/seller";
      router.replace(destination);
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message.startsWith("Firebase:")
            ? "Sign-in failed. Check your details and try again."
            : error.message
          : "Sign-in failed. Check your details and try again.",
      );
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      {process.env.NODE_ENV === "development" && (
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs leading-relaxed text-orange-950">
          <strong>Local development demo account:</strong> seller@kbm.local · KBM@Demo2026
          <span className="mt-1 block">This demo sign-in is unavailable in production.</span>
        </div>
      )}
      <label className="grid gap-1.5 text-sm font-semibold text-gray-800">
        Work email
        <input
          className="field"
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
        />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold text-gray-800">
        Password
        <input
          className="field"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
        {busy ? "Signing in..." : "Sign in to Seller Dashboard"}
      </button>
    </form>
  );
}
