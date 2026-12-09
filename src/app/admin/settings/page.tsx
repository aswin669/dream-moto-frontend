"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock, LogOut, Plus, Save, Shield, Trash2 } from "lucide-react";
import { AdminLoginDialog } from "@/components/admin/AdminLoginDialog";
import {
  Button,
  Card,
  Input,
  Select,
} from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  clearAdminSession,
  getAdminToken,
  getAdminUser,
  type AdminLoginResponse,
  type AdminUser,
} from "@/lib/adminAuth";
import {
  createAdminRole,
  createAdminUser,
  deleteAdminUser,
  getAdminMe,
  listAdminRoles,
  listAdminUsers,
  type AdminRole,
  type AdminStaffUser,
} from "@/lib/adminRbacApi";
import {
  listAdminAuditLogs,
  listAdminLoginHistory,
  type AdminAuditLog,
  type AdminLoginHistoryItem,
} from "@/lib/analyticsAndContactApi";
import { ApiError } from "@/lib/apiError";
import {
  getAdminSettings,
  updateAdminSettings,
  type StoreSettings,
} from "@/lib/settingsApi";
import type { CategoryStore } from "@/types/category";

export default function AdminSettingsPage() {
  const { notify } = useAffiliateStore();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<"store" | "rbac">("store");
  const [store, setStore] = useState<CategoryStore>("dream-moto");
  const [settings, setSettings] = useState<StoreSettings>({
    store: "dream-moto",
    storeName: "DREAM MOTO",
    tagline: "",
    freeShippingThreshold: 999,
    standardShippingFee: 99,
    taxPercentage: 18,
    gstin: "",
    gateways: { razorpay: true, upi: true, cod: true },
    socialLinks: { instagram: "" },
  });
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [staffUsers, setStaffUsers] = useState<AdminStaffUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loginHistory, setLoginHistory] = useState<AdminLoginHistoryItem[]>([]);
  const [rbacError, setRbacError] = useState<string | null>(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRolePerms, setNewRolePerms] = useState("orders");
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRoleId, setNewUserRoleId] = useState("");

  useEffect(() => {
    const token = getAdminToken();
    setHasToken(Boolean(token));
    setAdminUser(getAdminUser());
  }, []);

  const handleAuthFailure = useCallback(() => {
    clearAdminSession();
    setHasToken(false);
    setAdminUser(null);
    setLoginOpen(true);
  }, []);

  const loadSettings = useCallback(async () => {
    if (!getAdminToken()) return;
    setLoadingSettings(true);
    try {
      const data = await getAdminSettings(store);
      if (data) {
        setSettings({
          ...data,
          store,
          gateways: data.gateways || { razorpay: true, upi: true, cod: true },
          socialLinks: data.socialLinks || { instagram: "" },
        });
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
      } else {
        notify(
          err instanceof Error ? err.message : "Failed to load settings.",
          "error"
        );
      }
    } finally {
      setLoadingSettings(false);
    }
  }, [store, handleAuthFailure, notify]);

  const loadRbac = useCallback(async () => {
    if (!getAdminToken()) return;
    setRbacError(null);
    try {
      const [me, roleList, userList, auditRes, loginRes] = await Promise.all([
        getAdminMe().catch(() => null),
        listAdminRoles(),
        listAdminUsers(),
        listAdminAuditLogs({ page: 1, limit: 20 }).catch(() => ({ items: [] })),
        listAdminLoginHistory({ page: 1, limit: 20 }).catch(() => ({ items: [] })),
      ]);
      if (me) setAdminUser(me);
      setRoles(Array.isArray(roleList) ? roleList : []);
      setStaffUsers(Array.isArray(userList) ? userList : []);
      setAuditLogs(auditRes.items || []);
      setLoginHistory(loginRes.items || []);
      if (Array.isArray(roleList) && roleList[0] && !newUserRoleId) {
        setNewUserRoleId(roleList[0].id);
      }
    } catch (err) {
      setRbacError(
        err instanceof Error
          ? err.message
          : "RBAC management requires Super Admin permissions."
      );
    }
  }, [newUserRoleId]);

  useEffect(() => {
    if (!hasToken) return;
    if (activeTab === "store") loadSettings();
    else loadRbac();
  }, [hasToken, activeTab, loadSettings, loadRbac]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await updateAdminSettings(store, settings);
      setSettings({ ...settings, ...updated });
      notify(`Saved ${store} settings.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save settings.",
        "error"
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await createAdminRole({
        name: newRoleName.trim(),
        permissions: newRolePerms
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setRoles((prev) => [...prev, created]);
      setNewRoleName("");
      notify(`Created role "${created.name}".`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to create role.",
        "error"
      );
    }
  };

  const handleCreateStaffUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await createAdminUser({
        name: newUserName.trim(),
        email: newUserEmail.trim(),
        password: newUserPassword,
        roleId: newUserRoleId,
      });
      setStaffUsers((prev) => [...prev, created]);
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
      notify(`Created admin user "${created.email}".`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to create user.",
        "error"
      );
    }
  };

  const handleDeleteStaffUser = async (id: string) => {
    try {
      await deleteAdminUser(id);
      setStaffUsers((prev) => prev.filter((u) => u.id !== id));
      notify("Admin user deleted.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to delete user.",
        "error"
      );
    }
  };

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#111111]">
            Store Settings &amp; RBAC
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            Configure shipping, tax, payment gateways, and admin roles/users.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasToken ? (
            <>
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs text-[#4B5563]">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{adminUser?.email || "Admin authenticated"}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  clearAdminSession();
                  setHasToken(false);
                  setAdminUser(null);
                  notify("Signed out.");
                }}
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={() => setLoginOpen(true)}>
              <Lock className="w-4 h-4" />
              Admin Sign In
            </Button>
          )}
        </div>
      </Card>

      {!hasToken ? (
        <Card className="p-8 text-center space-y-3">
          <Lock className="w-6 h-6 mx-auto text-[#111111]" />
          <h3 className="text-sm font-semibold text-[#111111]">
            Admin Authentication Required
          </h3>
          <Button variant="primary" onClick={() => setLoginOpen(true)}>
            Sign In to Continue
          </Button>
        </Card>
      ) : (
        <>
          <div className="flex gap-2">
            <Button
              variant={activeTab === "store" ? "primary" : "outline"}
              onClick={() => setActiveTab("store")}
            >
              Store Settings
            </Button>
            <Button
              variant={activeTab === "rbac" ? "primary" : "outline"}
              onClick={() => setActiveTab("rbac")}
            >
              <Shield className="w-4 h-4" />
              Admin Roles &amp; Users
            </Button>
          </div>

          {activeTab === "store" ? (
            <Card className="p-5">
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="flex items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
                  <div className="w-48">
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Select Store
                    </label>
                    <Select
                      value={store}
                      onChange={(e) =>
                        setStore(e.target.value as CategoryStore)
                      }
                    >
                      <option value="dream-moto">dream-moto</option>
                      <option value="dream-decore">dream-decore</option>
                    </Select>
                  </div>
                  {loadingSettings && (
                    <span className="text-xs text-[#6B7280]">Loading...</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Store Name
                    </label>
                    <Input
                      value={settings.storeName || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, storeName: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Tagline
                    </label>
                    <Input
                      value={settings.tagline || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, tagline: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Free Shipping Threshold
                    </label>
                    <Input
                      type="number"
                      value={settings.freeShippingThreshold ?? 999}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          freeShippingThreshold: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Standard Shipping Fee
                    </label>
                    <Input
                      type="number"
                      value={settings.standardShippingFee ?? 99}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          standardShippingFee: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Tax (%)
                    </label>
                    <Input
                      type="number"
                      value={settings.taxPercentage ?? 18}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          taxPercentage: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      GSTIN
                    </label>
                    <Input
                      value={settings.gstin || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, gstin: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#374151] mb-1">
                    Instagram URL
                  </label>
                  <Input
                    value={settings.socialLinks?.instagram || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        socialLinks: {
                          ...settings.socialLinks,
                          instagram: e.target.value,
                        },
                      })
                    }
                  />
                </div>

                <div className="flex flex-wrap gap-6 pt-1 text-xs text-[#374151]">
                  {(["razorpay", "upi", "cod"] as const).map((gw) => (
                    <label
                      key={gw}
                      className="inline-flex items-center gap-2 uppercase cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(settings.gateways?.[gw])}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            gateways: {
                              ...settings.gateways,
                              [gw]: e.target.checked,
                            },
                          })
                        }
                      />
                      {gw}
                    </label>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#E5E7EB] flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={savingSettings}
                  >
                    <Save className="w-4 h-4" />
                    {savingSettings ? "Saving..." : "Save Store Settings"}
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <div className="space-y-5">
              {rbacError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {rbacError}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card className="p-5 space-y-4">
                  <h3 className="text-sm font-bold text-[#111111]">Roles</h3>
                  <form onSubmit={handleCreateRole} className="flex gap-2">
                    <Input
                      required
                      placeholder="Role name (e.g. Support Agent)"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                    />
                    <Input
                      placeholder="Permissions (comma-sep)"
                      value={newRolePerms}
                      onChange={(e) => setNewRolePerms(e.target.value)}
                    />
                    <Button type="submit" variant="primary">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </form>
                  <div className="space-y-2">
                    {roles.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-lg border border-[#E5E7EB] flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[#111111]">
                            {r.name}
                          </div>
                          <div className="text-[#6B7280]">
                            {(r.permissions || []).join(", ")}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-5 space-y-4">
                  <h3 className="text-sm font-bold text-[#111111]">
                    Admin Users
                  </h3>
                  <form
                    onSubmit={handleCreateStaffUser}
                    className="grid grid-cols-2 gap-2"
                  >
                    <Input
                      required
                      placeholder="Name"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                    />
                    <Input
                      required
                      type="email"
                      placeholder="Email"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                    />
                    <Input
                      required
                      type="password"
                      placeholder="Password"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Select
                        required
                        value={newUserRoleId}
                        onChange={(e) => setNewUserRoleId(e.target.value)}
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </Select>
                      <Button type="submit" variant="primary">
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </form>
                  <div className="space-y-2">
                    {staffUsers.map((u) => (
                      <div
                        key={u.id}
                        className="p-3 rounded-lg border border-[#E5E7EB] flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[#111111]">
                            {u.name}
                          </div>
                          <div className="text-[#6B7280]">
                            {u.email} •{" "}
                            {typeof u.role === "string"
                              ? u.role
                              : u.role?.name || ""}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteStaffUser(u.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card className="p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#111111]">
                    Audit Logs ({auditLogs.length})
                  </h3>
                  {auditLogs.length === 0 ? (
                    <p className="text-xs text-[#6B7280]">No audit log entries found.</p>
                  ) : (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto text-xs">
                      {auditLogs.map((log) => (
                        <div key={log.id} className="p-2.5 rounded-lg border border-[#E5E7EB]">
                          <div className="flex justify-between font-semibold text-[#111111]">
                            <span>{log.action}</span>
                            <span className="text-[#6B7280] font-normal">
                              {new Date(log.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <div className="text-[#6B7280] mt-0.5">
                            {log.adminUser?.name || log.adminUser?.email || "Admin"} •{" "}
                            {log.resource || ""} {log.ipAddress ? `(${log.ipAddress})` : ""}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card className="p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#111111]">
                    Admin Login History ({loginHistory.length})
                  </h3>
                  {loginHistory.length === 0 ? (
                    <p className="text-xs text-[#6B7280]">No login history records found.</p>
                  ) : (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto text-xs">
                      {loginHistory.map((item) => (
                        <div key={item.id} className="p-2.5 rounded-lg border border-[#E5E7EB]">
                          <div className="flex justify-between font-semibold">
                            <span className="text-[#111111]">{item.email}</span>
                            <span
                              className={
                                item.status === "SUCCESS"
                                  ? "text-emerald-600"
                                  : "text-red-600"
                              }
                            >
                              {item.status}
                            </span>
                          </div>
                          <div className="text-[#6B7280] mt-0.5">
                            {new Date(item.createdAt).toLocaleString()} •{" "}
                            {item.ipAddress || "—"}
                            {item.failureReason ? ` • ${item.failureReason}` : ""}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          )}
        </>
      )}

      <AdminLoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={(session: AdminLoginResponse) => {
          setHasToken(true);
          setAdminUser(session.user);
          notify(`Signed in as ${session.user?.name || session.user?.email}`);
        }}
      />
    </div>
  );
}
