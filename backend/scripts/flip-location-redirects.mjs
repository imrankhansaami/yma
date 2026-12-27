/**
 * Reverse the location redirects so /locations/<slug> is the served URL:
 *   1. delete redirects  /locations/<slug> -> /<slug>   (the page now serves)
 *   2. upsert redirect   /<slug> -> /locations/<slug>   (root 301s here)
 *   3. repoint alias redirects whose target was /<slug> at /locations/<slug>
 *
 * Usage:
 *   node flip-location-redirects.mjs           # report only
 *   node flip-location-redirects.mjs --apply   # make the changes
 *
 * Run AFTER the frontend deploy that serves core content at /locations/<slug>,
 * otherwise the root pages would 301 to location pages with different wording.
 */
import { MongoClient } from "mongodb";

const APPLY = process.argv.includes("--apply");
const uri = process.env.MONGO_URI;
if (!uri) {
  console.error("MONGO_URI is not set");
  process.exit(1);
}

const client = new MongoClient(uri);
await client.connect();
const db = client.db("YMA");

const locs = await db.collection("locations").find({ isActive: { $ne: false } }).toArray();
const menuAreas = locs
  .filter((l) => {
    const sp = l.servicePostcodes ?? l.metadata?.servicePostcodes;
    return Array.isArray(sp) && sp.length > 0;
  })
  .map((l) => String(l.slug || "").trim())
  .filter(Boolean);

const redirects = await db.collection("redirects").find({}).toArray();

let deleted = 0;
let created = 0;
let updatedForward = 0;
let repointed = 0;
const notes = [];

for (const slug of menuAreas) {
  const rootPath = `/${slug}`;
  const locPath = `/locations/${slug}`;

  // 1. Remove the /locations/<slug> -> /<slug> redirects (they would
  //    intercept the page we now want to serve).
  const stale = redirects.filter((r) => r.fromPath === locPath && r.toPath === rootPath);
  for (const r of stale) {
    deleted++;
    if (APPLY) await db.collection("redirects").deleteOne({ _id: r._id });
  }

  // 2. Root URL must 301 to the /locations URL.
  const existing = redirects.find((r) => r.fromPath === rootPath);
  if (existing) {
    if (existing.toPath !== locPath) {
      updatedForward++;
      notes.push(`update ${rootPath}: ${existing.toPath} -> ${locPath}`);
      if (APPLY)
        await db.collection("redirects").updateOne(
          { _id: existing._id },
          { $set: { toPath: locPath, isActive: true, statusCode: 301 } },
        );
    }
  } else {
    created++;
    notes.push(`create ${rootPath} -> ${locPath}`);
    if (APPLY)
      await db.collection("redirects").insertOne({
        fromPath: rootPath,
        toPath: locPath,
        isActive: true,
        statusCode: 301,
        note: "Menu area pages are served under /locations/",
        updatedAt: new Date().toISOString(),
      });
  }

  // 3. Alias redirects (postcodes, old slugs) should land on the final URL
  //    in one hop instead of chaining through the root.
  const aliases = redirects.filter(
    (r) => r.fromPath !== rootPath && r.fromPath !== locPath && r.toPath === rootPath,
  );
  for (const r of aliases) {
    repointed++;
    notes.push(`repoint ${r.fromPath}: ${rootPath} -> ${locPath}`);
    if (APPLY)
      await db.collection("redirects").updateOne(
        { _id: r._id },
        { $set: { toPath: locPath } },
      );
  }
}

console.log(`menu areas: ${menuAreas.length}`);
console.log(`stale /locations->root redirects to delete: ${deleted}`);
console.log(`root->locations redirects to create: ${created}`);
console.log(`root->locations redirects to fix: ${updatedForward}`);
console.log(`alias targets to repoint: ${repointed}`);
console.log(`mode: ${APPLY ? "APPLY" : "REPORT ONLY (pass --apply)"}`);
if (notes.length) console.log("\n" + notes.join("\n"));

await client.close();
