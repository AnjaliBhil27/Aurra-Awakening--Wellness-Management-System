import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { nanoid } from "nanoid";

// Trainer profile photos. The browser sends the chosen image as a data URL inside the JSON body (no new
// dependency needed). Everything is validated here, on the server: declared type, real file signature (magic
// bytes) and decoded size. Files are written under /uploads/trainers and served by express.static.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");
export const TRAINER_PHOTO_DIR = path.join(UPLOAD_ROOT, "trainers");
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

const TYPES = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png" };

const sniff = (buf) => {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  return null;
};

export class UploadError extends Error {
  constructor(message) { super(message); this.status = 400; }
}

// Validates a data URL and returns { buffer, ext }. Throws UploadError with a user-facing message.
export const parseImageDataUrl = (dataUrl) => {
  const m = /^data:([a-z]+\/[a-z.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(dataUrl || ""));
  if (!m) throw new UploadError("The profile photo could not be read. Please choose a JPG or PNG image.");
  const declared = TYPES[m[1].toLowerCase()];
  if (!declared) throw new UploadError("Profile photo must be a JPG, JPEG or PNG image.");
  const buffer = Buffer.from(m[2].replace(/\s/g, ""), "base64");
  if (!buffer.length) throw new UploadError("The profile photo is empty.");
  if (buffer.length > MAX_PHOTO_BYTES) throw new UploadError("Profile photo must be 2 MB or smaller.");
  const real = sniff(buffer);
  if (!real || real !== declared) throw new UploadError("The file is not a valid JPG or PNG image.");
  return { buffer, ext: real };
};

// Stores a validated photo and returns the public URL path saved on the trainer record.
export const saveTrainerPhoto = async (dataUrl) => {
  const { buffer, ext } = parseImageDataUrl(dataUrl);
  await fs.mkdir(TRAINER_PHOTO_DIR, { recursive: true });
  const name = `${Date.now()}-${nanoid(8)}.${ext}`;
  await fs.writeFile(path.join(TRAINER_PHOTO_DIR, name), buffer);
  return `/uploads/trainers/${name}`;
};
