import { access, mkdir, readFile, stat } from "node:fs/promises";
import { constants } from "node:fs";
import { basename, extname } from "node:path";

const MIME_BY_EXT: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".bmp": "image/bmp", ".tif": "image/tiff", ".tiff": "image/tiff" };
export type InputFile = { data: Buffer; filename: string; mimeType: string };
function dataUrl(value: string): InputFile {
  const match = /^data:(image\/[\w.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(value);
  if (!match) throw new Error("Invalid image data URL; expected data:image/<type>;base64,<data>");
  return { data: Buffer.from(match[2].replace(/\s/g, ""), "base64"), filename: "reference-image", mimeType: match[1] };
}
export async function readReference(value: string): Promise<InputFile> {
  if (value.startsWith("data:")) return dataUrl(value);
  if (/^https?:\/\//i.test(value)) throw new Error("Remote reference URLs are not supported; use a local file or data URL");
  const file = await stat(value).catch(() => undefined);
  if (!file?.isFile()) throw new Error(`Reference image is not a regular file: ${value}`);
  await access(value, constants.R_OK);
  const mimeType = MIME_BY_EXT[extname(value).toLowerCase()];
  if (!mimeType) throw new Error(`Unsupported reference image type: ${value}`);
  return { data: await readFile(value), filename: basename(value), mimeType };
}
export async function ensureDirectory(directory: string): Promise<void> { await mkdir(directory, { recursive: true, mode: 0o700 }); }
