"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { History, RotateCcw } from "lucide-react";
import { useAdminToast } from "@/components/ui/admin-toast";
import {
  listPageContentRevisions,
  restorePageContentRevision,
} from "@/services/pageContent.service";

interface Props {
  pageType: "core" | "location" | "category";
  pageKey: string;
  /** Extra query keys to refresh after a restore (e.g. ["location", slug]). */
  extraInvalidations?: unknown[][];
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * WordPress-style revision history for a page. A snapshot is stored
 * automatically before every save that changes something (last 10 kept);
 * Restore rolls the page back and is itself undoable, because the state it
 * replaces is snapshotted first.
 */
export default function RevisionsPanel({ pageType, pageKey, extraInvalidations = [] }: Props) {
  const queryClient = useQueryClient();
  const { notify } = useAdminToast();

  const { data: revisions = [], isLoading } = useQuery({
    queryKey: ["pageContentRevisions", pageType, pageKey],
    queryFn: () => listPageContentRevisions(pageType, pageKey),
    enabled: !!pageKey,
  });

  const restore = useMutation({
    mutationFn: (revisionId: string) =>
      restorePageContentRevision(pageType, pageKey, revisionId),
    onSuccess: () => {
      // The editors reload the record and re-baseline their "unsaved changes"
      // chip from the refetched data.
      queryClient.invalidateQueries({ queryKey: ["pageContent"] });
      queryClient.invalidateQueries({
        queryKey: ["pageContentRevisions", pageType, pageKey],
      });
      for (const key of extraInvalidations) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      notify({
        title: "Revision restored",
        message:
          "The page is back to that version. Save nothing else needed — it is already live.",
        variant: "success",
      });
    },
    onError: (error: any) => {
      notify({
        title: "Error",
        message: error?.response?.data?.message || "Failed to restore the revision",
        variant: "error",
      });
    },
  });

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-slate-500" />
        <h2 className="text-base font-semibold text-brand-black-950">
          Revisions
        </h2>
        <span className="text-xs text-slate-400">
          last {revisions.length || 0} of 10 kept
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        A snapshot is saved automatically before every change, so a bad edit can
        be rolled back. Restoring is itself recorded — you can restore your way
        back.
      </p>

      <div className="mt-3">
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading history…</p>
        ) : revisions.length === 0 ? (
          <p className="text-sm text-slate-500">
            No revisions yet — one appears here after your first change to this
            page.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {revisions.map((rev) => (
              <li
                key={rev._id}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="text-sm text-slate-700">
                  <span className="font-medium">{formatWhen(rev.createdAt)}</span>
                  <span className="text-slate-400"> · </span>
                  <span className="text-slate-500">
                    {rev.sectionCount} block{rev.sectionCount === 1 ? "" : "s"}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={restore.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Restore this version? The current page content will be replaced (and kept in history, so you can switch back).",
                      )
                    ) {
                      restore.mutate(rev._id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  {restore.isPending && restore.variables === rev._id
                    ? "Restoring…"
                    : "Restore"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
