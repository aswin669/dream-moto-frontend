"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { Button, Input } from "@/components/admin/ui/primitives";
import {
  ADMIN_SESSION_EVENT,
  getAdminRefreshToken,
  isAdminTokenActive,
  loginAdmin,
  refreshAdminSession,
} from "@/lib/adminAuth";

type AuthStatus = "loading" | "authed" | "guest";

export function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const sync = () => {
      if (isAdminTokenActive()) {
        setStatus("authed");
        return;
      }
      if (getAdminRefreshToken()) {
        // Access token expired but a refresh token exists — rotate it.
        setStatus("loading");
        refreshAdminSession()
          .then(() => setStatus("authed"))
          .catch(() => setStatus("guest"));
        return;
      }
      setStatus("guest");
    };
    sync();
    const handlePageShow = () => sync();
    window.addEventListener(ADMIN_SESSION_EVENT, sync);
    window.addEventListener("storage", sync);
    window.addEventListener("popstate", sync);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener(ADMIN_SESSION_EVENT, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("popstate", sync);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [pathname]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] text-sm text-[#6B7280]">
        Checking admin session…
      </div>
    );
  }

  if (status === "guest") {
    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setSubmitting(true);
      try {
        await loginAdmin(email, password);
        setPassword("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to sign in.");
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] px-4">
        <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-2xl shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <span className="w-10 h-10 rounded-xl bg-[#ED1F24] text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-lg font-semibold text-[#111111]">D-Zone Admin</h1>
              <p className="text-xs text-[#6B7280]">Sign in to continue to the dashboard</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Admin Email
              </label>
              <Input
                type="email"
                required
                placeholder="admin@dzone.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Password
              </label>
              <Input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            <Button type="submit" variant="primary" disabled={submitting} className="w-full">
              <Lock className="w-3.5 h-3.5" />
              {submitting ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
