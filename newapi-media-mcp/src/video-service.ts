import { mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { readReference } from "./input.js";
import { NewApiClient } from "./client.js";
import type { JsonRecord, MediaConfig, VideoRequest, VideoTask } from "./types.js";
function text(value: unknown): string | undefined { return typeof value === "string" && value ? value : undefined; }
function normalizeTask(payload: JsonRecord): VideoTask {
  const id = text(payload.id) ?? text(payload.video_id); if (!id) throw new Error("NewAPI video response is missing id/video_id");
  const errorValue = payload.error; const error = typeof errorValue === "string" ? errorValue : errorValue && typeof errorValue === "object" ? text((errorValue as JsonRecord).message) : undefined;
  const output = payload.output && typeof payload.output === "object" ? payload.output as JsonRecord : undefined;
  return { videoId: id, status: text(payload.status) ?? "unknown", progress: typeof payload.progress === "number" ? payload.progress : undefined, createdAt: text(payload.created_at), completedAt: text(payload.completed_at), videoUrl: text(payload.video_url) ?? text(output?.video_url) ?? text(output?.url), error };
}
export async function createVideo(config: MediaConfig, request: VideoRequest, client = new NewApiClient(config)): Promise<VideoTask> {
  const model = request.model ?? config.videoModel;
  const outputDir = request.outputDir ?? config.outputDir;
  let task: VideoTask;
  if (!request.reference) task = normalizeTask(await client.json("/v1/videos", { model, prompt: request.prompt, size: request.size ?? "1280x720", seconds: request.seconds ?? 4 }));
  else {
    const reference = await readReference(request.reference); const form = new FormData();
    const bytes = reference.data.buffer.slice(reference.data.byteOffset, reference.data.byteOffset + reference.data.byteLength) as ArrayBuffer;
    form.append("model", model); form.append("prompt", request.prompt); form.append("size", request.size ?? "1280x720"); form.append("seconds", String(request.seconds ?? 4)); form.append("input_reference", new Blob([bytes], { type: reference.mimeType }), reference.filename);
    task = normalizeTask(await client.multipart("/v1/videos", form));
  }
  const waitSeconds = request.waitSeconds ?? config.videoWaitSeconds;
  if (waitSeconds === 0 || ["completed", "succeeded", "failed", "cancelled", "canceled"].includes(task.status.toLowerCase())) return task;
  return waitForVideo({ ...config, outputDir }, task, client, waitSeconds);
}
export async function getVideoStatus(config: MediaConfig, videoId: string, client = new NewApiClient(config)): Promise<VideoTask> { return normalizeTask(await client.json(`/v1/videos/${encodeURIComponent(videoId)}`, undefined, "GET")); }
function safeOutputPath(config: MediaConfig, outputPath: string): string {
  const target = isAbsolute(outputPath) ? resolve(outputPath) : resolve(config.outputDir, outputPath); const root = resolve(config.outputDir); const pathRelation = relative(root, target);
  if (pathRelation.startsWith("..") || isAbsolute(pathRelation)) throw new Error("output_path must stay inside NEW_API_OUTPUT_DIR"); if (!pathRelation || outputPath.endsWith("/") || outputPath.endsWith("\\")) throw new Error("output_path must be a file path"); return target;
}
export async function downloadVideo(config: MediaConfig, videoId: string, outputPath: string, client = new NewApiClient(config)): Promise<{ filePath: string; contentType: string }> {
  const target = safeOutputPath(config, outputPath); const existing = await stat(target).catch(() => undefined); if (existing?.isDirectory()) throw new Error("output_path must be a file path");
  const result = await client.bytes(`/v1/videos/${encodeURIComponent(videoId)}/content`);
  if (result.contentType === "application/json" && result.text) {
    let parsed: unknown; try { parsed = JSON.parse(result.text); } catch { throw new Error("NewAPI video content response is invalid JSON"); }
    const url = parsed && typeof parsed === "object" ? (parsed as JsonRecord).url : undefined; if (typeof url !== "string") throw new Error("NewAPI video content response has no URL");
    const response = await fetch(url); if (!response.ok) throw new Error(`Video download failed: ${response.status} ${response.statusText}`); const data = new Uint8Array(await response.arrayBuffer());
    await mkdir(dirname(target), { recursive: true, mode: 0o700 }); await writeFile(target, data, { mode: 0o600 }); return { filePath: target, contentType: response.headers.get("content-type") ?? "video/mp4" };
  }
  await mkdir(dirname(target), { recursive: true, mode: 0o700 }); await writeFile(target, result.data, { mode: 0o600 }); return { filePath: target, contentType: result.contentType };
}

function videoExtension(contentType: string): string { const normalized = contentType.split(";", 1)[0]?.toLowerCase(); return normalized === "video/webm" ? ".webm" : normalized === "video/quicktime" ? ".mov" : ".mp4"; }
function delay(milliseconds: number): Promise<void> { return new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds)); }
export async function waitForVideo(config: MediaConfig, initial: VideoTask, client: NewApiClient, waitSeconds: number, sleep: (milliseconds: number) => Promise<void> = delay): Promise<VideoTask> {
  const deadline = Date.now() + waitSeconds * 1000; let task = initial;
  while (Date.now() < deadline) {
    if (["completed", "succeeded"].includes(task.status.toLowerCase())) {
      try { const downloaded = await downloadVideo(config, task.videoId, join("videos", `video-${task.videoId}.mp4`), client); return { ...task, filePath: downloaded.filePath, contentType: downloaded.contentType }; }
      catch (error) { return { ...task, error: error instanceof Error ? error.message : String(error) }; }
    }
    if (["failed", "cancelled", "canceled"].includes(task.status.toLowerCase())) return task;
    await sleep(Math.min(5000, Math.max(100, deadline - Date.now()))); task = await getVideoStatus(config, task.videoId, client);
  }
  return { ...task, timedOut: true, error: `Video generation did not complete within ${waitSeconds} seconds` };
}
