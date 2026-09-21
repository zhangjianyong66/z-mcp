import { mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { readReference } from "./input.js";
import { uploadReferences } from "./image-host.js";
import { NewApiClient } from "./client.js";
import type { JsonRecord, MediaConfig, VideoRequest, VideoTask } from "./types.js";
import type { HistoryStore } from "./history-store.js";
import { safeHistoryUpdate } from "./history-store.js";
function text(value: unknown): string | undefined { return typeof value === "string" && value ? value : undefined; }
function normalizeTask(payload: JsonRecord): VideoTask {
  const id = text(payload.id) ?? text(payload.video_id); if (!id) throw new Error("NewAPI video response is missing id/video_id");
  const errorValue = payload.error; const error = typeof errorValue === "string" ? errorValue : errorValue && typeof errorValue === "object" ? text((errorValue as JsonRecord).message) : undefined;
  const output = payload.output && typeof payload.output === "object" ? payload.output as JsonRecord : undefined;
  return { videoId: id, status: text(payload.status) ?? "unknown", progress: typeof payload.progress === "number" ? payload.progress : undefined, createdAt: text(payload.created_at), completedAt: text(payload.completed_at), videoUrl: text(payload.video_url) ?? text(output?.video_url) ?? text(output?.url), error };
}
export async function createVideo(config: MediaConfig, request: VideoRequest, client = new NewApiClient(config), history?: HistoryStore): Promise<VideoTask> {
  const model = request.model ?? config.videoModel;
  const outputDir = request.outputDir ?? config.outputDir;
  let historyId: number | undefined;
  try { if (history) historyId = history.create({ requestType: "video", operation: "create", model, status: "pending", input: request }); } catch (error) { console.error("newapi-media history write failed", error); }
  try {
    let task: VideoTask;
    if (request.reference && request.references?.length) throw new Error("Use either reference or references, not both");
    const references = request.references ?? (request.reference ? [request.reference] : []);
    if (references.length > 2) throw new Error("Video references cannot contain more than 2 images");
    if (references.length === 0) task = normalizeTask(await client.json("/v1/videos", { model, prompt: request.prompt, size: request.size ?? "1280x720", seconds: request.seconds ?? 4 }));
    else if (config.imageHostBaseUrl) {
      const files = await Promise.all(references.map((reference) => readReference(reference)));
      const urls = await uploadReferences(config, files);
      task = normalizeTask(await client.json("/v1/videos", { model, prompt: request.prompt, size: request.size ?? "1280x720", seconds: request.seconds ?? 4, input_reference: urls.length === 1 ? urls[0] : urls }));
    } else if (references.length === 1) {
      const reference = await readReference(references[0]); const form = new FormData();
      const bytes = reference.data.buffer.slice(reference.data.byteOffset, reference.data.byteOffset + reference.data.byteLength) as ArrayBuffer;
      form.append("model", model); form.append("prompt", request.prompt); form.append("size", request.size ?? "1280x720"); form.append("seconds", String(request.seconds ?? 4)); form.append("input_reference", new Blob([bytes], { type: reference.mimeType }), reference.filename);
      task = normalizeTask(await client.multipart("/v1/videos", form));
    } else throw new Error("Two video references require IMAGE_HOST_BASE_URL and IMAGE_HOST_UPLOAD_TOKENS");
    safeHistoryUpdate(history, () => { if (historyId !== undefined) history!.update(historyId, { videoId: task.videoId, status: task.status, output: task }); });
    const waitSeconds = request.waitSeconds ?? config.videoWaitSeconds;
    if (waitSeconds === 0 || ["completed", "succeeded", "failed", "cancelled", "canceled"].includes(task.status.toLowerCase())) return task;
    return waitForVideo({ ...config, outputDir }, task, client, waitSeconds, undefined, history, historyId);
  } catch (error) {
    safeHistoryUpdate(history, () => { if (historyId !== undefined) history!.update(historyId, { status: "failed", error: error instanceof Error ? error.message : String(error) }); });
    throw error;
  }
}
export async function getVideoStatus(config: MediaConfig, videoId: string, client = new NewApiClient(config), history?: HistoryStore): Promise<VideoTask> {
  try {
    const task = normalizeTask(await client.json(`/v1/videos/${encodeURIComponent(videoId)}`, undefined, "GET"));
    safeHistoryUpdate(history, () => { const existing = history!.findLatestByVideoId(videoId); if (existing) history!.update(existing.id, { status: task.status, output: task, error: task.error }); else history!.create({ requestType: "video", operation: "status", videoId, status: task.status, input: { videoId }, output: task, error: task.error }); });
    return task;
  } catch (error) { throw error; }
}
function safeOutputPath(config: MediaConfig, outputPath: string): string {
  const target = isAbsolute(outputPath) ? resolve(outputPath) : resolve(config.outputDir, outputPath); const root = resolve(config.outputDir); const pathRelation = relative(root, target);
  if (pathRelation.startsWith("..") || isAbsolute(pathRelation)) throw new Error("output_path must stay inside NEW_API_OUTPUT_DIR"); if (!pathRelation || outputPath.endsWith("/") || outputPath.endsWith("\\")) throw new Error("output_path must be a file path"); return target;
}
export async function downloadVideo(config: MediaConfig, videoId: string, outputPath: string, client = new NewApiClient(config), history?: HistoryStore): Promise<{ filePath: string; contentType: string }> {
  const target = safeOutputPath(config, outputPath); const existing = await stat(target).catch(() => undefined); if (existing?.isDirectory()) throw new Error("output_path must be a file path");
  try {
  const result = await client.bytes(`/v1/videos/${encodeURIComponent(videoId)}/content`);
  if (result.contentType === "application/json" && result.text) {
    let parsed: unknown; try { parsed = JSON.parse(result.text); } catch { throw new Error("NewAPI video content response is invalid JSON"); }
    const url = parsed && typeof parsed === "object" ? (parsed as JsonRecord).url : undefined; if (typeof url !== "string") throw new Error("NewAPI video content response has no URL");
    const response = await fetch(url); if (!response.ok) throw new Error(`Video download failed: ${response.status} ${response.statusText}`); const data = new Uint8Array(await response.arrayBuffer());
    await mkdir(dirname(target), { recursive: true, mode: 0o700 }); await writeFile(target, data, { mode: 0o600 }); const contentType = response.headers.get("content-type") ?? "video/mp4"; recordDownload(history, videoId, target, contentType); return { filePath: target, contentType };
  }
  await mkdir(dirname(target), { recursive: true, mode: 0o700 }); await writeFile(target, result.data, { mode: 0o600 }); recordDownload(history, videoId, target, result.contentType); return { filePath: target, contentType: result.contentType };
  } catch (error) { safeHistoryUpdate(history, () => { const existingRecord = history!.findLatestByVideoId(videoId); if (existingRecord) history!.update(existingRecord.id, { status: "failed", error: error instanceof Error ? error.message : String(error) }); }); throw error; }
}

function recordDownload(history: HistoryStore | undefined, videoId: string, filePath: string, contentType: string): void {
  safeHistoryUpdate(history, () => { const existing = history!.findLatestByVideoId(videoId); if (existing) history!.update(existing.id, { status: "completed", filePaths: [...(existing.filePaths ?? []).filter((path) => path !== filePath), filePath], output: { filePath, contentType } }); else history!.create({ requestType: "download", operation: "download", videoId, status: "completed", input: { videoId }, output: { filePath, contentType }, filePaths: [filePath] }); });
}

function videoExtension(contentType: string): string { const normalized = contentType.split(";", 1)[0]?.toLowerCase(); return normalized === "video/webm" ? ".webm" : normalized === "video/quicktime" ? ".mov" : ".mp4"; }
function delay(milliseconds: number): Promise<void> { return new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds)); }
export async function waitForVideo(config: MediaConfig, initial: VideoTask, client: NewApiClient, waitSeconds: number, sleep: (milliseconds: number) => Promise<void> = delay, history?: HistoryStore, historyId?: number): Promise<VideoTask> {
  const deadline = Date.now() + waitSeconds * 1000; let task = initial;
  while (Date.now() < deadline) {
    if (["completed", "succeeded"].includes(task.status.toLowerCase())) {
      try { const downloaded = await downloadVideo(config, task.videoId, join("videos", `video-${task.videoId}.mp4`), client, history); const result = { ...task, filePath: downloaded.filePath, contentType: downloaded.contentType }; safeHistoryUpdate(history, () => { if (historyId !== undefined) history!.update(historyId, { status: result.status, output: result, filePaths: [downloaded.filePath] }); }); return result; }
      catch (error) { return { ...task, error: error instanceof Error ? error.message : String(error) }; }
    }
    if (["failed", "cancelled", "canceled"].includes(task.status.toLowerCase())) return task;
    await sleep(Math.min(5000, Math.max(100, deadline - Date.now()))); task = await getVideoStatus(config, task.videoId, client, history); safeHistoryUpdate(history, () => { if (historyId !== undefined) history!.update(historyId, { status: task.status, output: task, error: task.error }); });
  }
  return { ...task, timedOut: true, error: `Video generation did not complete within ${waitSeconds} seconds` };
}
