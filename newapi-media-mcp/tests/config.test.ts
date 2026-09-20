import test from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.js";

test("loads NewAPI defaults", () => {
  const config = loadConfig({ NEW_API_KEY: "secret" });
  assert.equal(config.baseUrl, "https://newapi.zhangjianyong.top");
  assert.equal(config.imageModel, "gpt-image-2.5");
  assert.equal(config.videoModel, "sora-2");
  assert.equal(config.videoWaitSeconds, 300);
  assert.match(config.outputDir, /\/newapi-media$/);
});
test("requires API key", () => assert.throws(() => loadConfig({}), /NEW_API_KEY/));
