/**
 * lib/upload.ts
 *
 * Saves an admin-uploaded product image to disk and returns the public URL path
 * to store in products.image_url.
 *
 * For now we write into `public/uploads/` so Next.js serves the file directly at
 * `/uploads/<name>`. This keeps the foundation simple with no external storage.
 * A later phase can swap this single helper for S3 / object storage without
 * touching any caller (they just get a URL back either way).
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { randomBytes } from 'node:crypto';

// Only allow real image types through, so the upload field can't be used to
// drop arbitrary files onto the server.
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);

/**
 * Save the uploaded file and return its public path (e.g. "/uploads/abc.png").
 * Returns null when no real file was provided, so callers can fall back to a
 * pasted image URL or to keeping the existing image.
 */
export async function saveUploadedImage(file: File | null): Promise<string | null> {
  // A file input that was left empty still arrives as a File of size 0 — ignore it.
  if (!file || typeof file.arrayBuffer !== 'function' || file.size === 0) {
    return null;
  }

  // Validate the extension before writing anything.
  const ext = extname(file.name).toLowerCase() || '.jpg';
  if (!ALLOWED_EXT.has(ext)) {
    throw new Error(`Unsupported image type "${ext}". Allowed: ${[...ALLOWED_EXT].join(', ')}`);
  }

  // Read the upload into memory and write it under a collision-proof random name.
  const buffer = Buffer.from(await file.arrayBuffer());
  const filename = `${Date.now()}-${randomBytes(4).toString('hex')}${ext}`;

  const uploadDir = join(process.cwd(), 'public', 'uploads');
  await mkdir(uploadDir, { recursive: true }); // ensure the folder exists
  await writeFile(join(uploadDir, filename), buffer);

  return `/uploads/${filename}`;
}
