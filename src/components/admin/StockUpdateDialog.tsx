"use client";

import React, { useEffect, useState } from "react";
import { Boxes } from "lucide-react";
import { Button, Dialog, Input, Select } from "@/components/admin/ui/primitives";
import { updateProductStock } from "@/lib/productsApi";
import type { Product } from "@/types/product";

export function StockUpdateDialog({
  open,
  onClose,
  product,
  onUpdated,
  onAuthError,
}: {
  open: boolean;
  onClose: () => void;
  product: Product | null;
  onUpdated: (updated: Product) => void;
  onAuthError?: () => void;
}) {
  const [variantId, setVariantId] = useState("");
  const [stock, setStock] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const variants = product?.variants || [];
  const hasVariants = variants.length > 0;

  useEffect(() => {
    if (!open || !product) return;
    setError(null);
    if (variants.length > 0) {
      const first = variants[0];
      setVariantId(first.id || "");
      setStock(String(first.stock ?? 0));
    } else {
      setVariantId("");
      setStock(String(product.stock ?? 0));
    }
  }, [open, product]);

  const handleVariantChange = (id: string) => {
    setVariantId(id);
    const match = variants.find((v) => v.id === id);
    if (match) {
      setStock(String(match.stock ?? 0));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setError(null);
    setSubmitting(true);
    try {
      const updated = await updateProductStock(product.id, {
        ...(hasVariants && variantId ? { variantId } : {}),
        stock: Math.max(0, Number(stock) || 0),
      });
      onUpdated(updated);
      onClose();
    } catch (err: unknown) {
      const statusCode =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status: number }).status)
          : 0;
      if (statusCode === 401 || statusCode === 403) {
        onAuthError?.();
      }
      setError(err instanceof Error ? err.message : "Failed to update stock.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Update Stock"
      description={product ? `${product.name} (${product.sku})` : ""}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {hasVariants ? (
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Select Variant
            </label>
            <Select
              value={variantId}
              onChange={(e) => handleVariantChange(e.target.value)}
            >
              {variants.map((v) => (
                <option key={v.id || v.sku} value={v.id || ""}>
                  {v.size} / {v.color} ({v.sku}) — Current: {v.stock}
                </option>
              ))}
            </Select>
          </div>
        ) : (
          <p className="text-xs text-[#6B7280]">
            Current total product stock:{" "}
            <span className="font-semibold text-[#111111]">
              {product?.stock ?? 0}
            </span>
          </p>
        )}

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            New Stock Quantity <span className="text-[#ED1F24]">*</span>
          </label>
          <Input
            type="number"
            min={0}
            required
            value={stock}
            onChange={(e) => setStock(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            <Boxes className="w-3.5 h-3.5" />
            {submitting ? "Updating..." : "Update Stock"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
