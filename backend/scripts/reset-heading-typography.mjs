/**
 * One-time "reset headings fully" pass so every heading on every CMS page
 * follows the site's default scale — the same values the admin Typography
 * panel pre-fills (frontend/src/lib/blocks/headingDefaults.ts):
 *
 *   H1 26/32px · H2 22/28px · H3 20 · H4 17 · H5 16 · H6 14
 *   line-height 1.25 · letter-spacing -0.02em
 *
 * What it does per block (columns' nested blocks included):
 *   - type "heading"       → bake the defaults for the block's level, delete
 *                            dead hN roles, and strip the old base font-size /
 *                            line-height / letter-spacing overrides that only
 *                            existed to style that one heading (the block in
 *                            the client's screenshot: size 30, line-height
 *                            1.87, letter-spacing 0.02em).
 *   - every other type     → delete saved h1..h6 overrides so headings fall
 *                            back to the site defaults (or the .cms-content /
 *                            .rich-text-content wrapper sizes where those
 *                            apply). Base (paragraph) styles are untouched.
 *   - type "pageStyles"    → delete h1..h6 for the same reason; its base
 *                            styles for body copy are kept.
 *
 * Usage:
 *   node reset-heading-typography.mjs          # report only
 *   node reset-heading-typography.mjs --apply  # write the changes
 *
 * Run AFTER the frontend that ships the default heading scale is deployed,
 * otherwise headings with deleted overrides would fall back to no defaults.
 */
import { MongoClient } from "mongodb";

const APPLY = process.argv.includes("--apply");
const uri = process.env.MONGO_URI;
if (!uri) {
  console.error("MONGO_URI is not set");
  process.exit(1);
}

const HEADING_ROLES = ["h1", "h2", "h3", "h4", "h5", "h6"];

const HEADING_DEFAULTS = {
  h1: { fontSize: "26px", fontSizeDesktop: "32px" },
  h2: { fontSize: "22px", fontSizeDesktop: "28px" },
  h3: { fontSize: "20px", fontSizeDesktop: "20px" },
  h4: { fontSize: "17px", fontSizeDesktop: "17px" },
  h5: { fontSize: "16px", fontSizeDesktop: "16px" },
  h6: { fontSize: "14px", fontSizeDesktop: "14px" },
};

const headingStyle = (role) => ({
  fontSize: HEADING_DEFAULTS[role].fontSize,
  fontSizeDesktop: HEADING_DEFAULTS[role].fontSizeDesktop,
  lineHeight: "1.25",
  letterSpacing: "-0.02em",
});

const levelRole = (level) => `h${Math.min(6, Math.max(1, Number(level) || 2))}`;

/** Key-order-independent comparison so re-runs report no changes. */
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const body = Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(",");
    return `{${body}}`;
  }
  return JSON.stringify(value) ?? "null";
}

const stats = {
  docs: 0,
  docsChanged: 0,
  headingBaked: 0,
  headingBaseCleaned: 0,
  overridesDeleted: 0,
  pageStylesCleared: 0,
  nestedTouched: 0,
};
const samples = [];

function transformBlock(block, ctx, nested) {
  if (!block || typeof block !== "object") return { block, changed: false };
  const type = block.type || "richText";
  const styles = block.styles || {};
  const typography = styles.typography || {};
  const before = stable({ styles, data: block.data, type });

  let nextTypography = { ...typography };
  let kind = null;
  let baseCleaned = false;

  if (type === "pageStyles") {
    let removed = false;
    for (const role of HEADING_ROLES) {
      if (nextTypography[role]) {
        delete nextTypography[role];
        removed = true;
      }
    }
    if (removed) kind = "pageStylesCleared";
  } else if (type === "heading") {
    const role = levelRole(block.data?.level);
    for (const heading of HEADING_ROLES) delete nextTypography[heading];
    nextTypography[role] = headingStyle(role);

    // The old base-level font-size/line-height/letter-spacing only existed
    // to style this one heading; the baked hN rule now beats them anyway.
    const base = nextTypography.base;
    if (base && typeof base === "object") {
      const stripped = { ...base };
      for (const key of ["fontSize", "fontSizeDesktop", "lineHeight", "letterSpacing"]) {
        if (stripped[key]) {
          delete stripped[key];
          baseCleaned = true;
        }
      }
      if (Object.keys(stripped).length) nextTypography.base = stripped;
      else delete nextTypography.base;
    }
    kind = "headingBaked";
  } else {
    let removed = false;
    for (const heading of HEADING_ROLES) {
      if (nextTypography[heading]) {
        delete nextTypography[heading];
        removed = true;
      }
    }
    if (removed) kind = "overridesDeleted";
  }

  const nextStyles = { ...styles };
  if (Object.keys(nextTypography).length) nextStyles.typography = nextTypography;
  else delete nextStyles.typography;

  const nextBlock = { ...block, styles: nextStyles };
  const changed = stable({ styles: nextStyles, data: nextBlock.data, type }) !== before;

  if (changed && kind) {
    if (kind === "headingBaked") {
      stats.headingBaked += 1;
      if (baseCleaned) stats.headingBaseCleaned += 1;
    } else if (kind === "overridesDeleted") stats.overridesDeleted += 1;
    else if (kind === "pageStylesCleared") stats.pageStylesCleared += 1;
    if (nested) stats.nestedTouched += 1;
    if (samples.length < 12) {
      samples.push(`${ctx.pageKey} · ${block.sectionKey || "?"} · ${kind}${baseCleaned ? " + base cleaned" : ""}`);
    }
  }

  // Columns may hold nested blocks — transform them the same way.
  let nextData = nextBlock.data;
  const columnBlocks = Array.isArray(nextData?.blocks) ? nextData.blocks : null;
  if (columnBlocks) {
    let nestedChanged = false;
    const transformed = columnBlocks.map((child) => {
      const out = transformBlock(child, ctx, true);
      if (out.changed) nestedChanged = true;
      return out.block;
    });
    if (nestedChanged) {
      nextData = { ...nextData, blocks: transformed };
      nextBlock.data = nextData;
    }
  }

  return { block: nextBlock, changed: changed || Boolean(columnBlocks && nextBlock.data !== block.data) };
}

const client = new MongoClient(uri);
await client.connect();
const db = client.db("YMA");

const docs = await db
  .collection("pagecontents")
  .find({ sections: { $exists: true, $ne: [] } })
  .toArray();

const ops = [];
for (const doc of docs) {
  stats.docs += 1;
  const ctx = { pageKey: `${doc.pageType}/${doc.pageKey}` };
  let docChanged = false;
  const sections = (doc.sections || []).map((section) => {
    const out = transformBlock(section, ctx, false);
    if (out.changed) docChanged = true;
    return out.block;
  });
  if (docChanged) {
    stats.docsChanged += 1;
    ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: { sections } } } });
  }
}

console.log(`pagecontents docs scanned: ${stats.docs}`);
console.log(`docs with heading changes: ${stats.docsChanged}`);
console.log(`  heading blocks baked with defaults:      ${stats.headingBaked}`);
console.log(`    …of which base overrides cleaned:      ${stats.headingBaseCleaned}`);
console.log(`  other blocks with hN overrides removed:  ${stats.overridesDeleted}`);
console.log(`  pageStyles blocks with hN cleared:       ${stats.pageStylesCleared}`);
console.log(`  nested (columns) blocks touched:         ${stats.nestedTouched}`);
if (samples.length) {
  console.log("samples:");
  for (const line of samples) console.log(`  ${line}`);
}

if (!APPLY) {
  console.log("mode: REPORT ONLY (pass --apply)");
} else if (ops.length) {
  const result = await db.collection("pagecontents").bulkWrite(ops, { ordered: false });
  console.log(`mode: APPLIED — modified ${result.modifiedCount} of ${ops.length} docs`);
} else {
  console.log("mode: APPLIED — nothing to change");
}

await client.close();
