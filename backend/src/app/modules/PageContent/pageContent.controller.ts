import { Request, Response } from "express";
import asyncHandler from "../../utils/asyncHandler";
import * as pageContentService from "./pageContent.service";
import ApiError from "../../utils/apiError";
import { LocationModel } from "../Location/location.model";

/**
 * Create page content
 */
export const createPageContent = asyncHandler(
  async (req: Request, res: Response) => {
    const pageContent = await pageContentService.createPageContent(req.body);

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

    res.status(200).json({
      success: true,
      message: "Page address changed successfully",
      data: { pageContent, previousPath: `/${oldKey}`, path: `/${newKey}` },
    });
  },
);

/**
 * Delete page content by ID
 */
export const deletePageContent = asyncHandler(
  async (req: Request, res: Response) => {
    const deleted = await pageContentService.deletePageContent(req.params.id);

    res.status(200).json({
      success: true,
      message: "Page content deleted successfully",
    });
  },
);
