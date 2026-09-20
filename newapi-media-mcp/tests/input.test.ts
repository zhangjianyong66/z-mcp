import test from "node:test";
import assert from "node:assert/strict";
import { readReference } from "../src/input.js";

test("parses image data URL", async () => {
  const result = await readReference("data:image/png;base64,Zm9v");
  assert.equal(result.mimeType, "image/png");
  assert.equal(result.data.toString(), "foo");
});
test("rejects remote references", async () => {
  await assert.rejects(() => readReference("https://example.com/a.png"), /Remote reference/);
});
