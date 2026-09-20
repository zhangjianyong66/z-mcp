import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ensureDirectory, readReference } from "./input.js";
import type { ImageRequest, ImageResult, JsonRecord, MediaConfig } from "./types.js";
import { NewApiClient } from "./client.js";
function stringField(value: unknown): string | undefined { return typeof value === "string" && value.length > 0 ? value : undefined; }
export async function generateImage(config: MediaConfig, request: ImageRequest, client = new NewApiClient(config)): Promise<ImageResult> {
  const model = request.model ?? config.imageModel;
  const common: JsonRecord = { model, prompt: request.prompt, size: request.size ?? "1024x1024", quality: request.quality ?? "standard", style: request.style ?? "vivid", n: request.n ?? 1, response_format: request.responseFormat ?? "url" };
  let payload: JsonRecord;
  if (request.references?.length) {
    const form = new FormData();
    for (const reference of request.references) { const file = await readReference(reference); const bytes = file.data.buffer.slice(file.data.byteOffset, file.data.byteOffset + file.data.byteLength) as ArrayBuffer; form.append("image", new Blob([bytes], { type: file.mimeType }), file.filename); }
    for (const [key, value] of Object.entries(common)) form.append(key, String(value));
    payload = await client.multipart("/v1/images/edits", form);
  } else payload = await client.json("/v1/images/generations", common);
  if (!Array.isArray(payload.data)) throw new Error("NewAPI image response is missing data[]");
  await ensureDirectory(config.outputDir); const assets = [];
  for (let index = 0; index < payload.data.length; index += 1) {
    const item = payload.data[index]; if (!item || typeof item !== "object") throw new Error(`NewAPI image result at index ${index} is invalid`);
    const record = item as JsonRecord; const url = stringField(record.url); const base64 = stringField(record.b64_json);
    if (url) assets.push({ url });
    else if (base64) { const filePath = join(config.outputDir, `image-${Date.now()}-${index + 1}.png`); await writeFile(filePath, Buffer.from(base64, "base64"), { mode: 0o600 }); assets.push({ filePath, mimeType: "image/png" }); }
    else throw new Error(`NewAPI image result at index ${index} has no url or b64_json`);
  }
  if (!assets.length) throw new Error("NewAPI image response contains no image results"); return { model, assets };
}
