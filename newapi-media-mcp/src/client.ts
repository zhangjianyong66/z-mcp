import type { JsonRecord, MediaConfig } from "./types.js";

export class NewApiError extends Error {
  constructor(message: string, public readonly status?: number) { super(message); this.name = "NewApiError"; }
}
export class NewApiClient {
  constructor(private readonly config: MediaConfig, private readonly fetchImpl: typeof fetch = fetch) {}
  private async request(path: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const headers = new Headers(init.headers); headers.set("Authorization", `Bearer ${this.config.apiKey}`);
      const response = await this.fetchImpl(`${this.config.baseUrl}${path}`, { ...init, headers, signal: controller.signal });
      if (!response.ok) { const body = await response.text().catch(() => ""); throw new NewApiError(`NewAPI request failed (${response.status}): ${body.slice(0, 500)}`, response.status); }
      return response;
    } catch (error) {
      if (error instanceof NewApiError) throw error;
      if (error instanceof Error && error.name === "AbortError") throw new NewApiError("NewAPI request timed out");
      throw new NewApiError(`NewAPI request failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally { clearTimeout(timer); }
  }
  async json(path: string, body?: JsonRecord, method = "POST"): Promise<JsonRecord> {
    const response = await this.request(path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    let parsed: unknown; try { parsed = await response.json(); } catch (error) { throw new NewApiError(`NewAPI returned invalid JSON: ${error instanceof Error ? error.message : String(error)}`); }
    if (!parsed || typeof parsed !== "object") throw new NewApiError("NewAPI returned an invalid JSON object"); return parsed as JsonRecord;
  }
  async multipart(path: string, form: FormData): Promise<JsonRecord> {
    const response = await this.request(path, { method: "POST", body: form });
    let parsed: unknown; try { parsed = await response.json(); } catch (error) { throw new NewApiError(`NewAPI returned invalid JSON: ${error instanceof Error ? error.message : String(error)}`); }
    if (!parsed || typeof parsed !== "object") throw new NewApiError("NewAPI returned an invalid JSON object"); return parsed as JsonRecord;
  }
  async bytes(path: string): Promise<{ contentType: string; data: Uint8Array; text?: string }> {
    const response = await this.request(path, { method: "GET" });
    const contentType = response.headers.get("content-type")?.split(";", 1)[0]?.trim() ?? "application/octet-stream";
    const data = new Uint8Array(await response.arrayBuffer());
    return { contentType, data, text: contentType === "application/json" ? new TextDecoder().decode(data) : undefined };
  }
}
