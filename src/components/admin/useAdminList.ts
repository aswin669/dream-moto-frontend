"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorText } from "@/components/admin/affiliate/shared";

/**
 * Loads a list and reloads it when `load` changes (memoise it). Only the newest
 * load may fill the list: the storefront can change while one is running.
 */
export function useAdminList<T>(load: () => Promise<T[]>, failure: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const list = await load();
      if (mine === seq.current) setRows(list);
    } catch (err) {
      if (mine !== seq.current) return;
      setRows([]);
      setError(errorText(err, failure));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [load, failure]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { rows, setRows, loading, error, reload };
}
