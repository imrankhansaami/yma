import express from "express";
import { Request, Response } from "express";
import asyncHandler from "../../utils/asyncHandler";
import ApiError from "../../utils/apiError";
import { upload, uploadToCloudinary, listCloudinaryImages } from "../../utils/cloudinary.util";
import { protectRoute } from "../../middlewares/auth.middleware";
import { restrictTo } from "../../middlewares/authorization.middleware";

const router = express.Router();

// Protected route — admin only
router.use(protectRoute);
router.use(restrictTo("admin", "superadmin", "editor"));

/**
 * Recent images for the admin media picker (newest first). Returns [] when
 * Cloudinary's search is unavailable — the picker falls back to uploading.
 */
router.get(
  "/library",
  asyncHandler(async (_req: Request, res: Response) => {
    const images = await listCloudinaryImages(40);
    res.status(200).json({
      success: true,
      count: images.length,
      data: { images },
    });
  }),
);

router.post(
  "/",
  upload.single("image"),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new ApiError("No image file provided", 400);
    }

    const url = await uploadToCloudinary(req.file.buffer, "uploads");

    res.status(200).json({
      success: true,
      message: "Image uploaded successfully",
      data: { url },
    });
  }),
);

export default router;
