"use client";

import React, { useState } from "react";
import { Lock } from "lucide-react";
import { Button, Dialog, Input } from "@/components/admin/ui/primitives";
import { loginAdmin, type AdminLoginResponse } from "@/lib/adminAuth";

export function AdminLoginDialog({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: (session: AdminLoginResponse) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const session = await loginAdmin(email, password);
      setPassword("");
      onSuccess(session);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Admin Sign In"
      description="Authenticate with your D-Zone ADMIN account to manage store categories."
      maxWidth="max-w-md"
    >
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

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            <Lock className="w-3.5 h-3.5" />
            {submitting ? "Signing in..." : "Sign In"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
