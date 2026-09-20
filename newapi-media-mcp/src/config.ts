import "dotenv/config";
import { tmpdir } from "node:os";
import { isAbsolute, resolve } from "node:path";
import type { MediaConfig } from "./types.js";

type EnvSource = Record<string, string | undefined>;
function env(source: EnvSource, name: string): string | undefined { const value = source[name]?.trim(); return value || undefined; }
function nonNegativeInteger(raw: string | undefined, fallback: number, name: string): number {
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
  return value;
}
function positiveInteger(raw: string | undefined, fallback: number, name: string): number {
  const value = nonNegativeInteger(raw, fallback, name);
  if (value === 0) throw new Error(`${name} must be a positive integer`);
  return value;
}
export function loadConfig(source: EnvSource = process.env): MediaConfig {
  const apiKey = env(source, "NEW_API_KEY");
  if (!apiKey) throw new Error("Missing required environment variable: NEW_API_KEY");
  const baseUrl = (env(source, "NEW_API_BASE_URL") ?? "https://newapi.zhangjianyong.top").replace(/\/+$/, "");
  const output = env(source, "NEW_API_OUTPUT_DIR") ?? `${tmpdir()}/newapi-media`;
  return { apiKey, baseUrl, imageModel: env(source, "NEW_API_IMAGE_MODEL") ?? "gpt-image-2.5", videoModel: env(source, "NEW_API_VIDEO_MODEL") ?? "sora-2", outputDir: isAbsolute(output) ? output : resolve(process.cwd(), output), timeoutMs: positiveInteger(env(source, "NEW_API_TIMEOUT_MS"), 120_000, "NEW_API_TIMEOUT_MS"), videoWaitSeconds: nonNegativeInteger(env(source, "NEW_API_VIDEO_WAIT_SECONDS"), 300, "NEW_API_VIDEO_WAIT_SECONDS") };
}
