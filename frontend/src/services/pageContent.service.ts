import api from "@/api/api";
import { withTransientRetry } from "@/api/retry";
import type { BlockStyles } from "@/lib/blocks/types";

export interface PageSection {
  sectionKey: string;
  /** Block type; legacy records omit it (treated as "richText"). */
  type?: string;
  title: string;
  content: string;
  order: number;
  /** Hidden blocks stay in the CMS but are not rendered. */
  visible?: boolean;
  /** Structured fields for typed blocks. */
  data?: Record<string, unknown>;
  /** Optional presentation overrides (typography, spacing). */
  styles?: BlockStyles;
}

export interface PageContent {
  _id: string;
  pageType: "category" | "location" | "core";
  pageKey: string;
  /** Heading shown at the top of a CMS-rendered page. */
  title?: string;
  sections: PageSection[];
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string;
  canonicalUrl?: string;
  customJsonLd?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function getAllPageContent(
  pageType?: string
): Promise<PageContent[]> {
  const url = pageType ? `/page-content/type/${pageType}` : "/page-content";
  const { data } = await api.get(url);
  // API shape: { data: { pageContents: [...] } }
  const payload = data?.data;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.pageContents)) return payload.pageContents;
  return [];
}

export async function getPageContentByKey(
  pageType: string,
  pageKey: string
): Promise<PageContent | null> {
  try {
    const { data } = await api.get(`/page-content/${pageType}/${pageKey}`);
    // API shape: { data: { pageContent: {...} } }
    return data?.data?.pageContent ?? data?.data ?? null;
  } catch {
    return null;
  }
}

export async function upsertPageContent(
  pageType: string,
  pageKey: string,
  payload: Partial<PageContent>
): Promise<PageContent> {
  // Retried on network errors/5xx: a save must not fail just because the
  // server was restarting (Hostinger lsnode idle-exit or a deploy).
  const { data } = await withTransientRetry(() =>
    api.put(`/page-content/key/${pageType}/${pageKey}`, {
      ...payload,
      pageType,
      pageKey,
    }),
  );
  // API shape: { data: { pageContent: {...} } }
  return data?.data?.pageContent ?? data?.data;
}

/**
 * Move a core page to a new address. The backend renames the record and writes
 * a 301 from the old path to the new one.
 */
export async function renamePageContent(
  pageType: string,
  pageKey: string,
  newPageKey: string
): Promise<PageContent> {
  const { data } = await api.put(
    `/page-content/key/${pageType}/${pageKey}/rename`,
    { newPageKey }
  );
  return data?.data?.pageContent ?? data?.data;
}

export async function deletePageContent(id: string): Promise<void> {
  await api.delete(`/page-content/${id}`);
}

export interface PageContentRevision {
  _id: string;
  createdAt: string;
  sectionCount: number;
}

/** Revision history for one page, newest first (metadata only). */
export async function listPageContentRevisions(
  pageType: string,
  pageKey: string
): Promise<PageContentRevision[]> {
  try {
    const { data } = await api.get(
      `/page-content/key/${pageType}/${pageKey}/revisions`
    );
    return data?.data?.revisions ?? [];
  } catch {
    return [];
  }
}

/** Roll a page back to a saved revision. Returns the restored record. */
export async function restorePageContentRevision(
  pageType: string,
  pageKey: string,
  revisionId: string
): Promise<PageContent> {
  const { data } = await withTransientRetry(() =>
    api.post(
      `/page-content/key/${pageType}/${pageKey}/revisions/${revisionId}/restore`
    )
  );
  return data?.data?.pageContent ?? data?.data;
}
