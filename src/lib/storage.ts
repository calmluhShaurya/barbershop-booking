
import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
const MAX_BYTES = 10 * 1024 * 1024;

export type StoredImage = { url: string; width: number; height: number };

export class ImageError extends Error {}

function configureCloudinary() {
  if (!process.env.CLOUDINARY_URL) {
    throw new Error("CLOUDINARY_URL is not configured.");
  }
  cloudinary.config(process.env.CLOUDINARY_URL);
}

/**
 * Validates, auto-rotates, strips metadata, resizes,
 * and re-encodes uploaded images to WebP.
 */
export async function storeImage(file: File): Promise<StoredImage> {
  if (file.size === 0) throw new ImageError("Choose an image to upload.");
  if (file.size > MAX_BYTES) throw new ImageError("Image is larger than 10 MB.");

  const input = Buffer.from(await file.arrayBuffer());

  let out: { data: Buffer; info: { width: number; height: number } };

  try {
    const meta = await sharp(input).metadata();

    if (!meta.format || !["jpeg", "png", "webp", "avif", "heif"].includes(meta.format)) {
      throw new ImageError("Use a JPG, PNG or WebP image.");
    }

    out = await sharp(input)
      .rotate()
      .resize({
        width: 2400,
        height: 2400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch (e) {
    if (e instanceof ImageError) throw e;
    throw new ImageError("That file isn't a readable image.");
  }

  const name = `${randomBytes(16).toString("hex")}.webp`;
  const { data, info } = out;

  // Cloudinary storage
  if (process.env.STORAGE_DRIVER === "cloudinary") {
    configureCloudinary();

    const result = await cloudinary.uploader.upload(
      `data:image/webp;base64,${data.toString("base64")}`,
      {
        folder: "barbershop",
        public_id: name.replace(".webp", ""),
        resource_type: "image",
        format: "webp",
      },
    );

    return {
      url: result.secure_url,
      width: info.width,
      height: info.height,
    };
  }

  // Existing S3 storage
  if (process.env.STORAGE_DRIVER === "s3") {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");

    const client = new S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
    });

    await client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: `gallery/${name}`,
        Body: data,
        ContentType: "image/webp",
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    const base = process.env.S3_PUBLIC_URL!.replace(/\/$/, "");

    return {
      url: `${base}/gallery/${name}`,
      width: info.width,
      height: info.height,
    };
  }

  // Existing local storage
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), data);

  return {
    url: `/uploads/${name}`,
    width: info.width,
    height: info.height,
  };
}

/** Best-effort cleanup; placeholders and external URLs are left alone. */
export async function deleteStoredImage(
  url: string | null | undefined,
): Promise<void> {
  if (!url) return;

  try {
    // Local storage
    if (url.startsWith("/uploads/")) {
      const name = path.basename(url);

      if (/^[a-f0-9]{32}\.webp$/.test(name)) {
        await unlink(path.join(UPLOAD_DIR, name));
      }
      return;
    }

    // Cloudinary storage
    if (
      process.env.STORAGE_DRIVER === "cloudinary" &&
      process.env.CLOUDINARY_URL
    ) {
      const match = url.match(
        /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?barbershop\/([a-f0-9]{32})\.webp(?:\?.*)?$/,
      );

      if (match) {
        configureCloudinary();

        await cloudinary.uploader.destroy(`barbershop/${match[1]}`, {
          resource_type: "image",
          invalidate: true,
        });
      }
      return;
    }

    // Existing S3 storage
    if (
      process.env.STORAGE_DRIVER === "s3" &&
      process.env.S3_PUBLIC_URL &&
      url.startsWith(`${process.env.S3_PUBLIC_URL.replace(/\/$/, "")}/`)
    ) {
      const { S3Client, DeleteObjectCommand } = await import("@aws-sdk/client-s3");

      const client = new S3Client({
        region: process.env.S3_REGION ?? "auto",
        endpoint: process.env.S3_ENDPOINT || undefined,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID!,
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
        },
      });

      const key = url.slice(
        process.env.S3_PUBLIC_URL.replace(/\/$/, "").length + 1,
      );

      await client.send(
        new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET!,
          Key: key,
        }),
      );
    }
  } catch {
    /* ignore: file may already be gone */
  }
}
