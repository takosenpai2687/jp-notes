import { getDatabase } from "@netlify/database";
import type { QueryResultRow } from "pg";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { attemptSchema } from "./models.ts";
import type { Attempt, NoteRead, Progress, User } from "./models.ts";
import { vocabularyAttemptSchema } from "./vocabulary-models.ts";
import type { VocabularyAttempt } from "./vocabulary-models.ts";
import { examAttemptSchema } from "./exam-models.ts";
import type { ExamAttempt } from "./exam-models.ts";
import { estimateRecordSchema } from "./estimate-models.ts";
import type { EstimateRecord } from "./estimate-models.ts";

export interface DatabaseClient {
  query<Row extends QueryResultRow = QueryResultRow>(sql: string, values?: unknown[]): Promise<{ rows: Row[] }>;
}
interface DatabasePool extends DatabaseClient {
  connect(): Promise<DatabaseClient & { release(): void }>;
  end(): Promise<void>;
}
let connection: { pool: DatabasePool } | undefined;
export function database() {
  connection ??= { pool: getDatabase().pool };
  return connection;
}

function deriveKey(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, (error, key) => error ? reject(error) : resolve(key));
  });
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await deriveKey(password, salt)).toString("hex")}`;
}
export async function verifyPassword(password: string, encoded: string) {
  const [salt, hash] = encoded.split(":");
  const key = await deriveKey(password, salt);
  const expected = Buffer.from(hash, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
}
export const usernameKey = (name: string) => name.normalize("NFC").toLocaleLowerCase("en-US");

export async function findUser(name: string) {
  const { rows } = await database().pool.query<{ id: string; username: string; password_hash: string }>(
    "SELECT id, username, password_hash FROM users WHERE username_key = $1", [usernameKey(name)],
  );
  return rows[0];
}
export async function insertUser(username: string, passwordHash: string): Promise<User | null> {
  const user = { id: randomUUID(), username };
  const { rows } = await database().pool.query<User>(
    `INSERT INTO users (id, username, username_key, password_hash, created_at) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (username_key) DO NOTHING RETURNING id, username`,
    [user.id, user.username, usernameKey(username), passwordHash, new Date().toISOString()],
  );
  return rows[0] ?? null;
}

const digestToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const sessionSeconds = 60 * 60 * 24 * 30;
export async function createSession(userId: string) {
  const pool = database().pool;
  await pool.query("DELETE FROM sessions WHERE expires_at < $1", [Date.now()]);
  const token = randomBytes(32).toString("hex");
  await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)",
    [digestToken(token), userId, Date.now() + sessionSeconds * 1000]);
  return token;
}
export async function sessionUser(token: string): Promise<User | null> {
  const { rows } = await database().pool.query<User>(`
    SELECT users.id, users.username FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = $1 AND sessions.expires_at > $2
  `, [digestToken(token), Date.now()]);
  return rows[0] ?? null;
}
export async function deleteSession(token: string) {
  await database().pool.query("DELETE FROM sessions WHERE token_hash = $1", [digestToken(token)]);
}

export async function consumeAuthLimit(key: string) {
  const pool = database().pool;
  const now = Date.now();
  await pool.query("DELETE FROM auth_limits WHERE reset_at < $1", [now]);
  const { rows } = await pool.query<{ count: number }>(`
    INSERT INTO auth_limits(key, count, reset_at) VALUES ($1, 1, $2)
    ON CONFLICT(key) DO UPDATE SET
      count = CASE WHEN auth_limits.reset_at <= $3 THEN 1 ELSE auth_limits.count + 1 END,
      reset_at = CASE WHEN auth_limits.reset_at <= $3 THEN EXCLUDED.reset_at ELSE auth_limits.reset_at END
    RETURNING count
  `, [key, now + 15 * 60 * 1000, now]);
  if (!rows[0]) throw new Error("Authentication rate limit was not recorded.");
  return rows[0].count <= 10;
}
export async function clearAuthLimit(key: string) {
  await database().pool.query("DELETE FROM auth_limits WHERE key = $1", [key]);
}

export async function saveAttempt(userId: string, attempt: Attempt, client: DatabaseClient = database().pool) {
  await client.query(`INSERT INTO attempts (user_id, id, completed_at, payload) VALUES ($1, $2, $3, $4)
    ON CONFLICT (user_id, id) DO NOTHING`, [userId, attempt.id, attempt.completedAt, JSON.stringify(attempt)]);
  const { rows } = await client.query<{ payload: string }>(
    "SELECT payload FROM attempts WHERE user_id = $1 AND id = $2", [userId, attempt.id],
  );
  const saved = rows[0];
  if (!saved) throw new Error("Saved attempt could not be read back.");
  return attemptSchema.parse(JSON.parse(saved.payload));
}
export async function saveRead(userId: string, read: NoteRead, client: DatabaseClient = database().pool): Promise<NoteRead> {
  const { rows } = await client.query<{ note_id: string; read_at: string }>(`
    INSERT INTO note_reads (user_id, note_id, read_at) VALUES ($1, $2, $3)
    ON CONFLICT(user_id, note_id) DO UPDATE SET read_at = GREATEST(note_reads.read_at, EXCLUDED.read_at)
    RETURNING note_id, read_at
  `, [userId, read.noteId, read.readAt]);
  if (!rows[0]) throw new Error("Saved reading record could not be read back.");
  return { noteId: rows[0].note_id, readAt: rows[0].read_at };
}

export async function saveVocabularyAttempt(userId: string, attempt: VocabularyAttempt, client: DatabaseClient = database().pool) {
  await client.query(`INSERT INTO vocabulary_attempts (user_id, id, completed_at, payload) VALUES ($1, $2, $3, $4)
    ON CONFLICT (user_id, id) DO NOTHING`, [userId, attempt.id, attempt.completedAt, JSON.stringify(attempt)]);
  const { rows } = await client.query<{ payload: string }>(
    "SELECT payload FROM vocabulary_attempts WHERE user_id = $1 AND id = $2", [userId, attempt.id],
  );
  if (!rows[0]) throw new Error("Saved vocabulary attempt could not be read back.");
  return vocabularyAttemptSchema.parse(JSON.parse(rows[0].payload));
}
export async function saveExamAttempt(userId: string, attempt: ExamAttempt, client: DatabaseClient = database().pool) {
  await client.query(`INSERT INTO exam_attempts (user_id, id, completed_at, payload) VALUES ($1, $2, $3, $4)
    ON CONFLICT (user_id, id) DO NOTHING`, [userId, attempt.id, attempt.completedAt, JSON.stringify(attempt)]);
  const { rows } = await client.query<{ payload: string }>(
    "SELECT payload FROM exam_attempts WHERE user_id = $1 AND id = $2", [userId, attempt.id],
  );
  if (!rows[0]) throw new Error("Saved exam attempt could not be read back.");
  return examAttemptSchema.parse(JSON.parse(rows[0].payload));
}
// One record per answer key; an older write never replaces a newer one. Returns what is stored afterwards.
export async function saveEstimateRecord(userId: string, record: EstimateRecord, client: DatabaseClient = database().pool) {
  await client.query(`INSERT INTO estimate_records (user_id, key_id, updated_at, payload) VALUES ($1, $2, $3, $4)
    ON CONFLICT (user_id, key_id) DO UPDATE SET updated_at = EXCLUDED.updated_at, payload = EXCLUDED.payload
    WHERE EXCLUDED.updated_at > estimate_records.updated_at`,
  [userId, record.keyId, record.updatedAt, JSON.stringify(record)]);
  const { rows } = await client.query<{ payload: string }>(
    "SELECT payload FROM estimate_records WHERE user_id = $1 AND key_id = $2", [userId, record.keyId],
  );
  if (!rows[0]) throw new Error("Saved estimate record could not be read back.");
  return estimateRecordSchema.parse(JSON.parse(rows[0].payload));
}
export async function loadProgress(userId: string, client: DatabaseClient = database().pool): Promise<Progress> {
  const [attempts, reads, vocabulary, exams, estimates] = await Promise.all([
    client.query<{ payload: string }>("SELECT payload FROM attempts WHERE user_id = $1 ORDER BY completed_at DESC", [userId]),
    client.query<{ note_id: string; read_at: string }>("SELECT note_id, read_at FROM note_reads WHERE user_id = $1 ORDER BY read_at DESC", [userId]),
    client.query<{ payload: string }>("SELECT payload FROM vocabulary_attempts WHERE user_id = $1 ORDER BY completed_at DESC", [userId]),
    client.query<{ payload: string }>("SELECT payload FROM exam_attempts WHERE user_id = $1 ORDER BY completed_at DESC", [userId]),
    client.query<{ payload: string }>("SELECT payload FROM estimate_records WHERE user_id = $1 ORDER BY updated_at DESC", [userId]),
  ]);
  return {
    attempts: attempts.rows.map((row) => attemptSchema.parse(JSON.parse(row.payload))),
    reads: reads.rows.map((row) => ({ noteId: row.note_id, readAt: row.read_at })),
    vocabularyAttempts: vocabulary.rows.map((row) => vocabularyAttemptSchema.parse(JSON.parse(row.payload))),
    examAttempts: exams.rows.map((row) => examAttemptSchema.parse(JSON.parse(row.payload))),
    estimates: estimates.rows.map((row) => estimateRecordSchema.parse(JSON.parse(row.payload))),
  };
}
export async function transaction<T>(job: (client: DatabaseClient) => Promise<T>): Promise<T> {
  const client = await database().pool.connect();
  try {
    await client.query("BEGIN");
    const value = await job(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    try { await client.query("ROLLBACK"); }
    catch (rollbackError) { throw new AggregateError([error, rollbackError], "Database transaction and rollback failed."); }
    throw error;
  } finally {
    client.release();
  }
}
