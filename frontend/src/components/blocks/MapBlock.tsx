type MapBlockProps = {
  /** A place, a full address, or "lat,lng". */
  query?: string;
  zoom?: number;
  className?: string;
};

/**
 * Google map pinned to a place. Used by the `map` block so a map can be added
 * to any page and dragged anywhere in its sections.
 */
export function MapBlock({ query, zoom = 12, className }: MapBlockProps) {
  const place = String(query || "").trim();
  if (!place) return null;
  const level = Math.min(20, Math.max(1, Number(zoom) || 12));

  return (
    <div
      className={`my-8 relative min-h-[300px] overflow-hidden rounded-xl border border-brand-gray-175 bg-brand-gray-50 shadow-sm sm:min-h-[360px] ${
        className || ""
      }`}
    >
      {/* The container carries the height (not the iframe) with a placeholder
          background, and the iframe fills it absolutely — so the map can never
          render collapsed or flash a white box while loading. */}
      <iframe
        title={`Map of ${place}`}
        src={`https://www.google.com/maps?q=${encodeURIComponent(
          place,
        )}&z=${level}&output=embed`}
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
        className="absolute inset-0 h-full w-full border-0"
        allowFullScreen
      />
    </div>
  );
}
