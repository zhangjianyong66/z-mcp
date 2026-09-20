import test from "node:test";
import assert from "node:assert/strict";
import { SqliteHistoryStore } from "../src/history-store.js";

test("stores sanitized payloads and filters media history", () => {
  const store = new SqliteHistoryStore(":memory:");
  const id = store.create({ requestType: "image", operation: "generate", model: "image-model", status: "pending", input: { prompt: "portrait", api_key: "secret", reference: "data:image/png;base64,AQID" } });
  store.update(id, { status: "completed", output: { url: "https://cdn.test/image.png" }, filePaths: ["/home/test/.newapi-media/images/image.png"] });
  const [summary] = store.list({ requestType: "image" });
  assert.equal(summary?.status, "completed");
  assert.equal(summary?.input, undefined);
  assert.deepEqual(summary?.filePaths, ["/home/test/.newapi-media/images/image.png"]);
  const [full] = store.list({ includePayload: true });
  assert.equal((full?.input as { api_key: string }).api_key, "[REDACTED]");
  assert.deepEqual((full?.input as { reference: object }).reference, { type: "base64_reference", mimeType: "image/png", bytes: 3, sha256: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81" });
  store.close();
});

test("updates the latest video record by video id", () => {
  const store = new SqliteHistoryStore(":memory:");
  const id = store.create({ requestType: "video", operation: "create", videoId: "vid_1", status: "queued", input: { prompt: "waves" } });
  const record = store.findLatestByVideoId("vid_1");
  assert.equal(record?.id, id);
  store.update(id, { status: "completed", output: { status: "completed" } });
  assert.equal(store.list({ status: "completed", videoId: "vid_1" }).length, 1);
  store.close();
});
