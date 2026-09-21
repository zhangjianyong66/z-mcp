import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadConfig } from "./config.js";
import { downloadVideo, createVideo, getVideoStatus } from "./video-service.js";
import { generateImage } from "./image-service.js";
import { SqliteHistoryStore } from "./history-store.js";

function toolError(error: unknown): { content: [{ type: "text"; text: string }]; isError: true } { return { content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }], isError: true }; }
const config = loadConfig();
const history = await SqliteHistoryStore.open(config.databasePath);
const server = new McpServer({ name: "newapi-media-mcp", version: "0.1.0" });
server.tool("generate_image", "通过 OpenAI 兼容的 NewAPI 生成或编辑图片，并自动保存到输出目录。", {
  prompt: z.string().min(1), model: z.string().min(1).optional(), size: z.enum(["1024x1024", "1536x1024", "1024x1536"]).optional(), quality: z.enum(["standard", "hd"]).optional(), style: z.enum(["vivid", "natural"]).optional(), n: z.number().int().min(1).max(10).optional(), response_format: z.enum(["url", "b64_json"]).optional(), references: z.array(z.string().min(1)).max(3).optional(), output_dir: z.string().min(1).optional()
}, async ({ prompt, model, size, quality, style, n, response_format, references, output_dir }) => { try { return { content: [{ type: "text", text: JSON.stringify(await generateImage(config, { prompt, model, size, quality, style, n, responseFormat: response_format, references, outputDir: output_dir }, undefined, history), null, 2) }] }; } catch (error) { return toolError(error); } });
server.tool("generate_video", "通过 OpenAI 兼容的 NewAPI 创建视频并自动等待落盘；可自动上传本地参考图，references 最多包含首帧和尾帧。wait_seconds 为 0 时立即返回任务。", { prompt: z.string().min(1), model: z.string().min(1).optional(), size: z.string().min(1).optional(), seconds: z.number().int().min(1).max(60).optional(), reference: z.string().min(1).optional(), references: z.array(z.string().min(1)).max(2).optional(), wait_seconds: z.number().int().min(0).max(3600).optional(), output_dir: z.string().min(1).optional() }, async ({ prompt, model, size, seconds, reference, references, wait_seconds, output_dir }) => { try { return { content: [{ type: "text", text: JSON.stringify(await createVideo(config, { prompt, model, size, seconds, reference, references, waitSeconds: wait_seconds, outputDir: output_dir }, undefined, history), null, 2) }] }; } catch (error) { return toolError(error); } });
server.tool("get_video_status", "查询 NewAPI 视频任务状态。", { video_id: z.string().min(1) }, async ({ video_id }) => { try { return { content: [{ type: "text", text: JSON.stringify(await getVideoStatus(config, video_id, undefined, history), null, 2) }] }; } catch (error) { return toolError(error); } });
server.tool("download_video", "下载已完成的视频到 NEW_API_OUTPUT_DIR 内的指定路径。", { video_id: z.string().min(1), output_path: z.string().min(1) }, async ({ video_id, output_path }) => { try { return { content: [{ type: "text", text: JSON.stringify(await downloadVideo(config, video_id, output_path, undefined, history), null, 2) }] }; } catch (error) { return toolError(error); } });
server.tool("list_media_requests", "查询本地 SQLite 中的图片和视频请求历史。", { request_type: z.enum(["image", "video", "download"]).optional(), status: z.string().min(1).optional(), video_id: z.string().min(1).optional(), limit: z.number().int().min(1).max(100).optional(), offset: z.number().int().min(0).optional(), include_payload: z.boolean().optional() }, async ({ request_type, status, video_id, limit, offset, include_payload }) => { try { return { content: [{ type: "text", text: JSON.stringify({ items: history.list({ requestType: request_type, status, videoId: video_id, limit, offset, includePayload: include_payload }) }, null, 2) }] }; } catch (error) { return toolError(error); } });
await server.connect(new StdioServerTransport());
