import { Request, Response } from "express";
import asyncHandler from "../../utils/asyncHandler";
import * as pageContentService from "./pageContent.service";
import { pageContentTag, revalidatePaths } from "../../utils/revalidate";
import ApiError from "../../utils/apiError";
import { LocationModel } from "../Location/location.model";

/**
 * Map a PageContent record to the public paths whose ISR cache it affects.
 */
const pageContentPaths = (pageType?: string, pageKey?: string): string[] => {
  const key = String(pageKey || "").trim();
  if (!key) return [];
  switch (pageType) {
    case "category":
      return ["/booking-catalog", `/booking-catalog/${key}`];
    case "location":
      return ["/locations", `/locations/${key}`];
    case "core":
    default:
      // Area core pages serve at /locations/<key> after the root-URL flip
      // (the root is now a 301), so a save must revalidate that path too —
      // revalidating only /<key> left /locations/<key> stale for up to the
      // ISR window on every core edit.
      return [key === "home" ? "/" : `/${key}`, `/locations/${key}`];
  }
};

/**
 * Create page content
 */
export const createPageContent = asyncHandler(
  async (req: Request, res: Response) => {
    const pageContent = await pageContentService.createPageContent(req.body);

    const pageType = (pageContent as any)?.pageType ?? req.body.pageType;
    const pageKey = (pageContent as any)?.pageKey ?? req.body.pageKey;
    revalidatePaths(
      pageContentPaths(pageType, pageKey),
      [pageContentTag(pageType, pageKey)].filter(Boolean),
    );

    res.status(201).json({
      success: true,
      message: "Page content created successfully",
      data: { pageContent },
    });
  },
);

/**
 * Get all page content
 */
export const getAllPageContent = asyncHandler(
  async (req: Request, res: Response) => {
    const filters: any = {};

    if (req.query.pageType) {
      filters.pageType = req.query.pageType;
    }

    const pageContents = await pageContentService.getAllPageContent(filters);

    res.status(200).json({
      success: true,
      count: pageContents.length,
      data: { pageContents },
    });
  },
);

/**
 * Get all page content by type
 */
export const getPageContentByType = asyncHandler(
  async (req: Request, res: Response) => {
    const pageContents = await pageContentService.getAllPageContent({
      pageType: req.params.pageType as any,
    });

    res.status(200).json({
      success: true,
      count: pageContents.length,
      data: { pageContents },
    });
  },
);

/**
 * Get page content by type and key
 */
export const getPageContentByKey = asyncHandler(
  async (req: Request, res: Response) => {
    const { pageType, pageKey } = req.params;
    const requester = (req as any).user;
    const isAdmin =
      requester?.role === "admin" || requester?.role === "superadmin";

    // Draft location pages must not expose their copy to anonymous visitors.
    if (!isAdmin && pageType === "location") {
      const location = await LocationModel.findOne({ slug: pageKey })
        .select("isActive")
        .lean();
      if (!location || location.isActive === false) {
        throw new ApiError("Page content not found", 404);
      }
    }

    const pageContent = await pageContentService.getPageContentByKey(
      pageType,
      pageKey,
    );

    res.status(200).json({
      success: true,
      data: { pageContent },
    });
  },
);

/**
 * Update page content by ID
 */
export const updatePageContent = asyncHandler(
  async (req: Request, res: Response) => {
    const pageContent = await pageContentService.updatePageContent(
      req.params.id,
      req.body,
    );

    const pt = (pageContent as any)?.pageType;
    const pk = (pageContent as any)?.pageKey;
    revalidatePaths(pageContentPaths(pt, pk), [pageContentTag(pt, pk)].filter(Boolean));

    res.status(200).json({
      success: true,
      message: "Page content updated successfully",
      data: { pageContent },
    });
  },
);

/**
 * Upsert page content by type and key
 */
export const upsertPageContentByKey = asyncHandler(
  async (req: Request, res: Response) => {
    const pageContent = await pageContentService.updatePageContentByKey(
      req.params.pageType,
      req.params.pageKey,
      req.body,
    );

    revalidatePaths(
      pageContentPaths(req.params.pageType, req.params.pageKey),
      [pageContentTag(req.params.pageType, req.params.pageKey)].filter(Boolean),
    );

    res.status(200).json({
      success: true,
      message: "Page content updated successfully",
      data: { pageContent },
    });
  },
);

/**
 * Change a core page's address. Writes a 301 from the old path to the new one,
 * so old links and rankings carry over.
 */
export const renamePageContentByKey = asyncHandler(
  async (req: Request, res: Response) => {
    const { pageType, pageKey } = req.params;
    const newPageKey = String(req.body?.newPageKey || "");

    const pageContent = await pageContentService.renamePageContentKey(
      pageType,
      pageKey,
      newPageKey,
    );

    const oldKey = String(pageKey).toLowerCase();
    const newKey = String(pageContent.pageKey).toLowerCase();

    revalidatePaths(
      [
        ...pageContentPaths(pageType, oldKey),
        ...pageContentPaths(pageType, newKey),
        // The sitemap lists core pages by key, so it changes with the move.
        "/sitemap.xml",
      ],
      [
        pageContentTag(pageType, oldKey),
        pageContentTag(pageType, newKey),
        "redirects",
      ].filter(Boolean),
    );

    res.status(200).json({
      success: true,
      message: "Page address changed successfully",
      data: { pageContent, previousPath: `/${oldKey}`, path: `/${newKey}` },
    });
  },
);

/**
 * List an admin page's revision history (newest first, metadata only).
 */
export const listPageContentRevisions = asyncHandler(
  async (req: Request, res: Response) => {
    const { pageType, pageKey } = req.params;
    const revisions = await pageContentService.listPageContentRevisions(
      pageType,
      pageKey,
    );

    res.status(200).json({
      success: true,
      count: revisions.length,
      data: { revisions },
    });
  },
);

/**
 * Roll a page back to one of its saved revisions.
 */
export const restorePageContentRevision = asyncHandler(
  async (req: Request, res: Response) => {
    const { pageType, pageKey, revisionId } = req.params;

    const pageContent = await pageContentService.restorePageContentRevision(
      pageType,
      pageKey,
      revisionId,
    );

    revalidatePaths(
      pageContentPaths(pageType, pageKey),
      [pageContentTag(pageType, pageKey)].filter(Boolean),
    );

    res.status(200).json({
      success: true,
      message: "Revision restored",
      data: { pageContent },
    });
  },
);

/**
 * Delete page content by ID
 */
export const deletePageContent = asyncHandler(
  async (req: Request, res: Response) => {
    const deleted = await pageContentService.deletePageContent(req.params.id);

    // Revalidate the path the record was served at, so the page stops serving
    // its cached copy and falls back to the built-in content (or 404s).
    revalidatePaths(
      [
        ...pageContentPaths((deleted as any)?.pageType, (deleted as any)?.pageKey),
        "/sitemap.xml",
      ],
      [
        pageContentTag((deleted as any)?.pageType, (deleted as any)?.pageKey),
        "redirects",
      ].filter(Boolean),
    );

    res.status(200).json({
      success: true,
      message: "Page content deleted successfully",
    });
  },
);
