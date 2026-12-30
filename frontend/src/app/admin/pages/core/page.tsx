"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deletePageContent,
  getAllPageContent,
  PageContent,
} from "@/services/pageContent.service";
import { ArrowRight, EyeOff, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { ConfirmDeleteModal } from "@/components/ui/confirm-delete-modal";
import { useAdminToast } from "@/components/ui/admin-toast";
import api from "@/api/api";

/** Pages that are built into the site and can always be edited. */
const BUILT_IN = [
  { key: "home", title: "Home Page", path: "/" },
  { key: "contact", title: "Contact Page", path: "/contact" },
  { key: "faqs", title: "FAQs Page", path: "/faqs" },
  { key: "privacy-policy", title: "Privacy Policy", path: "/privacy-policy" },
  { key: "terms", title: "Terms & Conditions", path: "/terms" },
  { key: "booking-catalog", title: "Booking Catalog", path: "/booking-catalog" },
];

export default function CorePagesAdmin() {
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const { notify } = useAdminToast();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    key: string;
    title: string;
    id: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openDelete = (page: {
    key: string;
    title: string;
    id: string;
  }) => {
    setPendingDelete(page);
    setDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await deletePageContent(pendingDelete.id);
      notify({
        title: "Page deleted",
        message: `"${pendingDelete.title}" was removed.`,
      });
      setDeleteOpen(false);
      setPendingDelete(null);
      queryClient.invalidateQueries({ queryKey: ["pageContent", "core"] });
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Unable to delete page";
      notify({ title: "Delete failed", message, variant: "error" });
    } finally {
      setIsDeleting(false);
    }
  };

  const { data: pageContents = [] } = useQuery<PageContent[]>({
    queryKey: ["pageContent", "core"],
    queryFn: () => getAllPageContent("core"),
  });

  // Area pages are served at /locations/<slug> (the root /<slug> is a 301), so
  // the list must print the address that actually works — and flag which record
  // is the one the live page renders.
  const { data: areaSlugs } = useQuery<Set<string>>({
    queryKey: ["locations", "slugs"],
    queryFn: async () => {
      const { data } = await api.get("/locations?limit=300&includeInactive=true");
      const list = Array.isArray(data?.data) ? data.data : [];
      return new Set(
        list
          .map((entry: { slug?: string }) => String(entry?.slug || "").trim())
          .filter(Boolean),
      );
    },
  });

  const rows = useMemo(() => {
    const contentMap = new Map(pageContents.map((p) => [p.pageKey, p]));
    const builtInKeys = new Set(BUILT_IN.map((p) => p.key));

    const builtIn = BUILT_IN.map((page) => ({
      key: page.key,
      title: contentMap.get(page.key)?.title?.trim() || page.title,
      path: page.path,
      record: contentMap.get(page.key),
      isBuiltIn: true,
      isArea: false,
    }));

    // Everything imported or created on the fly (the area landing pages, About
    // Us, the policy pages, ...).
    const extra = pageContents
      .filter((p) => !builtInKeys.has(p.pageKey))
      .sort((a, b) => a.pageKey.localeCompare(b.pageKey))
      .map((p) => {
        const isArea = !!areaSlugs?.has(p.pageKey);
        return {
          key: p.pageKey,
          title: p.title?.trim() || p.pageKey,
          path: isArea ? `/locations/${p.pageKey}` : `/${p.pageKey}`,
          record: p,
          isBuiltIn: false,
          isArea,
        };
      });

    return [...builtIn, ...extra];
  }, [pageContents, areaSlugs]);

  const query = search.trim().toLowerCase();
  const visible = query
    ? rows.filter(
        (r) =>
          r.title.toLowerCase().includes(query) ||
          r.key.toLowerCase().includes(query),
      )
    : rows;

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-brand-black-950">
          Core Pages
        </h1>
        <span className="text-xs text-slate-500">
          {rows.length} page{rows.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search pages…"
          className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-300"
        />
      </div>

      <div className="space-y-3">
        {visible.map((page) => (
          <>
            <Link
              key={page.key}
              href={`/admin/pages/core/${page.key}`}
              className="flex items-center justify-between rounded-lg border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
            >
              <div className="min-w-0">
                <h3 className="flex items-center gap-2 text-sm font-medium text-brand-black-950">
                  <span className="truncate">{page.title}</span>
                  {page.isArea &&
                  page.record &&
                  page.record.isActive !== false ? (
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                      title="This record is what the live /locations page renders — edits here appear on the site."
                    >
                      Live copy
                    </span>
                  ) : null}
                  {page.record && page.record.isActive === false ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      <EyeOff className="h-3 w-3" />
                      Hidden
                    </span>
                  ) : null}
                </h3>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {page.path} &middot;{" "}
                  {page.record ? (
                    <span className="text-green-600">
                      {page.record.sections?.length || 0} section
                      {(page.record.sections?.length || 0) === 1 ? "" : "s"}
                    </span>
                  ) : (
                    <span className="text-amber-600">Using defaults</span>
                  )}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
            </Link>
            {!page.isBuiltIn && page.record && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  openDelete({
                    key: page.key,
                    title: page.title,
                    id: page.record!._id,
                  });
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                title="Delete this page"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
          </>
        ))}
        {visible.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            No pages match “{search}”.
          </p>
        ) : null}
      </div>

      <ConfirmDeleteModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Page"
        itemLabel={pendingDelete?.title || "this page"}
        confirmLabel="Delete Page"
        isLoading={isDeleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
