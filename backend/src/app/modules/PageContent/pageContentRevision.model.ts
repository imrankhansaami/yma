import mongoose, { Schema } from "mongoose";

/**
 * A snapshot of a PageContent record taken just before a save changed it, so a
 * bad edit can be rolled back from the admin (WordPress-style revisions).
 *
 * `snapshot` holds only the fields the editors write (SEO + sections + the
 * active flags) — identity fields (pageType/pageKey) are stored separately so
 * a restore can never move the record to another key.
 */
const pageContentRevisionSchema = new Schema(
  {
    pageType: {
      type: String,
      required: true,
      index: true,
    },
    pageKey: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    snapshot: {
      type: Schema.Types.Mixed,
      required: true,
    },
    sectionCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

// Newest-first per page: the list endpoint sorts by createdAt within a page.
pageContentRevisionSchema.index({ pageType: 1, pageKey: 1, createdAt: -1 });

const PageContentRevision = mongoose.model(
  "PageContentRevision",
  pageContentRevisionSchema,
);

export default PageContentRevision;
