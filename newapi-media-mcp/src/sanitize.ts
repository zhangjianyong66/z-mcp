import { createHash } from "node:crypto";
import type { JsonRecord } from "./types.js";

function summarizeDataUrl(value: string): JsonRecord {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(value);
  if (!match) return { value };
  const encoded = match[2].replace(/\s/g, "");
  const data = Buffer.from(encoded, "base64");
  return { type: "base64_reference", mimeType: match[1], bytes: data.byteLength, sha256: createHash("sha256").update(data).digest("hex") };
}

function summarizeBase64(value: string): JsonRecord {
  const data = Buffer.from(value, "base64");
  return { type: "base64_payload", bytes: data.byteLength, sha256: createHash("sha256").update(data).digest("hex") };
}

export function sanitizePayload(value: unknown): unknown {
  if (typeof value === "string") return value.startsWith("data:") ? summarizeDataUrl(value) : value;
  if (Array.isArray(value)) return value.map(sanitizePayload);
  if (!value || typeof value !== "object") return value;
  const output: JsonRecord = {};
  for (const [key, item] of Object.entries(value)) {
    if (/^(api[_-]?key|authorization|x-api-key)$/i.test(key)) output[key] = "[REDACTED]";
    else if (/^b64_json$/i.test(key) && typeof item === "string") output[key] = summarizeBase64(item);
    else output[key] = sanitizePayload(item);
  }
  return output;
}

export function serializePayload(value: unknown): string {
  return JSON.stringify(sanitizePayload(value)) ?? "null";
}
