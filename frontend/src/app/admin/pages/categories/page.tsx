"use client";

import Link from "next/link";
import { CATEGORY_PAGES } from "@/lib/category-pages";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deletePageContent,
  getAllPageContent,
  PageContent,
} from "@/services/pageContent.service";
import { ArrowRight, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDeleteModal } from "@/components/ui/confirm-delete-modal";
import { useAdminToast } from "@/components/ui/admin-toast";

export default function CategoryPagesAdmin() {
  const queryClient = useQueryClient();
  const { notify } = useAdminToast();

  const { data: pageContents = [] } = useQuery<PageContent[]>({
    queryKey: ["pageContent", "category"],
    queryFn: () => getAllPageContent("category"),
  });

  const contentMap = new Map(pageContents.map((p) => [p.pageKey, p]));

  // Page deletion
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    key: string;
    title: string;
    id: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openDelete = (page: { key: string; title: string; id: string }) => {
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
      queryClient.invalidateQueries({ queryKey: ["pageContent", "category"] });
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Unable to delete page";
      notify({ title: "Delete failed", message, variant: "error" });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold text-brand-black-950 mb-6">
        Category Pages
      </h1>
      <div className="space-y-3">
        {CATEGORY_PAGES.map((cat) => {
          const existing = contentMap.get(cat.slug);
          return (
            <div
              key={cat.slug}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
            >
              <Link
                href={`/admin/pages/categories/${cat.slug}`}
                className="min-w-0 flex-1"
              >
                <h3 className="text-sm font-medium text-brand-black-950">
                  {cat.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  /{cat.slug} &middot;{" "}
                  {existing ? (
                    <span className="text-green-600">Content configured</span>
                  ) : (
                    <span className="text-amber-600">Using defaults</span>
                  )}
                </p>
              </Link>
              <Link
                href={`/admin/pages/categories/${cat.slug}`}
                className="shrink-0"
              >
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
              {existing ? (
                <button
                  type="button"
                  onClick={() =>
                    openDelete({
                      key: cat.slug,
                      title: cat.title,
                      id: existing._id,
                    })
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Delete this page"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              ) : null}
            </div>
          );
        })}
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
