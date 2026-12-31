import api from "@/api/api";

export interface MediaImage {
  url: string;
  publicId: string;
  createdAt: string;
  width?: number;
  height?: number;
}

/** Recent images from the Cloudinary library, newest first. */
export async function listMediaLibrary(): Promise<MediaImage[]> {
  try {
    const { data } = await api.get("/upload/library");
    return data?.data?.images ?? [];
  } catch {
    return [];
  }
}

/**
 * Upload one image and return its Cloudinary URL. Axios sets the multipart
 * boundary itself when given FormData — do not set Content-Type by hand.
 */
export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("image", file);
  const { data } = await api.post("/upload", form);
  const url = data?.data?.url;
  if (!url) throw new Error("Upload returned no URL");
  return url;
}
