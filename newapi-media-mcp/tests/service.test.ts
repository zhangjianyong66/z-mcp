import test from "node:test";
import assert from "node:assert/strict";
import { generateImage } from "../src/image-service.js";
import { createVideo } from "../src/video-service.js";
import { downloadVideo } from "../src/video-service.js";
import type { MediaConfig } from "../src/types.js";

const config: MediaConfig = { apiKey: "test", baseUrl: "https://newapi.test", imageModel: "image-default", videoModel: "video-default", outputDir: "/tmp/newapi-media-test", timeoutMs: 1000 };
class FakeClient {
  paths: string[] = [];
  async json(path: string): Promise<Record<string, unknown>> { this.paths.push(path); return path.includes("images") ? { data: [{ url: "https://cdn.test/image.png" }] } : { id: "vid_1", status: "queued" }; }
  async multipart(path: string): Promise<Record<string, unknown>> { this.paths.push(path); return { data: [{ url: "https://cdn.test/edit.png" }] }; }
}
test("uses image generations without references", async () => {
  const client = new FakeClient(); const result = await generateImage(config, { prompt: "sunrise" }, client as never);
  assert.deepEqual(result.assets, [{ url: "https://cdn.test/image.png" }]); assert.deepEqual(client.paths, ["/v1/images/generations"]);
});
test("creates video asynchronously", async () => {
  const client = new FakeClient(); const result = await createVideo(config, { prompt: "waves" }, client as never);
  assert.equal(result.videoId, "vid_1"); assert.equal(result.status, "queued"); assert.deepEqual(client.paths, ["/v1/videos"]);
});
test("rejects download paths outside the output directory", async () => {
  const client = new FakeClient();
  await assert.rejects(() => downloadVideo(config, "vid_1", "../outside.mp4", client as never), /inside NEW_API_OUTPUT_DIR/);
});
