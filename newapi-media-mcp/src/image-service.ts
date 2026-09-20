import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ensureDirectory, readReference } from "./input.js";
import type { ImageAsset, ImageRequest, ImageResult, JsonRecord, MediaConfig } from "./types.js";
import { NewApiClient } from "./client.js";
import type { HistoryStore } from "./history-store.js";
import { safeHistoryUpdate } from "./history-store.js";
function stringField(value: unknown): string | undefined { return typeof value === "string" && value.length > 0 ? value : undefined; }
function extensionForMime(mimeType: string): string { const normalized = mimeType.split(";", 1)[0]?.toLowerCase(); return normalized === "image/jpeg" ? ".jpg" : normalized === "image/webp" ? ".webp" : normalized === "image/gif" ? ".gif" : ".png"; }
async function saveImage(outputDir: string, data: Uint8Array, mimeType: string, index: number): Promise<string> {
  const directory = join(outputDir, "images"); await mkdir(directory, { recursive: true, mode: 0o700 });
  const filePath = join(directory, `image-${Date.now()}-${index + 1}${extensionForMime(mimeType)}`); await writeFile(filePath, data, { mode: 0o600 }); return filePath;
}
async function downloadImage(outputDir: string, url: string, index: number): Promise<{ filePath: string; mimeType: string }> {
  const response = await fetch(url); if (!response.ok) throw new Error(`Image download failed: ${response.status} ${response.statusText}`);
  const mimeType = response.headers.get("content-type")?.split(";", 1)[0]?.trim() || "image/png";
  return { filePath: await saveImage(outputDir, new Uint8Array(await response.arrayBuffer()), mimeType, index), mimeType };
}
export async function generateImage(config: MediaConfig, request: ImageRequest, client = new NewApiClient(config), history?: HistoryStore): Promise<ImageResult> {
  const model = request.model ?? config.imageModel;
  const outputDir = request.outputDir ?? config.outputDir;
  let historyId: number | undefined;
  try { if (history) historyId = history.create({ requestType: "image", operation: request.references?.length ? "edit" : "generate", model, status: "pending", input: request }); } catch (error) { console.error("newapi-media history write failed", error); }
  const common: JsonRecord = { model, prompt: request.prompt, size: request.size ?? "1024x1024", quality: request.quality ?? "standard", style: request.style ?? "vivid", n: request.n ?? 1, response_format: request.responseFormat ?? "url" };
  try {
    let payload: JsonRecord;
    if (request.references?.length) {
      const form = new FormData();
      for (const reference of request.references) { const file = await readReference(reference); const bytes = file.data.buffer.slice(file.data.byteOffset, file.data.byteOffset + file.data.byteLength) as ArrayBuffer; form.append("image", new Blob([bytes], { type: file.mimeType }), file.filename); }
      for (const [key, value] of Object.entries(common)) form.append(key, String(value));
      payload = await client.multipart("/v1/images/edits", form);
    } else payload = await client.json("/v1/images/generations", common);
    if (!Array.isArray(payload.data)) throw new Error("NewAPI image response is missing data[]");
    await ensureDirectory(outputDir); const assets: ImageAsset[] = [];
    for (let index = 0; index < payload.data.length; index += 1) {
      const item = payload.data[index]; if (!item || typeof item !== "object") throw new Error(`NewAPI image result at index ${index} is invalid`);
      const record = item as JsonRecord; const url = stringField(record.url); const base64 = stringField(record.b64_json);
      if (url) { try { const downloaded = await downloadImage(outputDir, url, index); assets.push({ url, ...downloaded }); } catch (error) { assets.push({ url, error: error instanceof Error ? error.message : String(error) }); } }
      else if (base64) { const filePath = await saveImage(outputDir, Buffer.from(base64, "base64"), "image/png", index); assets.push({ filePath, mimeType: "image/png" }); }
      else throw new Error(`NewAPI image result at index ${index} has no url or b64_json`);
    }
    if (!assets.length) throw new Error("NewAPI image response contains no image results");
    safeHistoryUpdate(history, () => { if (historyId !== undefined) history!.update(historyId, { status: "completed", output: payload, filePaths: assets.map((asset) => asset.filePath).filter((path): path is string => Boolean(path)) }); });
    return { model, assets };
  } catch (error) {
    safeHistoryUpdate(history, () => { if (historyId !== undefined) history!.update(historyId, { status: "failed", error: error instanceof Error ? error.message : String(error) }); });
    throw error;
  }
}
