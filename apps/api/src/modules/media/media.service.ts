import crypto from "node:crypto";
import { badRequest, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { storage } from "../../storage";
import { ALLOWED_TYPES } from "./media.validation";

/** Checks the first bytes of the file, so a renamed .exe cannot pass as an image. */
function sniffType(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

const mediaSummary = { id: true, originalName: true, mimeType: true, size: true, licence: true, createdAt: true } as const;

/** Anything with bytes and a name: a multer upload, or a logo fetched from the CRM. */
export interface IncomingFile {
  buffer: Buffer;
  originalname: string;
  size: number;
}

export async function upload(businessId: string, file: IncomingFile | undefined, licence?: string) {
  if (!file) throw badRequest("No file uploaded");
  const mimeType = sniffType(file.buffer);
  if (!mimeType || !ALLOWED_TYPES[mimeType]) throw badRequest("Only JPG, PNG or WebP images are allowed", "UNSUPPORTED_TYPE");

  const storageKey = `${businessId}/${crypto.randomUUID()}.${ALLOWED_TYPES[mimeType]}`;
  await storage.save(storageKey, file.buffer);
  return prisma.media.create({
    data: { businessId, storageKey, mimeType, size: file.size, originalName: file.originalname.slice(0, 200), licence },
    select: mediaSummary,
  });
}

export function list(businessId: string) {
  return prisma.media.findMany({ where: { businessId }, select: mediaSummary, orderBy: { createdAt: "desc" } });
}

export async function remove(businessId: string, id: string) {
  const media = await prisma.media.findFirst({ where: { id, businessId } });
  if (!media) throw notFound("File");
  await prisma.$transaction([
    // A deleted file can no longer be the logo.
    prisma.business.updateMany({ where: { id: businessId, logoMediaId: id }, data: { logoMediaId: null } }),
    prisma.media.delete({ where: { id } }),
  ]);
  await storage.remove(media.storageKey);
}

/** Public read by id, because published sites show these images to visitors. */
export async function readFile(id: string) {
  const media = await prisma.media.findUnique({ where: { id } });
  if (!media) throw notFound("File");
  return { data: await storage.read(media.storageKey), mimeType: media.mimeType };
}
