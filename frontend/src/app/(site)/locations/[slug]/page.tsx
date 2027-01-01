import ReserveNowBtn from "@/components/common/btn/ReserveNowBtn";
import CtaReadySection from "@/components/sections/CtaReadySection";
import DynamicOneStopPartyShop from "@/components/sections/DynamicOneStopPartyShop";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { ChevronRight, Home } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import LocationDetailClient from "./LocationDetailClient";
import WhatsappBtn from "@/components/common/btn/WhatsappBtn";
import { RichText } from "@/components/common/RichText";
import { CmsJsonLd } from "@/components/common/CmsJsonLd";
import { CmsSections } from "@/components/common/CmsSections";
import {
  LocationBodyBlock,
  LocationHeroBlock,
} from "@/components/blocks/LocationBlocks";
import { Fragment } from "react";
import { LOCATION_SECTION_ORDER } from "@/lib/blocks/types";
import { defaultLocationFaq } from "@/lib/blocks/locationFaq";
import { defaultBody, defaultHero } from "@/lib/blocks/locationDefaults";
import { FaqBlock } from "@/components/blocks/contentBlocks";
import { FAQPageJsonLd } from "@/components/seo/JsonLd";
import type {
  CtaContent,
  FaqItem,
  LocationBodyContent,
  LocationHeroContent,
  MapContent,
  PageBlock,
} from "@/lib/blocks/types";
import { buildSeoTitle, getSeoDefaults, mergeKeywords } from "@/lib/seo";
import { joinCanonicalPath, normalizeCanonicalSlug } from "@/lib/canonical";
import { locationDisplayName, substituteLocationCode } from "@/lib/locations";
import { fetchPageContent } from "@/lib/pageContent";
import { PageBlocks } from "@/components/blocks/PageBlocks";
import { MapBlock } from "@/components/blocks/MapBlock";
import { BlockStyleScope } from "@/components/blocks/BlockStyleScope";
import { Copy, isEmptyCopy } from "@/components/blocks/Copy";

type Params = { slug: string };
type ApiLocation = {
  name?: string;
  slug?: string;
  slugAliases?: string[];
  metaTitle?: string;
  metaDescription?: string;
  description?: string;
  content?: string;
  heading?: string;
  place?: string;
  mapQuery?: string;
  mapZoom?: number;
  isActive?: boolean;
};

/** A UK postcode district, e.g. CM18, RM10, E10, IG10. */
const POSTCODE_DISTRICT = /^[A-Z]{1,2}\d{1,2}[A-Z]?$/i;

/**
 * The value used to match this location in the catalogue and delivery-area
 * lookups. The page shows a place name ("Harlow"), but products are tagged and
 * filtered by the district code ("CM18"), so the code is kept for queries.
 */
function locationQueryValue(name: string | undefined, slug: string) {
  const saved = String(name || "").trim();
  if (saved && POSTCODE_DISTRICT.test(saved)) return saved.toUpperCase();
  return slug;
}

async function fetchLocationBySlug(slug: string): Promise<ApiLocation | null> {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_SERVER_URI;
    if (!baseUrl) return null;
    const res = await fetch(`${baseUrl}/api/v1/locations/slug/${slug}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const routeSlug = normalizeCanonicalSlug(decodeURIComponent(slug || ""));
  const resolvedLocation = await fetchLocationBySlug(routeSlug);
  if (!resolvedLocation) notFound();
  const canonicalSlug = normalizeCanonicalSlug(resolvedLocation?.slug || routeSlug);
  if (canonicalSlug && canonicalSlug !== routeSlug) {
    permanentRedirect(joinCanonicalPath(["locations", canonicalSlug]));
  }
  const locationName = locationDisplayName(
    resolvedLocation?.name,
    canonicalSlug,
    resolvedLocation?.slugAliases,
    resolvedLocation?.place,
  );

  const [coreCms, defaults] = await Promise.all([
    fetchPageContent("core", canonicalSlug),
    getSeoDefaults(),
  ]);

  // Area pages with a published core record serve that core content at this
  // URL (the root URL 301s here), so their metadata comes from the core page
  // and keeps today's wording — only the canonical moves under /locations.
  if (coreCms) {
    const heading = coreCms.title?.trim() || locationName;
    const coreTitle = buildSeoTitle(
      coreCms.metaTitle?.trim() || heading,
      defaults.siteName,
    );
    const coreDescription =
      coreCms.metaDescription?.trim() ||
      `${heading} from YMA Bouncy Castles — safe, PIPA-tested inflatables delivered and set up by our own team.`;
    const coreCanonical = joinCanonicalPath(["locations", canonicalSlug]);

    return {
      title: { absolute: coreTitle },
      description: coreDescription,
      keywords: (coreCms.metaKeywords || "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
      authors: [{ name: defaults.siteName }],
      creator: defaults.siteName,
      publisher: defaults.siteName,
      applicationName: defaults.siteName,
      category: "Locations",
      referrer: "origin-when-cross-origin",
      alternates: { canonical: coreCanonical },
      openGraph: {
        title: coreTitle,
        description: coreDescription,
        url: `${defaults.defaultCanonicalBaseUrl}${coreCanonical}`,
        type: "website",
        siteName: defaults.siteName,
        locale: "en_GB",
        images: [
          {
            url: "/og-image.jpg",
            width: 1200,
            height: 630,
            alt: heading,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: coreTitle,
        description: coreDescription,
        images: ["/og-image.jpg"],
      },
    };
  }

  const metaCode = locationQueryValue(resolvedLocation?.name, canonicalSlug);
  // Editor leftovers like "<p></p>" count as empty here too, so junk never
  // reaches <title> or the meta description.
  const savedMetaTitle = resolvedLocation?.metaTitle || "";
  const title = substituteLocationCode(
    isEmptyCopy(savedMetaTitle)
      ? `Bouncy Castles Hire in ${locationName}`
      : savedMetaTitle,
    [metaCode],
    locationName,
  );
  const seoTitle = buildSeoTitle(title, defaults.siteName);
  const savedMetaDescription = resolvedLocation?.metaDescription || "";
  const description = substituteLocationCode(
    isEmptyCopy(savedMetaDescription)
      ? `Premium bouncy castle hire in ${locationName}. Book inflatables, soft play, and party rentals with fast delivery.`
      : savedMetaDescription,
    [metaCode],
    locationName,
  );
  const canonical = joinCanonicalPath(["locations", canonicalSlug]);

  return {
    title: { absolute: seoTitle },
    description,
    keywords: mergeKeywords(defaults.defaultMetaKeywords, [
      "bouncy castle hire",
      "party rentals",
      locationName,
    ]),
    authors: [{ name: defaults.siteName }],
    creator: defaults.siteName,
    publisher: defaults.siteName,
    applicationName: defaults.siteName,
    category: "Locations",
    referrer: "origin-when-cross-origin",
    alternates: { canonical },
    openGraph: {
      title: seoTitle,
      description,
      url: `${defaults.defaultCanonicalBaseUrl}${canonical}`,
      type: "website",
      siteName: defaults.siteName,
      locale: "en_GB",
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          alt: `Bouncy Castles Hire in ${locationName}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description,
      images: ["/og-image.jpg"],
    },
  };
}

export const revalidate = 0;

// Prerender every locality, including the postcode pages (cm20, rm11 …). Those
// are the ones served on demand today, and an on-demand render streams the HTML
// shell before generateMetadata() resolves the fetch — pushing the title,
// description and canonical out of <head>.
export async function generateStaticParams(): Promise<Params[]> {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_SERVER_URI;
    if (!baseUrl) return [];

    const res = await fetch(`${baseUrl}/api/v1/locations?limit=500`, {
      cache: "no-store",
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      data?: Array<{ slug?: string }>;
    };
    const list = Array.isArray(data?.data) ? data.data : [];

    return list
      .map((location) => ({ slug: String(location?.slug || "").trim() }))
      .filter((entry) => entry.slug.length > 0);
  } catch {
    return [];
  }
}

export default async function LocationDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const routeSlug = normalizeCanonicalSlug(decodeURIComponent(slug || ""));
  const resolvedLocation = await fetchLocationBySlug(routeSlug);

  // Unknown slug must be a real 404, not a 200 with a made-up heading.
  if (!resolvedLocation) {
    notFound();
  }

  const canonicalSlug = normalizeCanonicalSlug(resolvedLocation?.slug || routeSlug);
  if (canonicalSlug && canonicalSlug !== routeSlug) {
    permanentRedirect(joinCanonicalPath(["locations", canonicalSlug]));
  }

  // A location toggled off in the admin must not be publicly reachable.
  if (resolvedLocation.isActive === false) {
    notFound();
  }

  const locationName = locationDisplayName(
    resolvedLocation?.name,
    canonicalSlug,
    resolvedLocation?.slugAliases,
    resolvedLocation?.place,
  );

  // Area pages with a published core record serve that core record's content
  // at this URL — the root URL 301s here, so visitors keep seeing exactly the
  // wording they see today (Admin → Pages → Core Pages remains the source).
  // Only locations without an active core record (e.g. a converted area whose
  // core page is off) fall through to the location-page rendering below.
  const coreCms = await fetchPageContent("core", canonicalSlug);
  if (coreCms) {
    const heading = coreCms.title?.trim() || locationName;
    const showCatalogue = canonicalSlug.startsWith("bouncy-castles-hire");

    return (
      <main className="cms-page bg-white text-brand-ink-900 font-inter mt-16 md:mt-28">
        <CmsJsonLd
          jsonLd={coreCms.customJsonLd}
          id={`custom-jsonld-${canonicalSlug}`}
        />

        <div className="mx-auto w-full max-w-[1100px] px-4 sm:px-6 py-10 sm:py-14">
          <div className="flex items-center gap-2 text-[13px] text-brand-gray-600">
            <Link href="/" className="hover:text-brand-ink-900">
              <Home className="h-4 w-4" />
            </Link>
            <ChevronRight className="h-4 w-4 text-brand-gray-300" />
            <span className="text-[14px]">{heading}</span>
          </div>

          <h1 className="mt-5 font-inter font-semibold text-[26px] sm:text-[32px] md:text-[36px] leading-tight text-brand-ink-900">
            {heading}
          </h1>

          <CmsSections
            sections={coreCms.sections}
            className="w-full pt-8 pb-2 font-inter"
          />
        </div>

        {showCatalogue ? <DynamicOneStopPartyShop /> : null}

        <CtaReadySection />
      </main>
    );
  }

  const locationQuery = locationQueryValue(resolvedLocation?.name, canonicalSlug);

  // The H1: an override typed in the admin wins, otherwise the automatic one.
  const savedHeading = String(resolvedLocation?.heading || "").trim();
  const pageHeading =
    substituteLocationCode(
      isEmptyCopy(savedHeading) ? "" : savedHeading,
      [locationQuery],
      locationName,
    ) || `Bouncy Castles Hire in ${locationName}`;

  // The map defaults to the page's place name; admins can override it with an
  // address, a place, or "lat,lng" (Admin → Pages → Locations → Map).
  const mapQuery =
    String(resolvedLocation?.mapQuery || "").trim() || locationName;
  const mapZoom =
    typeof resolvedLocation?.mapZoom === "number" && resolvedLocation.mapZoom > 0
      ? resolvedLocation.mapZoom
      : 12;
  const defaults = await getSeoDefaults();

  // CMS-managed copy (edited in Admin → Pages → Locations). Editor
  // leftovers like "<p></p><p><br></p>" count as empty, so the default
  // line still applies — otherwise the page renders a blank block (a gap
  // under the H1) instead of the description every other location shows.
  const savedDescription = resolvedLocation?.description?.trim() || "";
  const locationDescription = substituteLocationCode(
    isEmptyCopy(savedDescription)
      ? `Premium bouncy castle hire in ${locationName}, delivered on time and loved by kids and adults alike.`
      : savedDescription,
    [locationQuery],
    locationName,
  );
  const savedContent = resolvedLocation?.content?.trim() || "";
  const locationContentHtml = substituteLocationCode(
    isEmptyCopy(savedContent) ? "" : savedContent,
    [locationQuery],
    locationName,
  );

  // CMS-managed page blocks (Admin → Pages → Locations), with the current
  // copy as the fallback so every location page renders unchanged.
  const locationCms = await fetchPageContent("location", canonicalSlug);
  const locationBlocks = (locationCms?.sections || []) as PageBlock[];
  const heroBlockEntry = locationBlocks.find((b) => b.type === "locationHero");
  const bodyBlockEntry = locationBlocks.find((b) => b.type === "locationBody");
  const heroBlock = heroBlockEntry?.data as LocationHeroContent | undefined;
  const bodyBlock = bodyBlockEntry?.data as LocationBodyContent | undefined;
  // The page renders its sections from the saved blocks, in their saved order,
  // so every section can be dragged anywhere in the editor. Pages saved before
  // these were blocks fall back to the default order, keeping their content.
  const savedSections = locationBlocks.filter((b) => b && b.type) as PageBlock[];
  const structuralTypes = new Set<string>(
    LOCATION_SECTION_ORDER.map((entry) => entry.type),
  );
  const isMigrated = savedSections.some(
    (b) => b.type === "locationShop" || b.type === "locationAreas",
  );
  const locationSections: PageBlock[] = isMigrated
    ? savedSections.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [
        ...LOCATION_SECTION_ORDER.map((entry, index) => {
          const saved = savedSections.find((b) => b.type === entry.type);
          return {
            sectionKey: entry.sectionKey,
            type: entry.type,
            order: index,
            visible: saved?.visible ?? true,
            data: (saved?.data ?? {}) as Record<string, unknown>,
            styles: saved?.styles,
          } as PageBlock;
        }),
        ...savedSections.filter((b) => !structuralTypes.has(b.type as string)),
      ];
  const hero: LocationHeroContent = substituteLocationCode(
    {
      ...defaultHero(locationName),
      ...(heroBlock || {}),
    },
    [locationQuery],
    locationName,
  );
  const body: LocationBodyContent = substituteLocationCode(
    {
      ...defaultBody(locationName),
      ...(bodyBlock || {}),
    },
    [locationQuery],
    locationName,
  );
  return (
    <main className="cms-page bg-white mt-16 md:mt-24 font-inter">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: defaults.defaultCanonicalBaseUrl },
          { name: "Locations", url: `${defaults.defaultCanonicalBaseUrl}/locations` },
          {
            name: locationName,
            url: `${defaults.defaultCanonicalBaseUrl}/locations/${canonicalSlug}`,
          },
        ]}
      />
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 py-12 sm:py-14 md:py-16">
        <div className="flex items-center gap-2 text-sm text-brand-gray-650">
          <Home className="h-4 w-4" />
          <span className="text-brand-gray-400">/</span>
          <span className="text-brand-gray-700">
            Bouncy Castles Hire in {locationName}
          </span>
        </div>

        <div className="border-b border-brand-gray-175 py-6 sm:py-7">
          <h1 className="font-inter font-semibold text-[22px] sm:text-[28px] md:text-[30px] leading-tight text-brand-ink-900">
            {pageHeading}
          </h1>
          <Copy
            value={locationDescription}
            className="mt-2 text-brand-gray-450 text-[15px] sm:text-[16px] leading-relaxed"
          />
        </div>
        {locationSections.map((section, index) => {
          const key = section.sectionKey || `${section.type || "block"}-${index}`;
          const type = section.type || "richText";

          if (type === "locationHero") {
            return (
              <Fragment key={key}>
                {/*
                  Hero: DOM order is Text → Map → Buttons so mobile stacks
                  that way. On desktop (md+) explicit grid positions put the
                  text top-left, the buttons under it (row gap zeroed, the
                  original 32px gap restored by .location-hero-actions in
                  globals.css) and the map spanning both rows on the right —
                  the original two-column layout.
                */}
                <div className="grid grid-cols-1 gap-10 md:gap-16 md:gap-y-0 md:grid-cols-2 items-stretch pt-4 sm:pt-6 pb-12 sm:pb-14 md:pb-16">
                  <div className="space-y-4 text-brand-ink-900 md:col-start-1 md:row-start-1">
                    <BlockStyleScope block={section}>
                      <LocationHeroBlock content={hero} />
                    </BlockStyleScope>
                  </div>

                  <div className="relative h-full min-h-[240px] sm:min-h-[280px] overflow-hidden rounded-xl border border-brand-gray-175 bg-brand-gray-50 shadow-sm md:col-start-2 md:row-start-1 md:row-span-2">
                    <iframe
                      title={`${locationName} map`}
                      src={`https://www.google.com/maps?q=${encodeURIComponent(
                        mapQuery,
                      )}&z=${mapZoom}&output=embed`}
                      loading="eager"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="absolute inset-0 h-full w-full border-0"
                      allowFullScreen
                    />
                  </div>

                  <div className="location-hero-actions flex flex-row items-center gap-3 sm:gap-4 font-londrina! w-full md:col-start-1 md:row-start-2">
                    <WhatsappBtn />
                    <ReserveNowBtn
                      href={`/booking-catalog?locationName=${encodeURIComponent(
                        locationQuery,
                      )}`}
                      className="h-10 sm:h-11 md:h-12 px-4 sm:px-7"
                    />
                  </div>
                </div>

                {locationContentHtml ? (
                  <RichText
                    html={locationContentHtml}
                    className="pb-4 prose-headings:text-brand-ink-900 prose-p:text-brand-gray-450"
                  />
                ) : null}
              </Fragment>
            );
          }

          if (type === "locationShop") {
            return (
              <DynamicOneStopPartyShop
                key={key}
                locationName={locationName}
                locationQuery={locationQuery}
              />
            );
          }

          if (type === "locationBody") {
            return (
              <BlockStyleScope key={key} block={section}>
                <LocationBodyBlock content={body} />
              </BlockStyleScope>
            );
          }

          if (type === "cta") {
            return (
              <BlockStyleScope key={key} block={section}>
                <CtaReadySection content={(section.data || {}) as CtaContent} />
              </BlockStyleScope>
            );
          }

          if (type === "locationFaq") {
            const saved = (section.data as { items?: unknown })?.items;
            const items =
              Array.isArray(saved) && saved.length > 0
                ? (saved as FaqItem[])
                : defaultLocationFaq(locationName);
            return (
              <Fragment key={key}>
                <FAQPageJsonLd questions={items} />
                <BlockStyleScope block={section}>
                  <FaqBlock content={{ ...(section.data || {}), items }} />
                </BlockStyleScope>
              </Fragment>
            );
          }

          if (type === "locationAreas") {
            return (
              <div key={key} className="pt-8 space-y-4">
                <LocationDetailClient
                  locationName={locationName}
                  locationSlug={canonicalSlug}
                />
              </div>
            );
          }

          // A map block: a blank location means "pin this page's place".
          if (type === "map") {
            const data = (section.data || {}) as MapContent;
            return (
              <BlockStyleScope key={key} block={section}>
                <MapBlock
                  query={String(data.query || "").trim() || mapQuery}
                  zoom={Number(data.zoom) || mapZoom}
                />
              </BlockStyleScope>
            );
          }

          return <PageBlocks key={key} blocks={[section]} />;
        })}
      </div>
    </main>
  );
}
