import type { InputFile } from "./input.js";
import type { MediaConfig } from "./types.js";

type UploadResponse = { url?: unknown; items?: Array<{ url?: unknown }> };

function extractUrls(payload: UploadResponse, expected: number): string[] {
  const urls = Array.isArray(payload.items) ? payload.items.map((item) => item.url) : [payload.url];
  const result = urls.filter((url): url is string => typeof url === "string" && /^https?:\/\//i.test(url));
  if (result.length !== expected) throw new Error("Image host returned an invalid upload response");
  return result;
}

async function upload(config: MediaConfig, files: InputFile[], token: string, fetchImpl: typeof fetch): Promise<string[]> {
  const form = new FormData();
  for (const file of files) {
    const bytes = file.data.buffer.slice(file.data.byteOffset, file.data.byteOffset + file.data.byteLength) as ArrayBuffer;
    form.append("file", new Blob([bytes], { type: file.mimeType }), file.filename);
  }
  const endpoint = files.length === 1 ? "/api/v1/media/images" : "/api/v1/media/images/batch";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetchImpl(`${config.imageHostBaseUrl}${endpoint}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form, signal: controller.signal });
    if (!response.ok) throw new Error(`Image host upload failed (${response.status})`);
    return extractUrls(await response.json() as UploadResponse, files.length);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("Image host upload timed out");
    throw error instanceof Error ? error : new Error(String(error));
  } finally { clearTimeout(timer); }
}

export async function uploadReferences(config: MediaConfig, files: InputFile[], fetchImpl: typeof fetch = fetch): Promise<string[]> {
  if (!config.imageHostBaseUrl || config.imageHostUploadTokens.length === 0) throw new Error("Image host upload is not configured");
  let lastError: Error | undefined;
  for (const token of config.imageHostUploadTokens) {
    try { return await upload(config, files, token, fetchImpl); }
    catch (error) { lastError = error instanceof Error ? error : new Error(String(error)); }
  }
  throw new Error(`Image host upload failed with all configured tokens: ${lastError?.message ?? "unknown error"}`);
}
