import type { SupabaseClient } from "@supabase/supabase-js";

const IMAGE_BUCKET = "projects-image";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export function detectRasterImageType(
  bytes: Uint8Array
): { mime: "image/png" | "image/jpeg" | "image/webp"; ext: "png" | "jpg" | "webp" } | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export function isAllowedStorageUrl(url: string, supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL): boolean {
  if (!supabaseUrl) return false;
  try {
    const parsed = new URL(url);
    const base = new URL(supabaseUrl);
    return (
      parsed.origin === base.origin &&
      parsed.pathname.startsWith(`/storage/v1/object/public/${IMAGE_BUCKET}/`) &&
      !decodeURIComponent(parsed.pathname).includes("..")
    );
  } catch {
    return false;
  }
}

export async function uploadImage(
  supabase: SupabaseClient,
  file: FormDataEntryValue | null,
  folder: "projects" | "products" | "events"
) {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_IMAGE_SIZE) throw new Error("Image must be 5MB or smaller");

  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const detected = detectRasterImageType(header);
  if (!detected) {
    throw new Error("Only PNG, JPEG, and WebP images are allowed");
  }

  const filePath = `${folder}/${crypto.randomUUID()}.${detected.ext}`;
  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: detected.mime,
    });

  if (error) {
    console.error("Error uploading image:", error.message);
    throw new Error("Image upload failed");
  }
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(filePath).data.publicUrl;
}

export async function removeImage(supabase: SupabaseClient, imageUrl: string) {
  if (!isAllowedStorageUrl(imageUrl)) return;
  const encoded = imageUrl.split(`/${IMAGE_BUCKET}/`)[1];
  if (!encoded) return;
  let path = encoded;
  try {
    path = decodeURIComponent(encoded);
  } catch {}
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove([path]);
  if (error) console.error("Error removing image:", error.message);
}
