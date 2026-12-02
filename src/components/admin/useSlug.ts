"use client";

import { useEffect, useRef, useState } from "react";
import { checkSlugAction } from "@/lib/actions/catalog";
import { slugify } from "@/lib/slug";

export type SlugStatus = "idle" | "checking" | "available" | "taken" | "invalid";

/**
 * Slug field behaviour shared by the category and product forms:
 *  - new item: follows the name until the user edits the slug by hand
 *  - existing item: never changes by itself (changing URLs is deliberate)
 *  - live uniqueness check against the server (debounced)
 */
export function useSlug(opts: { kind: "category" | "product"; id: string | null; name: string; initialSlug: string }) {
  const { kind, id, name, initialSlug } = opts;
  const [slug, setSlugState] = useState(initialSlug);
  const [manual, setManual] = useState(Boolean(id) || Boolean(initialSlug));
  const [status, setStatus] = useState<SlugStatus>("idle");
  const latest = useRef(0);

  const effective = manual ? slug : slugify(name);

  useEffect(() => {
    const value = effective.trim();
    if (!value) return;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
      const t = setTimeout(() => setStatus("invalid"), 0);
      return () => clearTimeout(t);
    }
    const ticket = ++latest.current;
    const t = setTimeout(async () => {
      setStatus("checking");
      const res = await checkSlugAction(kind, value, id).catch(() => null);
      if (ticket !== latest.current) return;
      setStatus(res === null ? "idle" : res.available ? "available" : "taken");
    }, 400);
    return () => clearTimeout(t);
  }, [effective, kind, id]);

  return {
    slug: effective,
    status: effective.trim() ? status : "idle",
    setSlug(value: string) {
      setManual(true);
      setSlugState(value.toLowerCase().replace(/\s+/g, "-"));
    },
    /** Go back to following the name. */
    resetFromName() {
      setManual(false);
    },
    isManual: manual,
  };
}
