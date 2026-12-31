"use client";

import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getPageContentByKey,
  renamePageContent,
  upsertPageContent,
  PageSection,
} from "@/services/pageContent.service";
import BlockEditor from "@/components/admin/pages/BlockEditor";
import RevisionsPanel from "@/components/admin/pages/RevisionsPanel";
import { useAdminToast } from "@/components/ui/admin-toast";
import { normalizeCanonicalSlug } from "@/lib/canonical";
import { isBuiltInCorePageKey } from "@/lib/core-pages";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import api from "@/api/api";

const PAGE_TITLES: Record<string, string> = {
  home: "Home Page",
  contact: "Contact Page",
  faqs: "FAQs Page",
  "privacy-policy": "Privacy Policy",
  terms: "Terms & Conditions",
  "booking-catalog": "Booking Catalog",
};

export default function EditCorePage() {
  const { pageKey } = useParams<{ pageKey: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useAdminToast();

  const {
    data: pageContent,
    isFetched: coreFetched,
  } = useQuery({
    queryKey: ["pageContent", "core", pageKey],
    queryFn: () => getPageContentByKey("core", pageKey),
    enabled: !!pageKey,
  });

  // An area page's live copy comes from this record while it is active; when it
  // is hidden (or absent) the /locations/<slug> page falls back to whatever the
  // Locations editor holds. The banner below must say which of the two is live.
  const coreServesLive =
    coreFetched && !!pageContent && pageContent.isActive !== false;

  // Pages that were converted to a location page keep this older record, but
  // the public page (and everything worth editing) now lives in Locations.
  const { data: locationTwin } = useQuery({
    queryKey: ["location", "by-slug", pageKey],
    queryFn: async () => {
      const { data } = await api.get(`/locations/slug/${pageKey}`);
      return data?.data?.location ?? data?.data ?? null;
    },
    enabled: !!pageKey,
    retry: false,
  });

  const [metaTitle, setMetaTitle] = useState("");
  const [pageTitleValue, setPageTitleValue] = useState("");
  const [urlKey, setUrlKey] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [metaDescription, setMetaDescription] = useState("");
  const [metaKeywords, setMetaKeywords] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [customJsonLd, setCustomJsonLd] = useState("");
  const [sections, setSections] = useState<PageSection[]>([]);

  const urlIsFixed = isBuiltInCorePageKey(pageKey);

  // Baseline for the "Unsaved changes" chip: what the server last returned.
  const fieldsRef = useRef<string | null>(null);
  const sectionsRef = useRef<string | null>(null);

  useEffect(() => {
    if (pageContent) {
      setMetaTitle(pageContent.metaTitle || "");
      setPageTitleValue(pageContent.title || "");
      setUrlKey(pageContent.pageKey || pageKey);
      setIsActive(pageContent.isActive !== false);
      setMetaDescription(pageContent.metaDescription || "");
      setMetaKeywords(pageContent.metaKeywords || "");
      setCanonicalUrl(pageContent.canonicalUrl || "");
      setCustomJsonLd(pageContent.customJsonLd || "");
      setSections(pageContent.sections || []);
      fieldsRef.current = JSON.stringify({
        metaTitle: pageContent.metaTitle || "",
        pageTitleValue: pageContent.title || "",
        urlKey: pageContent.pageKey || pageKey,
        isActive: pageContent.isActive !== false,
        metaDescription: pageContent.metaDescription || "",
        metaKeywords: pageContent.metaKeywords || "",
        canonicalUrl: pageContent.canonicalUrl || "",
        customJsonLd: pageContent.customJsonLd || "",
      });
      sectionsRef.current = JSON.stringify(pageContent.sections || []);
    }
  }, [pageContent, pageKey]);

  const currentFields = JSON.stringify({
    metaTitle,
    pageTitleValue,
    urlKey,
    isActive,
    metaDescription,
    metaKeywords,
    canonicalUrl,
    customJsonLd,
  });
  const currentSections = JSON.stringify(sections);
  const dirty =
    fieldsRef.current !== null &&
    (currentFields !== fieldsRef.current ||
      currentSections !== sectionsRef.current);

  // Leave-page guard while there are unsaved edits, like any CMS.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const mutation = useMutation({
    mutationFn: async () => {
      const targetKey = normalizeCanonicalSlug(urlKey) || pageKey;
      if (targetKey !== pageKey) {
        await renamePageContent("core", pageKey, targetKey);
      }
      const saved = await upsertPageContent("core", targetKey, {
        title: pageTitleValue,
        metaTitle,
        metaDescription,
        metaKeywords,
        canonicalUrl,
        customJsonLd,
        sections,
        isActive,
      });
      return { saved, targetKey };
    },
    onSuccess: ({ targetKey }) => {
      queryClient.invalidateQueries({ queryKey: ["pageContent"] });
      queryClient.invalidateQueries({ queryKey: ["redirects"] });
      // The Revisions panel reads its own key, so refresh it too — otherwise
      // the new snapshot only appears on a page reload.
      queryClient.invalidateQueries({ queryKey: ["pageContentRevisions"] });
      // The saved state is the new baseline, so the chip returns to
      // "All changes saved".
      fieldsRef.current = currentFields;
      sectionsRef.current = currentSections;
      notify({
        title: "Updated",
        message:
          targetKey !== pageKey
            ? `Page moved to /${targetKey}. A redirect was added from /${pageKey}.`
            : "Saved — the live page picks this up within about a minute.",
        variant: "success",
      });
      if (targetKey !== pageKey) {
        router.replace(`/admin/pages/core/${targetKey}`);
      }
    },
    onError: (err: any) => {
      notify({
        title: "Error",
        message:
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Failed to save page",
        variant: "error",
      });
    },
  });

  const pageTitle =
    pageContent?.title?.trim() || PAGE_TITLES[pageKey] || pageKey;

  return (
    <div className="p-6 max-w-4xl">
      <Link
        href="/admin/pages/core"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-4"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Core Pages
      </Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-brand-black-950">
            Edit: {pageTitle}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 font-medium ${
                isActive
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              Page: {isActive ? "Live" : "Hidden"}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 font-medium ${
                dirty
                  ? "bg-amber-50 text-amber-700"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {dirty ? "Unsaved changes" : "All changes saved"}
            </span>
          </div>
        </div>
        <a
          href={
            locationTwin
              ? `/locations/${locationTwin.slug}`
              : (normalizeCanonicalSlug(urlKey) || pageKey) === "home"
                ? "/"
                : `/${normalizeCanonicalSlug(urlKey) || pageKey}`
          }
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Preview <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {locationTwin && coreFetched ? (
        coreServesLive ? (
          <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-sm font-semibold text-emerald-900">
              This record is what the live page shows
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800">
              The public address is{" "}
              <span className="font-mono">/locations/{locationTwin.slug}</span>,
              served from <strong>this</strong> Core Pages record — the heading,
              the Page Sections and the SEO fields below all appear on the live
              page. The Locations editor only controls the postcode menu, the
              URL slug and the Active toggle for this area.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/admin/pages/locations/${locationTwin.slug}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-50"
              >
                Location settings (postcodes, slug, map){" "}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href={`/locations/${locationTwin.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-50"
              >
                View live page <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-semibold text-amber-900">
              {pageContent
                ? "This Core Pages record is switched off"
                : "This area has no Core Pages record"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800">
              The live page at{" "}
              <span className="font-mono">/locations/{locationTwin.slug}</span>{" "}
              {pageContent
                ? "falls back to the Locations editor's copy"
                : "is built from the Locations editor"}
              , so the wording edited there is what visitors see — not the
              sections on this screen.
            </p>
            <Link
              href={`/admin/pages/locations/${locationTwin.slug}`}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
            >
              Edit the live copy in Locations <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )
      ) : null}

      <div className="space-y-6">
        {/* Page heading */}
        <div className="rounded-lg border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-black-950 uppercase tracking-wide">
            Page
          </h2>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Page Heading
            </label>
            <input
              type="text"
              value={pageTitleValue}
              onChange={(e) => setPageTitleValue(e.target.value)}
              placeholder={PAGE_TITLES[pageKey] || pageKey}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              maxLength={200}
            />
            <p className="mt-1 text-xs text-slate-500">
              Shown as the H1 on pages the site renders from this content.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              URL
            </label>
            {urlIsFixed ? (
              <>
                <input
                  type="text"
                  value={`/${pageKey}`}
                  readOnly
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                />
                <p className="mt-1 text-xs text-slate-500">
                  This page has a built-in address, so it cannot be changed here.
                </p>
              </>
            ) : (
              <>
                <div className="flex items-stretch">
                  <span className="inline-flex items-center rounded-l-md border border-r-0 border-slate-200 bg-slate-50 px-3 text-sm text-slate-500">
                    /
                  </span>
                  <input
                    type="text"
                    value={urlKey}
                    onChange={(e) => setUrlKey(e.target.value)}
                    onBlur={() => setUrlKey(normalizeCanonicalSlug(urlKey))}
                    placeholder="page-address"
                    className="w-full rounded-r-md border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Moving the page adds a redirect from /{pageKey} to the new
                  address, so existing links keep working.
                </p>
              </>
            )}
          </div>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span>
              <span className="block text-sm font-medium text-slate-700">
                Visible on the site
              </span>
              <span className="block text-xs text-slate-500">
                Controls whether these saved sections are used. Unticked, the
                page falls back to the copy built into the site.
              </span>
            </span>
          </label>
        </div>

        {/* SEO Fields */}
        <div className="rounded-lg border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-black-950 uppercase tracking-wide">
            SEO Settings
          </h2>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Meta Title
            </label>
            <input
              type="text"
              value={metaTitle}
              onChange={(e) => setMetaTitle(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              maxLength={120}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Meta Description
            </label>
            <textarea
              value={metaDescription}
              onChange={(e) => setMetaDescription(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              rows={3}
              maxLength={320}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Meta Keywords
            </label>
            <input
              type="text"
              value={metaKeywords}
              onChange={(e) => setMetaKeywords(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Canonical URL
            </label>
            <input
              type="text"
              value={canonicalUrl}
              onChange={(e) => setCanonicalUrl(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Custom Schema (JSON-LD)
            </label>
            <textarea
              value={customJsonLd}
              onChange={(e) => setCustomJsonLd(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm font-mono"
              rows={4}
            />
          </div>
        </div>

        {/* Sections */}
        <div className="rounded-lg border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-black-950 uppercase tracking-wide">
            Page Sections
          </h2>
          <p className="text-xs text-slate-500">
            Add, edit, reorder or hide the sections shown on this page. Use the
            eye icon to hide a block without deleting it.
          </p>

          <BlockEditor sections={sections} onChange={setSections} />
        </div>

        <button
          type="button"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
          className="rounded-md bg-brand-black-950 px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-black-900 disabled:opacity-50"
        >
          {mutation.isPending ? "Saving..." : "Update"}
        </button>
        <p className="text-xs text-slate-500">
          Saves the heading, SEO fields and page sections together.
        </p>
      </div>

      <RevisionsPanel pageType="core" pageKey={pageKey} />
    </div>
  );
}
