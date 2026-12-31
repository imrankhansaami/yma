"use client";

import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAdminToast } from "@/components/ui/admin-toast";
import TextEditor from "@/components/admin/inventory/TextEditor";
import BlockEditor from "@/components/admin/pages/BlockEditor";
import RevisionsPanel from "@/components/admin/pages/RevisionsPanel";
import { GENERIC_BLOCK_TYPES } from "@/lib/blocks/types";
import { locationDisplayName } from "@/lib/locations";
import { bodyToHtml, heroToHtml } from "@/lib/blocks/locationContent";
import { LOCATION_SECTION_ORDER } from "@/lib/blocks/types";
import { defaultLocationFaq } from "@/lib/blocks/locationFaq";
import {
  LOCATION_FAQ_EYEBROW,
  LOCATION_FAQ_INTRO,
  LOCATION_FAQ_TITLE,
} from "@/lib/blocks/locationFaq";
import {
  getPageContentByKey,
  PageSection,
  upsertPageContent,
} from "@/services/pageContent.service";
import { withTransientRetry } from "@/api/retry";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import api from "@/api/api";

/** A location page renders its own hero and body, plus any generic blocks. */
const LOCATION_BLOCK_TYPES = [
  ...GENERIC_BLOCK_TYPES,
  "locationHero",
  "locationBody",
];

/** Toast text that includes the server's reason when it sent one. */
function failureMessage(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { message?: string } } })
    ?.response?.data?.message;
  return detail ? `${fallback}: ${detail}` : fallback;
}

export default function EditLocationPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useAdminToast();

  const { data: location, isLoading } = useQuery({
    queryKey: ["location", slug],
    queryFn: async () => {
      const { data } = await api.get(`/locations/slug/${slug}`);
      return data?.data?.location ?? data?.data ?? null;
    },
    enabled: !!slug,
  });

  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [heading, setHeading] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [mapQuery, setMapQuery] = useState("");
  const [mapZoom, setMapZoom] = useState(12);
  const [servicePostcodes, setServicePostcodes] = useState("");
  const [urlSlug, setUrlSlug] = useState("");

  // CMS page blocks for this location's long-form copy.
  const { data: pageContent } = useQuery({
    queryKey: ["pageContent", "location", slug],
    queryFn: () => getPageContentByKey("location", slug),
    enabled: !!slug,
  });

  // The area's Core Pages record decides which editor is actually live: an
  // active core record wins at /locations/<slug> and everything in this form
  // except postcodes, slug and Active is ignored. Say so before edits are lost.
  const {
    data: coreCms,
    isFetched: coreFetched,
  } = useQuery({
    queryKey: ["pageContent", "core", slug],
    queryFn: () => getPageContentByKey("core", slug),
    enabled: !!slug,
  });
  const coreServesLive = !!coreCms && coreCms.isActive !== false;

  const [sections, setSections] = useState<PageSection[]>([]);
  const [useSavedContent, setUseSavedContent] = useState(true);

  // One Update button saves the details and the sections together (they used
  // to be two separate buttons with two toasts, so half a change could land
  // while the admin believed the whole page had saved). "Unsaved changes" is
  // derived by comparing the form against what the server last returned.
  const fieldsRef = useRef<string | null>(null);
  const sectionsRef = useRef<string | null>(null);

  useEffect(() => {
    if (!location) return;

    const place = locationDisplayName(
      location?.name,
      slug,
      location?.slugAliases,
      location?.place,
    );

    // Pages saved before the WYSIWYG change still hold structured copy. Seed the
    // rich text fields from it, so the editor opens with the real copy and the
    // next save stores it in the new format. The old fields are kept intact.
    const savedSections = pageContent?.sections || [];
    const migrated = savedSections.map((section) => {
      const data = { ...((section.data as Record<string, any>) || {}) };

      if (section.type === "locationHero" && !String(data.html || "").trim()) {
        const html = heroToHtml(data);
        if (html.trim()) data.html = html;
      }

      if (section.type === "locationBody") {
        const converted = bodyToHtml(data);
        Object.entries(converted).forEach(([key, value]) => {
          if (!String(data[key] || "").trim() && String(value || "").trim()) {
            data[key] = value;
          }
        });
      }

      return { ...section, data };
    });

    // The page's built-in sections exist as blocks so they can be edited and
    // dragged. Added only for pages that predate them, so deleting one sticks.
    const hasStructure = migrated.some(
      (section) =>
        section.type === "locationShop" || section.type === "locationAreas",
    );
    let nextSections: PageSection[] = migrated;
    if (!hasStructure) {
      const structuralTypes = new Set<string>(
        LOCATION_SECTION_ORDER.map((entry) => entry.type),
      );
      const structural: PageSection[] = LOCATION_SECTION_ORDER.map(
        (entry, index) => {
          const saved = migrated.find((s) => s.type === entry.type);
          const data = { ...((saved?.data ?? {}) as Record<string, unknown>) };
          if (entry.type === "locationFaq") {
            if (!String(data.eyebrow || "").trim()) {
              data.eyebrow = LOCATION_FAQ_EYEBROW;
            }
            if (!String(data.title || "").trim()) {
              data.title = LOCATION_FAQ_TITLE;
            }
            if (!String(data.intro || "").trim()) {
              data.intro = LOCATION_FAQ_INTRO;
            }
            if (
              !(
                Array.isArray(data.items) && (data.items as unknown[]).length > 0
              )
            ) {
              data.items = defaultLocationFaq(place);
            }
          }
          return {
            sectionKey: saved?.sectionKey || entry.sectionKey,
            type: entry.type,
            title: saved?.title || "",
            content: saved?.content || "",
            order: index,
            visible: saved?.visible ?? true,
            data,
            styles: saved?.styles,
          };
        },
      );
      nextSections = [
        ...structural,
        ...migrated.filter((s) => !structuralTypes.has(String(s.type || ""))),
      ];
    }

    setSections(nextSections);
    setUseSavedContent(pageContent ? pageContent.isActive !== false : true);
    // Baseline for the "Unsaved changes" chip: what the server last returned.
    sectionsRef.current = JSON.stringify({
      sections: nextSections,
      useSavedContent: pageContent ? pageContent.isActive !== false : true,
    });
  }, [pageContent, location, slug]);

  useEffect(() => {
    if (location) {
      const nextMapZoom =
        typeof location.mapZoom === "number" && location.mapZoom > 0
          ? location.mapZoom
          : 12;
      const nextPostcodes = Array.isArray(location.servicePostcodes)
        ? location.servicePostcodes.join(", ")
        : "";

      setName(location.name || "");
      setPlace(location.place || "");
      setHeading(location.heading || "");
      setDescription(location.description || "");
      setContent(location.content || "");
      setMetaTitle(location.metaTitle || "");
      setMetaDescription(location.metaDescription || "");
      setIsActive(location.isActive ?? true);
      setMapQuery(location.mapQuery || "");
      setServicePostcodes(nextPostcodes);
      setUrlSlug(location.slug || "");
      setMapZoom(nextMapZoom);

      // Baseline for the "Unsaved changes" chip, in the same shape as
      // currentFields below so a clean form compares equal.
      fieldsRef.current = JSON.stringify({
        name: location.name || "",
        place: location.place || "",
        heading: location.heading || "",
        description: location.description || "",
        content: location.content || "",
        metaTitle: location.metaTitle || "",
        metaDescription: location.metaDescription || "",
        isActive: location.isActive ?? true,
        mapQuery: location.mapQuery || "",
        mapZoom: nextMapZoom,
        servicePostcodes: nextPostcodes,
        urlSlug: location.slug || "",
      });
    }
  }, [location]);

  const currentFields = JSON.stringify({
    name,
    place,
    heading,
    description,
    content,
    metaTitle,
    metaDescription,
    isActive,
    mapQuery,
    mapZoom,
    servicePostcodes,
    urlSlug,
  });
  const currentSections = JSON.stringify({ sections, useSavedContent });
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

  const saveAll = useMutation({
    mutationFn: async () => {
      const { data } = await withTransientRetry(() =>
        api.patch(`/locations/${location._id}`, {
          name,
          place,
          heading,
          description,
          content,
          metaTitle,
          metaDescription,
          isActive,
          mapQuery,
          mapZoom,
          servicePostcodes,
          ...(urlSlug.trim() ? { slug: urlSlug.trim() } : {}),
        }),
      );
      // The sections ride along in the same Update, so one click saves the page.
      await upsertPageContent("location", slug, {
        sections,
        isActive: useSavedContent,
      });
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["locations"] });
      queryClient.invalidateQueries({ queryKey: ["location", slug] });
      queryClient.invalidateQueries({ queryKey: ["pageContent"] });
      // The Revisions panel reads its own key, so refresh it too — otherwise
      // the new snapshot only appears on a page reload.
      queryClient.invalidateQueries({ queryKey: ["pageContentRevisions"] });
      // The saved state is the new baseline, so the chip returns to
      // "All changes saved".
      fieldsRef.current = currentFields;
      sectionsRef.current = currentSections;
      notify({
        title: "Updated",
        message: "Saved — the live page picks this up within about a minute.",
        variant: "success",
      });

      // The address is part of this editor's own URL, so follow the location to
      // its new admin path when the slug changes.
      const savedSlug = (data as any)?.data?.slug ?? (data as any)?.slug;
      if (savedSlug && savedSlug !== slug) {
        setUrlSlug(savedSlug);
        router.replace(`/admin/pages/locations/${savedSlug}`);
      }
    },
    onError: (error) => {
      notify({
        title: "Error",
        message: failureMessage(error, "Failed to save the page"),
        variant: "error",
      });
    },
  });

  if (isLoading) {
    return <div className="p-6 text-sm text-slate-500">Loading...</div>;
  }

  if (!location) {
    return <div className="p-6 text-sm text-slate-500">Location not found.</div>;
  }

  return (
    <div className="p-6 max-w-4xl">
      <Link
        href="/admin/pages/locations"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-4"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Locations
      </Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-brand-black-950">
            Edit:{" "}
            {locationDisplayName(
              location.name,
              slug,
              location.slugAliases,
              location.place,
            )}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 font-medium ${
                isActive
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              Page: {isActive ? "Live" : "Draft"}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 font-medium ${
                useSavedContent
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }`}
              title="Whether the Page Sections below are shown on the live page."
            >
              Sections: {useSavedContent ? "Published" : "Draft"}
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
        <div className="flex items-center gap-4">
          <a
            href={`/locations/${urlSlug.trim() || slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Preview <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded"
            />
            Active
          </label>
        </div>
      </div>

      {coreFetched ? (
        coreServesLive ? (
          <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-semibold text-amber-900">
              The live page is served from Core Pages, not from this editor
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800">
              <span className="font-mono">/locations/{slug}</span> renders the
              Core Pages record for this area, so the Page heading, Short
              description, Page Content, SEO settings, Map and Page Sections on
              this screen do <strong>not</strong> appear on the site. Still live
              here: <strong>Postcodes served</strong> (the header menu),{" "}
              <strong>URL slug</strong> and the <strong>Active</strong> toggle.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/admin/pages/core/${slug}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
              >
                Edit the live copy in Core Pages{" "}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href={`/locations/${slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-50"
              >
                View live page <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-sm font-semibold text-emerald-900">
              {coreCms
                ? "The Core Pages record for this area is switched off"
                : "This area has no Core Pages record"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800">
              Everything you edit on this screen is what visitors see at{" "}
              <span className="font-mono">/locations/{slug}</span>.
            </p>
          </div>
        )
      ) : null}

      <div className="space-y-6">
        <div className="rounded-lg border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-black-950 uppercase tracking-wide">
            Location Details
          </h2>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
            <p className="text-xs text-slate-500 mt-1">
              The postcode district products are tagged with (e.g. RM12). Leave
              it blank for an area page that has no district.
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Place name
            </label>
            <input
              type="text"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              placeholder="e.g. Excel Centre"
            />
            <p className="text-xs text-slate-500 mt-1">
              The place shown in the heading, the breadcrumb and the map. Blank
              falls back to a known name for the postcode district.
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Postcodes served
            </label>
            <input
              type="text"
              value={servicePostcodes}
              onChange={(e) => setServicePostcodes(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              placeholder="e.g. EN4, EN5"
            />
            <p className="text-xs text-slate-500 mt-1">
              The postcode districts this area page appears under in the header
              “All Locations” menu. Comma-separated; an area can be listed under
              several (Barnet → EN4, EN5).
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Page heading (H1)
            </label>
            <input
              type="text"
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              placeholder="Leave blank for “Bouncy Castles Hire in …”"
            />
            <p className="text-xs text-slate-500 mt-1">
              The big heading at the top of the page. Blank uses the automatic
              heading built from the place name.
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              URL slug
            </label>
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-sm text-slate-400">
                /locations/
              </span>
              <input
                type="text"
                value={urlSlug}
                onChange={(e) => setUrlSlug(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                placeholder="e.g. cm17"
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              The page address. Changing it keeps old links working — they
              redirect to the new URL.
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Short description
            </label>
            <TextEditor value={description} onChange={setDescription} clearable />
            <p className="mt-1 text-xs text-slate-500">
              The intro paragraph under the page heading. Leave it blank to use
              the built-in line.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-black-950 uppercase tracking-wide">
            Map
          </h2>
          <p className="text-xs text-slate-500">
            Sets the pin shown in this page&apos;s map. Enter a place, a full
            address, or coordinates like{" "}
            <span className="font-mono">51.7786,0.1307</span>. Leave it blank to
            use the page&apos;s place name automatically.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Map location
              </label>
              <input
                type="text"
                value={mapQuery}
                onChange={(e) => setMapQuery(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                placeholder="e.g. Old Harlow, or 51.7786,0.1307"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Zoom
              </label>
              <input
                type="number"
                min={1}
                max={21}
                value={mapZoom}
                onChange={(e) => setMapZoom(Number(e.target.value) || 12)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="overflow-hidden rounded-md border border-slate-200">
            <iframe
              title="Map preview"
              src={`https://www.google.com/maps?q=${encodeURIComponent(
                mapQuery.trim() || location.name || "",
              )}&z=${mapZoom}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-64 w-full border-0"
            />
          </div>
        </div>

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
        </div>

        <div className="rounded-lg border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-black-950 uppercase tracking-wide">
            Page Content
          </h2>
          <p className="text-xs text-slate-500">
            Long-form copy shown under the hero. Pages converted from the old
            site keep their original copy in Page Sections instead — edit it
            there so it stays in one place.
          </p>
          <TextEditor value={content} onChange={setContent} clearable />
        </div>

        <div className="rounded-lg border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-brand-black-950 uppercase tracking-wide">
            Page Sections
          </h2>
          <p className="text-xs text-slate-500">
            The blocks that make up this page, in the order they appear: the
            headline and intro beside the map, the long-form copy, the product
            grid, the call to action, the FAQ, the delivery areas and any map.
            Drag them to reorder. Unticking the box keeps these blocks off the
            live page (status: Draft) while you work on them.
          </p>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={useSavedContent}
              onChange={(e) => setUseSavedContent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span>
              <span className="block text-sm font-medium text-slate-700">
                Show these sections on the live page
              </span>
              <span className="block text-xs text-slate-500">
                Published = visitors see these blocks. Draft = they stay hidden
                until you publish them.
              </span>
            </span>
          </label>
          <BlockEditor
            sections={sections}
            onChange={setSections}
            allowedTypes={LOCATION_BLOCK_TYPES}
            pageHeading={
              heading.trim() ||
              `Bouncy Castles Hire in ${locationDisplayName(
                name,
                slug,
                location.slugAliases,
                location.place,
              )}`
            }
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => saveAll.mutate()}
            disabled={saveAll.isPending}
            className="rounded-md bg-brand-black-950 px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-black-900 disabled:opacity-50"
          >
            {saveAll.isPending ? "Saving..." : "Update"}
          </button>
          <span className="text-xs text-slate-500">
            One Update saves the details and the page sections together.
          </span>
        </div>

        <RevisionsPanel
          pageType="location"
          pageKey={slug}
          extraInvalidations={[["location", slug]]}
        />
      </div>
    </div>
  );
}
