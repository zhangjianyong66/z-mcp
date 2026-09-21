import test from "node:test";
import assert from "node:assert/strict";
import { generateImage } from "../src/image-service.js";
import { createVideo, waitForVideo } from "../src/video-service.js";
import { downloadVideo } from "../src/video-service.js";
import type { MediaConfig } from "../src/types.js";

const config: MediaConfig = { apiKey: "test", baseUrl: "https://newapi.test", imageModel: "image-default", videoModel: "video-default", outputDir: "/tmp/newapi-media-test", timeoutMs: 1000, videoWaitSeconds: 300, imageHostUploadTokens: [] };
class FakeClient {
  paths: string[] = [];
  async json(path: string): Promise<Record<string, unknown>> { this.paths.push(path); return path.includes("images") ? { data: [{ url: "https://cdn.test/image.png" }] } : { id: "vid_1", status: "queued" }; }
  async multipart(path: string): Promise<Record<string, unknown>> { this.paths.push(path); return { data: [{ url: "https://cdn.test/edit.png" }] }; }
}
test("uses image generations without references", async () => {
  const client = new FakeClient(); const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("image-data", { status: 200, headers: { "content-type": "image/png" } });
  try {
    const result = await generateImage(config, { prompt: "sunrise" }, client as never);
    assert.equal(result.assets[0]?.url, "https://cdn.test/image.png"); assert.match(result.assets[0]?.filePath ?? "", /images\/image-.*\.png$/); assert.deepEqual(client.paths, ["/v1/images/generations"]);
  } finally { globalThis.fetch = originalFetch; }
});
test("creates video asynchronously", async () => {
  const client = new FakeClient(); const result = await createVideo(config, { prompt: "waves", waitSeconds: 0 }, client as never);
  assert.equal(result.videoId, "vid_1"); assert.equal(result.status, "queued"); assert.deepEqual(client.paths, ["/v1/videos"]);
});
test("uploads video references to image host and submits returned URLs", async () => {
  const calls: Array<{ path: string; body?: Record<string, unknown> }> = [];
  const client = { json: async (path: string, body?: Record<string, unknown>) => { calls.push({ path, body }); return { id: "vid_upload", status: "queued" }; } };
  const originalFetch = globalThis.fetch;
  const uploadResponses = [new Response(JSON.stringify({ items: [{ url: "https://image.example.test/media/newapi-media/start.png" }, { url: "https://image.example.test/media/newapi-media/end.png" }] }), { status: 201, headers: { "content-type": "application/json" } })];
  globalThis.fetch = async () => uploadResponses.shift() ?? new Response("unexpected", { status: 500 });
  try {
    const result = await createVideo({ ...config, imageHostBaseUrl: "https://image.example.test", imageHostUploadTokens: ["backup"] }, { prompt: "walk", references: ["data:image/png;base64,AQID", "data:image/png;base64,BAUG"], waitSeconds: 0 }, client as never);
    assert.equal(result.videoId, "vid_upload");
    assert.equal(calls[0]?.body?.input_reference instanceof Array, true);
    assert.deepEqual(calls[0]?.body?.input_reference, ["https://image.example.test/media/newapi-media/start.png", "https://image.example.test/media/newapi-media/end.png"]);
  } finally { globalThis.fetch = originalFetch; }
});
test("does not submit video when image host upload fails", async () => {
  let videoCalls = 0;
  const client = { json: async () => { videoCalls += 1; return { id: "unexpected", status: "queued" }; } };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("unauthorized", { status: 401 });
  try {
    await assert.rejects(() => createVideo({ ...config, imageHostBaseUrl: "https://image.example.test", imageHostUploadTokens: ["current", "backup"] }, { prompt: "walk", reference: "data:image/png;base64,AQID", waitSeconds: 0 }, client as never), /all configured tokens/);
    assert.equal(videoCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});
test("rejects download paths outside the output directory", async () => {
  const client = new FakeClient();
  await assert.rejects(() => downloadVideo(config, "vid_1", "../outside.mp4", client as never), /inside NEW_API_OUTPUT_DIR/);
});
test("polls a completed video and saves it automatically", async () => {
  const client = {
    json: async (path: string) => path.includes("/v1/videos/") ? { id: "vid_2", status: "completed" } : { id: "vid_2", status: "queued" },
    bytes: async () => ({ contentType: "video/mp4", data: new Uint8Array([1, 2, 3]) })
  };
  const result = await waitForVideo(config, { videoId: "vid_2", status: "queued" }, client as never, 2, async () => undefined);
  assert.equal(result.status, "completed");
  assert.match(result.filePath ?? "", /videos\/video-vid_2\.mp4$/);
});
test("uses a per-call image output directory", async () => {
  const client = new FakeClient(); const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("image-data", { status: 200, headers: { "content-type": "image/png" } });
  try {
    const result = await generateImage(config, { prompt: "sunrise", outputDir: "/tmp/newapi-media-custom" }, client as never);
    assert.match(result.assets[0]?.filePath ?? "", /^\/tmp\/newapi-media-custom\/images\//);
  } finally { globalThis.fetch = originalFetch; }
});
