export type ImageSize = "1024x1024" | "1536x1024" | "1024x1536";
export type ImageQuality = "standard" | "hd";
export type ImageStyle = "vivid" | "natural";
export type ImageResponseFormat = "url" | "b64_json";

export type MediaConfig = {
  apiKey: string; baseUrl: string; imageModel: string; videoModel: string; outputDir: string; databasePath: string; timeoutMs: number; videoWaitSeconds: number; imageHostBaseUrl?: string; imageHostUploadTokens: string[];
};
export type ImageRequest = { prompt: string; model?: string; size?: ImageSize; quality?: ImageQuality; style?: ImageStyle; n?: number; responseFormat?: ImageResponseFormat; references?: string[]; outputDir?: string };
export type ImageAsset = { url?: string; filePath?: string; mimeType?: string; error?: string };
export type ImageResult = { model: string; assets: ImageAsset[] };
export type VideoRequest = { prompt: string; model?: string; size?: string; seconds?: number; reference?: string; references?: string[]; waitSeconds?: number; outputDir?: string };
export type VideoTask = { videoId: string; status: string; progress?: number; createdAt?: string; completedAt?: string; videoUrl?: string; filePath?: string; contentType?: string; timedOut?: boolean; error?: string };
export type JsonRecord = Record<string, unknown>;

export type MediaRequestType = "image" | "video" | "download";
export type MediaRequestOperation = "generate" | "edit" | "create" | "status" | "download";
export type MediaHistoryInput = { requestType: MediaRequestType; operation: MediaRequestOperation; model?: string; videoId?: string; status?: string; input: unknown; output?: unknown; filePaths?: string[]; error?: string };
export type MediaHistoryRecord = MediaHistoryInput & { id: number; createdAt: string; updatedAt: string };
export type MediaHistoryFilters = { requestType?: MediaRequestType; status?: string; videoId?: string; limit?: number; offset?: number; includePayload?: boolean };
