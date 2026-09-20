import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { MediaHistoryFilters, MediaHistoryInput, MediaHistoryRecord, MediaRequestType } from "./types.js";
import { serializePayload, sanitizePayload } from "./sanitize.js";

type Row = Record<string, unknown>;
export type HistoryStore = {
  create(input: MediaHistoryInput): number;
  update(id: number, patch: Partial<Omit<MediaHistoryInput, "requestType" | "operation" | "input">>): void;
  findLatestByVideoId(videoId: string): MediaHistoryRecord | undefined;
  list(filters: MediaHistoryFilters): MediaHistoryRecord[];
  close?(): void;
};

function jsonOrUndefined(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return value; }
}

function mapRow(row: Row, includePayload: boolean): MediaHistoryRecord {
  const record: MediaHistoryRecord = {
    id: Number(row.id), requestType: row.request_type as MediaRequestType, operation: row.operation as MediaHistoryRecord["operation"], model: typeof row.model === "string" ? row.model : undefined,
    videoId: typeof row.video_id === "string" ? row.video_id : undefined, status: String(row.status), input: includePayload ? jsonOrUndefined(row.input_json) : undefined,
    output: includePayload ? jsonOrUndefined(row.output_json) : undefined, filePaths: jsonOrUndefined(row.file_paths_json) as string[] | undefined,
    error: typeof row.error === "string" ? row.error : undefined, createdAt: String(row.created_at), updatedAt: String(row.updated_at)
  };
  if (!includePayload) { delete record.input; delete record.output; }
  return record;
}

export class SqliteHistoryStore implements HistoryStore {
  private readonly db: DatabaseSync;
  constructor(private readonly databasePath: string, db?: DatabaseSync) {
    this.db = db ?? new DatabaseSync(databasePath);
    this.db.exec(`PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS media_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        request_type TEXT NOT NULL,
        operation TEXT NOT NULL,
        provider TEXT NOT NULL DEFAULT 'newapi',
        model TEXT,
        video_id TEXT,
        status TEXT NOT NULL,
        input_json TEXT NOT NULL,
        output_json TEXT,
        file_paths_json TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_media_requests_updated_at ON media_requests(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_media_requests_type_status ON media_requests(request_type, status);
      CREATE INDEX IF NOT EXISTS idx_media_requests_video_id ON media_requests(video_id);`);
  }

  static async open(databasePath: string): Promise<SqliteHistoryStore> {
    await mkdir(dirname(databasePath), { recursive: true, mode: 0o700 });
    return new SqliteHistoryStore(databasePath);
  }

  create(input: MediaHistoryInput): number {
    const now = new Date().toISOString();
    const result = this.db.prepare(`INSERT INTO media_requests (request_type, operation, model, video_id, status, input_json, output_json, file_paths_json, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(input.requestType, input.operation, input.model ?? null, input.videoId ?? null, input.status ?? "pending", serializePayload(input.input), input.output === undefined ? null : serializePayload(input.output), input.filePaths === undefined ? null : JSON.stringify(input.filePaths), input.error ?? null, now, now);
    return Number(result.lastInsertRowid);
  }

  update(id: number, patch: Partial<Omit<MediaHistoryInput, "requestType" | "operation" | "input">>): void {
    const values: SQLInputValue[] = [];
    const assignments: string[] = [];
    const add = (column: string, value: SQLInputValue) => { assignments.push(`${column} = ?`); values.push(value); };
    if (patch.model !== undefined) add("model", patch.model ?? null); if (patch.videoId !== undefined) add("video_id", patch.videoId ?? null); if (patch.status !== undefined) add("status", patch.status ?? "unknown");
    if (patch.output !== undefined) add("output_json", serializePayload(patch.output)); if (patch.filePaths !== undefined) add("file_paths_json", JSON.stringify(patch.filePaths)); if (patch.error !== undefined) add("error", patch.error ?? null);
    if (!assignments.length) return; add("updated_at", new Date().toISOString()); values.push(id); this.db.prepare(`UPDATE media_requests SET ${assignments.join(", ")} WHERE id = ?`).run(...values);
  }

  findLatestByVideoId(videoId: string): MediaHistoryRecord | undefined {
    const row = this.db.prepare("SELECT * FROM media_requests WHERE video_id = ? ORDER BY updated_at DESC, id DESC LIMIT 1").get(videoId) as Row | undefined;
    return row ? mapRow(row, true) : undefined;
  }

  list(filters: MediaHistoryFilters): MediaHistoryRecord[] {
    const conditions: string[] = []; const values: SQLInputValue[] = [];
    if (filters.requestType) { conditions.push("request_type = ?"); values.push(filters.requestType); }
    if (filters.status) { conditions.push("status = ?"); values.push(filters.status); }
    if (filters.videoId) { conditions.push("video_id = ?"); values.push(filters.videoId); }
    const limit = Math.min(Math.max(filters.limit ?? 20, 1), 100); const offset = Math.max(filters.offset ?? 0, 0);
    values.push(limit, offset); const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
    const rows = this.db.prepare(`SELECT * FROM media_requests${where} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`).all(...values) as Row[];
    return rows.map((row) => mapRow(row, filters.includePayload === true));
  }

  close(): void { this.db.close(); }
}

export function safeHistoryUpdate(store: HistoryStore | undefined, action: () => void): void {
  if (!store) return;
  try { action(); } catch (error) { console.error("newapi-media history write failed", error); }
}

export { sanitizePayload };
