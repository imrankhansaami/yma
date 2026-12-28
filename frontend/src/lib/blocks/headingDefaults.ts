import type { BlockStyles, TextStyle, TypographyMap } from "./types";

/**
 * The site's default heading scale — the single source of truth for how a
 * heading looks when nobody styles it by hand:
 *
 *   - the admin Typography panel pre-fills these values (H1-H6 tabs),
 *   - new Heading blocks bake them into `styles.typography`,
 *   - globals.css applies the same sizes to any heading without saved
 *     styles (`.cms-page :where(h1…h6)` in @layer base).
 *
 * Sizes mirror the scale the storefront's own components use (contentBlocks,
 * LocationBlocks): H1 26 -> 32px and H2 22 -> 28px grow at the Tailwind `sm`
 * breakpoint; the smaller levels are the same on both. Line-height 1.25 and
 * letter-spacing -0.02em match the site-wide rules in globals.css.
 *
 * The SEO team should never have to type font-size or line-height for a
 * heading: change the scale HERE and in globals.css, not per block.
 */
export const HEADING_DEFAULTS = {
  h1: { fontSize: "26px", fontSizeDesktop: "32px" },
  h2: { fontSize: "22px", fontSizeDesktop: "28px" },
  h3: { fontSize: "20px", fontSizeDesktop: "20px" },
  h4: { fontSize: "17px", fontSizeDesktop: "17px" },
  h5: { fontSize: "16px", fontSizeDesktop: "16px" },
  h6: { fontSize: "14px", fontSizeDesktop: "14px" },
} as const;

export type HeadingRole = keyof typeof HEADING_DEFAULTS;

export const HEADING_LINE_HEIGHT = "1.25";
export const HEADING_LETTER_SPACING = "-0.02em";

export function isHeadingRole(role: string): role is HeadingRole {
  return role in HEADING_DEFAULTS;
}

/** The saved typography a heading block starts with (and a reset uses). */
export function headingStyle(role: HeadingRole): TextStyle {
  const { fontSize, fontSizeDesktop } = HEADING_DEFAULTS[role];
  return {
    fontSize,
    fontSizeDesktop,
    lineHeight: HEADING_LINE_HEIGHT,
    letterSpacing: HEADING_LETTER_SPACING,
  };
}

/** Same, from a numeric level (clamped to 1-6, blank/NaN treated as H2). */
export function headingStyleForLevel(level: number): TextStyle {
  const n = Math.min(6, Math.max(1, Number(level) || 2));
  return headingStyle(`h${n}` as HeadingRole);
}

/** True when a saved role is exactly the default style for that role. */
function isDefaultStyle(saved: TextStyle | undefined, role: HeadingRole): boolean {
  if (!saved) return false;
  const expected = headingStyle(role);
  const keys = new Set([...Object.keys(saved), ...Object.keys(expected)]);
  for (const key of keys) {
    const a = (saved as Record<string, unknown>)[key];
    const b = (expected as Record<string, unknown>)[key];
    if ((a ?? "") !== (b ?? "")) return false;
  }
  return true;
}

/**
 * Move baked default heading styles to the new level when the editor's Level
 * buttons change a heading block's level. Returns undefined when nothing
 * should move (no saved styles, or styles the author customized — those stay
 * on the level they were written for).
 */
export function swapHeadingLevelDefaults(
  styles: BlockStyles | undefined,
  fromLevel: number,
  toLevel: number,
): BlockStyles | undefined {
  const from = `h${fromLevel}` as HeadingRole;
  const to = `h${toLevel}` as HeadingRole;
  if (!isHeadingRole(from) || !isHeadingRole(to) || from === to) return undefined;

  const typography: TypographyMap = { ...(styles?.typography || {}) };
  if (!isDefaultStyle(typography[from], from)) return undefined;

  delete typography[from];
  typography[to] = headingStyle(to);
  return { ...(styles || {}), typography };
}
