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
  listPermissionCatalog,
  updateAdminUser,
  type AdminRole,
  type AdminStaffUser,
  type PermissionDefinition,
} from "@/lib/adminRbacApi";
import { useAdminBrand } from "@/context/AdminBrandContext";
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
import {
  STOREFRONT_OPTIONS,
  storefrontLabel,
  type CategoryStore,
} from "@/types/category";

export default function AdminSettingsPage() {
  const { notify } = useAffiliateStore();
  const { storeQuery, brandOptions } = useAdminBrand();
  // Settings are per storefront; offer only the admin's storefronts.
  const settingsStores = brandOptions.filter(
    (o): o is { value: CategoryStore; label: string } => o.value !== "all"
  );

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
  // Default courier package, as typed (all four filled, or all empty).
  const [pkgDraft, setPkgDraft] = useState({ weightGrams: "", lengthCm: "", widthCm: "", heightCm: "" });
  const [savingSettings, setSavingSettings] = useState(false);

  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [staffUsers, setStaffUsers] = useState<AdminStaffUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loginHistory, setLoginHistory] = useState<AdminLoginHistoryItem[]>([]);
  const [rbacError, setRbacError] = useState<string | null>(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRolePerms, setNewRolePerms] = useState<string[]>(["orders.read"]);
  const [permissionCatalog, setPermissionCatalog] = useState<PermissionDefinition[]>([]);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRoleId, setNewUserRoleId] = useState("");
  // Empty = the new admin manages every storefront.
  const [newUserStores, setNewUserStores] = useState<CategoryStore[]>([]);
  const [savingScopeFor, setSavingScopeFor] = useState<string | null>(null);

  useEffect(() => {
    const token = getAdminToken();
    setHasToken(Boolean(token));
    setAdminUser(getAdminUser());
  }, []);

  // Follow the header's brand; otherwise keep the choice within scope.
  useEffect(() => {
    if (storeQuery) setStore(storeQuery);
    else if (
      settingsStores.length > 0 &&
      !settingsStores.some((o) => o.value === store)
    ) {
      setStore(settingsStores[0].value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeQuery, brandOptions]);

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
        const pkg = data.shippingConfig?.defaultPackage;
        setPkgDraft({
          weightGrams: pkg ? String(pkg.weightGrams) : "",
          lengthCm: pkg ? String(pkg.lengthCm) : "",
          widthCm: pkg ? String(pkg.widthCm) : "",
          heightCm: pkg ? String(pkg.heightCm) : "",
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
      const [me, roleList, userList, auditRes, loginRes, catalog] = await Promise.all([
        getAdminMe().catch(() => null),
        listAdminRoles(),
        listAdminUsers(),
        listAdminAuditLogs({ page: 1, limit: 20 }).catch(() => ({ items: [] })),
        listAdminLoginHistory({ page: 1, limit: 20 }).catch(() => ({ items: [] })),
        listPermissionCatalog().catch(() => [] as PermissionDefinition[]),
      ]);
      if (me) setAdminUser(me);
      setPermissionCatalog(catalog);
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
    const pkgValues = Object.values(pkgDraft).map((v) => v.trim());
    const pkgFilled = pkgValues.filter(Boolean).length;
    if (pkgFilled > 0 && pkgFilled < 4) {
      notify("Fill in all four default package fields, or leave them all empty.", "error");
      return;
    }
    const { defaultPackage: _oldPackage, ...otherShipping } = settings.shippingConfig ?? {};
    void _oldPackage;
    const shippingConfig =
      pkgFilled === 4
        ? {
            ...otherShipping,
            defaultPackage: {
              weightGrams: Math.round(Number(pkgDraft.weightGrams)),
              lengthCm: Number(pkgDraft.lengthCm),
              widthCm: Number(pkgDraft.widthCm),
              heightCm: Number(pkgDraft.heightCm),
            },
          }
        : Object.keys(otherShipping).length
          ? otherShipping
          : null;
    setSavingSettings(true);
    try {
      const updated = await updateAdminSettings(store, { ...settings, shippingConfig });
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
      if (newRolePerms.length === 0) {
        notify("Pick at least one permission for the role.", "error");
        return;
      }
      const created = await createAdminRole({
        name: newRoleName.trim(),
        permissions: newRolePerms,
      });
      setRoles((prev) => [...prev, created]);
      setNewRoleName("");
      setNewRolePerms(["orders.read"]);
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
        allowedStores: newUserStores,
      });
      setStaffUsers((prev) => [...prev, created]);
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
      setNewUserStores([]);
      notify(`Created admin user "${created.email}".`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to create user.",
        "error"
      );
    }
  };

  /** Toggle one storefront in an admin's scope (empty scope = all). */
  const handleToggleUserStore = async (user: AdminStaffUser, target: CategoryStore) => {
    const current = user.allowedStores ?? [];
    const next = current.includes(target)
      ? current.filter((s) => s !== target)
      : [...current, target];
    setSavingScopeFor(user.id);
    try {
      const updated = await updateAdminUser(user.id, { allowedStores: next });
      setStaffUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, ...updated } : u))
      );
      notify(
        next.length === 0
          ? `${user.email} now manages every storefront.`
          : `${user.email} manages ${next.map(storefrontLabel).join(", ")}.`
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update storefront access.",
        "error"
      );
    } finally {
      setSavingScopeFor(null);
    }
  };

  const permissionLabel = (key: string) =>
    permissionCatalog.find((p) => p.key === key)?.label ?? key;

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
                      {settingsStores.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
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
                    <p className="mt-1 text-[11px] text-[#6B7280]">
                      Orders at or above this amount ship free. 0 = never free.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Delivery Fee
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={settings.standardShippingFee ?? 0}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          standardShippingFee: Number(e.target.value) || 0,
                        })
                      }
                    />
                    <p className="mt-1 text-[11px] text-[#6B7280]">
                      Charged on every order. 0 = charge the courier&apos;s price
                      for the parcel instead.
                    </p>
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
                  <p className="text-xs font-semibold text-[#111827] mb-1">
                    Default courier package
                  </p>
                  <p className="text-[11px] text-[#6B7280] mb-2">
                    Used when booking a courier for products without their own packed weight or box size.
                    Leave empty to use 500 g in a 20 × 15 × 10 cm box.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {(
                      [
                        ["weightGrams", "Weight (g)", "500", 1],
                        ["lengthCm", "Length (cm)", "20", 0.1],
                        ["widthCm", "Width (cm)", "15", 0.1],
                        ["heightCm", "Height (cm)", "10", 0.1],
                      ] as const
                    ).map(([key, label, placeholder, step]) => (
                      <div key={key}>
                        <label className="block text-xs font-medium text-[#374151] mb-1">
                          {label}
                        </label>
                        <Input
                          type="number"
                          min={step}
                          step={step}
                          placeholder={placeholder}
                          value={pkgDraft[key]}
                          onChange={(e) => setPkgDraft({ ...pkgDraft, [key]: e.target.value })}
                        />
                      </div>
                    ))}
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
                  <form onSubmit={handleCreateRole} className="space-y-3">
                    <div className="flex gap-2">
                      <Input
                        required
                        placeholder="Role name (e.g. Support Agent)"
                        value={newRoleName}
                        onChange={(e) => setNewRoleName(e.target.value)}
                      />
                      <Button type="submit" variant="primary">
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                    {Array.from(new Set(permissionCatalog.map((p) => p.group))).map(
                      (group) => (
                        <div key={group}>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1">
                            {group}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                            {permissionCatalog
                              .filter((p) => p.group === group)
                              .map((p) => (
                                <label
                                  key={p.key}
                                  className="inline-flex items-center gap-2 text-xs text-[#374151] cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={newRolePerms.includes(p.key)}
                                    onChange={() =>
                                      setNewRolePerms((prev) =>
                                        prev.includes(p.key)
                                          ? prev.filter((k) => k !== p.key)
                                          : [...prev, p.key]
                                      )
                                    }
                                  />
                                  {p.label}
                                </label>
                              ))}
                          </div>
                        </div>
                      )
                    )}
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
                            {(r.permissions || []).includes("all")
                              ? "Full access"
                              : (r.permissions || []).map(permissionLabel).join(", ")}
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
                    <div className="col-span-2 flex flex-wrap items-center gap-3 text-xs text-[#374151]">
                      <span className="text-[#6B7280]">Storefronts:</span>
                      {STOREFRONT_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={newUserStores.includes(opt.value)}
                            onChange={() =>
                              setNewUserStores((prev) =>
                                prev.includes(opt.value)
                                  ? prev.filter((s) => s !== opt.value)
                                  : [...prev, opt.value]
                              )
                            }
                          />
                          {opt.label}
                        </label>
                      ))}
                      <span className="text-[#9CA3AF]">
                        {newUserStores.length === 0 ? "None ticked = all storefronts" : ""}
                      </span>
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
                          <div
                            className="flex flex-wrap items-center gap-1 mt-1.5"
                            title="Click to add or remove storefront access. None selected = all storefronts."
                          >
                            {STOREFRONT_OPTIONS.map((opt) => {
                              const scoped = (u.allowedStores ?? []).length > 0;
                              const on = !scoped || (u.allowedStores ?? []).includes(opt.value);
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={savingScopeFor === u.id}
                                  onClick={() => handleToggleUserStore(u, opt.value)}
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                    on && scoped
                                      ? "bg-[#111111] text-white border-[#111111]"
                                      : on
                                        ? "bg-[#F3F4F6] text-[#374151] border-[#E5E7EB]"
                                        : "bg-white text-[#9CA3AF] border-dashed border-[#D1D5DB]"
                                  }`}
                                >
                                  {opt.short}
                                </button>
                              );
                            })}
                            <span className="text-[10px] text-[#9CA3AF]">
                              {(u.allowedStores ?? []).length === 0 ? "all storefronts" : ""}
                            </span>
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
