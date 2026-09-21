import test from "node:test";
import assert from "node:assert/strict";
import { homedir } from "node:os";
import { loadConfig } from "../src/config.js";

test("loads NewAPI defaults", () => {
  const config = loadConfig({ NEW_API_KEY: "secret" });
  assert.equal(config.baseUrl, "https://newapi.zhangjianyong.top");
  assert.equal(config.imageModel, "gpt-image-2.5");
  assert.equal(config.videoModel, "sora-2");
  assert.equal(config.videoWaitSeconds, 300);
  assert.equal(config.outputDir, `${homedir()}/.newapi-media`);
  assert.equal(config.databasePath, `${homedir()}/.newapi-media/media.sqlite`);
});
test("requires API key", () => assert.throws(() => loadConfig({}), /NEW_API_KEY/));
test("expands home in an explicit output directory", () => {
  const config = loadConfig({ NEW_API_KEY: "secret", NEW_API_OUTPUT_DIR: "~/project/tmp/custom-media" });
  assert.equal(config.outputDir, `${homedir()}/project/tmp/custom-media`);
});
test("loads image host token rotation settings", () => {
  const config = loadConfig({ NEW_API_KEY: "secret", IMAGE_HOST_BASE_URL: "https://image.example.test/", IMAGE_HOST_UPLOAD_TOKENS: " current, backup " });
  assert.equal(config.imageHostBaseUrl, "https://image.example.test");
  assert.deepEqual(config.imageHostUploadTokens, ["current", "backup"]);
});
test("requires image host settings as a pair", () => {
  assert.throws(() => loadConfig({ NEW_API_KEY: "secret", IMAGE_HOST_BASE_URL: "https://image.example.test" }), /IMAGE_HOST_UPLOAD_TOKENS/);
  assert.throws(() => loadConfig({ NEW_API_KEY: "secret", IMAGE_HOST_UPLOAD_TOKENS: "token" }), /IMAGE_HOST_BASE_URL/);
});
