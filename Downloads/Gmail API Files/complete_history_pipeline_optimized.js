#!/usr/bin/env node
/**
 * OPTIMIZED Complete Gmail History Pipeline (2023-2026)
 *
 * Fetching stage: global rate limiter, adaptive throttling, NDJSON streaming,
 * partial-response fields, rolling RPS display.
 *
 * Environment Variables:
 *   - SERVICE_ACCOUNT_USER_EMAIL (comma-separated list)
 *   - DB_URL
 *   - GMAIL_RPS          (initial requests/sec, default 10)
 *   - GMAIL_MAX_RPS      (ceiling after ramp-up, default 25)
 *   - GMAIL_MIN_RPS      (floor after throttle, default 2)
 *   - GMAIL_WORKERS      (concurrent fetch workers, default 15)
 *   - GMAIL_MAX_RETRIES   (default 5)
 *   - GMAIL_BASE_BACKOFF_MS (default 1000)
 *   - BATCH_SIZE          (processing batch size, default 1000)
 *
 * Usage:
 *   node complete_history_pipeline_optimized.js [--skip-fetch] [--skip-import] [--mailbox=email]
 */

import fs from "fs/promises";
import fsSync from "fs";
import { createWriteStream, createReadStream } from "fs";
import path from "path";
import { google } from "googleapis";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import pg from "pg";
import readline from "readline";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================================
// CONFIGURATION
// ============================================================================

const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];
const CREDENTIALS_PATH = path.join(__dirname, "service_account.json");

// ── Fetch-stage tunables ────────────────────────────────────────────────────
const GMAIL_RPS = parseFloat(process.env.GMAIL_RPS || "10");
const GMAIL_MAX_RPS = parseFloat(process.env.GMAIL_MAX_RPS || "25");
const GMAIL_MIN_RPS = parseFloat(process.env.GMAIL_MIN_RPS || "2");
const WORKERS = parseInt(process.env.GMAIL_WORKERS || "15", 10);
const MAX_GMAIL_RETRIES = parseInt(process.env.GMAIL_MAX_RETRIES || "5", 10);
const BASE_BACKOFF_MS = parseInt(process.env.GMAIL_BASE_BACKOFF_MS || "1000", 10);

// ── Processing tunables ─────────────────────────────────────────────────────
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE || "1000", 10);

const FETCH_FROM_DATE = process.env.FETCH_FROM_DATE || "2026-02-16";
const FETCH_UNTIL_DATE = process.env.FETCH_UNTIL_DATE || "2026-03-02";

const DATA_DIR = path.join(__dirname, "data");
const SQL_DIR = path.join(__dirname, "sql");

const SERVICE_ACCOUNT_USER_EMAILS = (process.env.SERVICE_ACCOUNT_USER_EMAIL || "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

const DB_URL = process.env.DB_URL || "";

// Parse command-line args
const args = process.argv.slice(2);
const skipFetch = args.includes("--skip-fetch");
const skipImport = args.includes("--skip-import");
const mailboxArg = args.find((a) => a.startsWith("--mailbox="));
const mailboxFilter = mailboxArg ? mailboxArg.split("=")[1] : null;

// Gmail partial-response field masks (skip labelIds, historyId, sizeEstimate…)
const LIST_FIELDS = "messages(id),nextPageToken,resultSizeEstimate";
const GET_FIELDS = "id,threadId,snippet,payload";

// Pre-compiled regexes for processing pipeline
const UNICODE_CLEANUP_REGEX = /[\u2028\u2029\u200B\u200C\u200D\uFEFF\u200E\u200F]/g;
const EMAIL_REGEX = /^(?:([^<]+?)\s*<)?([^<>@\s]+@[^<>@\s]+)>?$/;
const REPLY_PREFIX_REGEX = /^re:\s*/i;
const FORWARD_PREFIX_REGEX = /^(fwd?|fw):\s*/i;
const SUBJECT_PREFIX_REGEX = /^(re|fwd?|fw):\s*/i;
const HTML_ENTITY_REGEX = /&#39;|&quot;|&amp;|&lt;|&gt;|&nbsp;/g;
const NEWLINE_REGEX = /\r\n|\r/g;
const MULTI_NEWLINE_REGEX = /\n{3,}/g;
const LINK_REGEX = /<a\s+href/gi;
const IMG_REGEX = /<img/gi;

const HTML_ENTITIES = {
  "&#39;": "'",
  "&quot;": '"',
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&nbsp;": " ",
};

// ============================================================================
// UTILITIES
// ============================================================================

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const shouldRetryGmailError = (err) => {
  const message = err?.message?.toLowerCase() || "";
  const status = err?.code || err?.response?.status;
  if (status === 429 || status === 503) return true;
  if (status === 403 && /rate limit|quota|user rate limit/i.test(message)) return true;
  if (status === 412 || /precondition check failed/i.test(message)) return true;
  if (/quota exceeded|rate limit/i.test(message)) return true;
  return false;
};

const safeDirName = (email) =>
  String(email || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._-]/g, "_")
    .replace(/@/g, "_at_");

const prefixId = (mailbox, id) => `${mailbox}:${id}`;

// ============================================================================
// RATE LIMITER  (leaky-bucket, serialised acquire queue)
// ============================================================================

class RateLimiter {
  constructor(rps) {
    this._rps = rps;
    this._minInterval = 1000 / rps;
    this._lastRelease = 0;
    this._queue = [];
    this._draining = false;
  }

  get rps() {
    return this._rps;
  }

  setRate(rps) {
    this._rps = rps;
    this._minInterval = 1000 / rps;
  }

  /** Returns a promise that resolves when the caller may fire a request. */
  acquire() {
    return new Promise((resolve) => {
      this._queue.push(resolve);
      if (!this._draining) this._drain();
    });
  }

  async _drain() {
    this._draining = true;
    while (this._queue.length > 0) {
      const now = Date.now();
      const elapsed = now - this._lastRelease;
      if (this._lastRelease > 0 && elapsed < this._minInterval) {
        await sleep(this._minInterval - elapsed);
      }
      this._lastRelease = Date.now();
      const resolve = this._queue.shift();
      resolve();
    }
    this._draining = false;
  }
}

// ============================================================================
// ADAPTIVE THROTTLER
// ============================================================================

class AdaptiveThrottler {
  constructor(rateLimiter, { initialRps, maxRps, minRps }) {
    this.rl = rateLimiter;
    this.currentRps = initialRps;
    this.maxRps = maxRps;
    this.minRps = minRps;
    this.streak = 0;
    this.rampThreshold = 200;   // successes before ramp
    this.throttleCount = 0;
    this.rampCount = 0;
  }

  onSuccess() {
    this.streak++;
    if (this.streak >= this.rampThreshold) {
      const prev = this.currentRps;
      this.currentRps = Math.min(this.maxRps, +(this.currentRps * 1.20).toFixed(2));
      if (this.currentRps !== prev) {
        this.rl.setRate(this.currentRps);
        this.rampCount++;
        console.log(
          `   📈 Throttle ramp #${this.rampCount}: ${prev.toFixed(1)} → ${this.currentRps.toFixed(1)} rps  (after ${this.streak} ok)`
        );
      }
      this.streak = 0;
    }
  }

  onThrottle(statusCode) {
    this.streak = 0;
    const prev = this.currentRps;
    this.currentRps = Math.max(this.minRps, +(this.currentRps * 0.5).toFixed(2));
    this.rl.setRate(this.currentRps);
    this.throttleCount++;
    console.log(
      `   🔻 Throttle #${this.throttleCount}: ${prev.toFixed(1)} → ${this.currentRps.toFixed(1)} rps  (HTTP ${statusCode})`
    );
  }

  summary() {
    return `final ${this.currentRps.toFixed(1)} rps, ${this.throttleCount} throttles, ${this.rampCount} ramps`;
  }
}

// ============================================================================
// PROGRESS TRACKER  (rolling-window RPS + ETA)
// ============================================================================

class ProgressTracker {
  constructor(total, label = "Progress") {
    this.total = total;
    this.done = 0;
    this.errors = 0;
    this.retries = 0;
    this.label = label;
    this.startTime = Date.now();
    this.lastPrint = 0;
    // circular buffer for rolling RPS (5-second window)
    this._timestamps = [];
    this._windowMs = 5000;
  }

  tick() {
    this.done++;
    const now = Date.now();
    this._timestamps.push(now);

    // Trim outside window
    const cutoff = now - this._windowMs;
    while (this._timestamps.length > 0 && this._timestamps[0] < cutoff) {
      this._timestamps.shift();
    }

    // Print every 2 s or on final tick
    if (now - this.lastPrint >= 2000 || this.done === this.total) {
      this.lastPrint = now;
      const pct = ((this.done / this.total) * 100).toFixed(1);
      const elapsed = ((now - this.startTime) / 1000).toFixed(1);
      const rollingRps = (this._timestamps.length / (this._windowMs / 1000)).toFixed(1);
      const avgRps = this.done / ((now - this.startTime) / 1000);
      const remaining = this.total - this.done;
      const eta = avgRps > 0 ? (remaining / avgRps).toFixed(0) : "∞";
      console.log(
        `   ⏳ ${this.label}: ${this.done}/${this.total} (${pct}%)  ` +
        `${rollingRps} rps (recent)  ` +
        `${elapsed}s elapsed  ETA ${eta}s  ` +
        `${this.errors ? `[${this.errors} err] ` : ""}` +
        `${this.retries ? `[${this.retries} retry]` : ""}`
      );
    }
  }

  recordError() {
    this.errors++;
  }

  recordRetry() {
    this.retries++;
  }

  complete() {
    const dur = ((Date.now() - this.startTime) / 1000).toFixed(2);
    const avg = (this.done / ((Date.now() - this.startTime) / 1000)).toFixed(1);
    console.log(
      `   ✅ ${this.label}: ${this.done} done in ${dur}s (avg ${avg} rps` +
      `${this.errors ? `, ${this.errors} errors` : ""}` +
      `${this.retries ? `, ${this.retries} retries` : ""})`
    );
  }
}

// ============================================================================
// SERVICE ACCOUNT AUTH
// ============================================================================

let cachedCredentials = null;

function loadServiceAccountCredentials() {
  if (cachedCredentials) return cachedCredentials;
  try {
    const raw = fsSync.readFileSync(CREDENTIALS_PATH, "utf8");
    cachedCredentials = JSON.parse(raw);
    return cachedCredentials;
  } catch (e) {
    throw new Error(`Failed to read/parse service_account.json: ${e.message}`);
  }
}

async function authorizeAs(subjectEmail) {
  const credentials = loadServiceAccountCredentials();
  if (credentials.type !== "service_account") {
    throw new Error("Only service account auth is supported.");
  }
  if (!subjectEmail) {
    throw new Error("Missing subject email for impersonation.");
  }

  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: SCOPES,
    subject: subjectEmail,
  });

  await auth.authorize();
  return auth;
}

// ============================================================================
// GMAIL FETCHING  (optimised)
// ============================================================================

async function fetchMessageIds(gmail, rateLimiter, throttler, fromDate, untilDate) {
  const query = `after:${fromDate} before:${untilDate} -in:spam -in:trash`;
  const ids = [];
  let pageToken = null;
  let page = 0;

  do {
    page++;
    await rateLimiter.acquire();

    const res = await (async () => {
      for (let attempt = 0; attempt < MAX_GMAIL_RETRIES; attempt++) {
        try {
          const r = await gmail.users.messages.list({
            userId: "me",
            q: query,
            maxResults: 500,
            pageToken: pageToken || undefined,
            fields: LIST_FIELDS,
          });
          throttler.onSuccess();
          return r;
        } catch (err) {
          const status = err?.code || err?.response?.status;
          if (shouldRetryGmailError(err) && attempt < MAX_GMAIL_RETRIES - 1) {
            if (status === 429 || status === 503) throttler.onThrottle(status);
            const delay = BASE_BACKOFF_MS * Math.pow(2, attempt) + Math.random() * 500;
            console.log(
              `   ⚠️  list() retry ${attempt + 1}/${MAX_GMAIL_RETRIES}  HTTP ${status}  wait ${delay.toFixed(0)}ms`
            );
            await sleep(delay);
            await rateLimiter.acquire();
            continue;
          }
          throw err;
        }
      }
    })();

    const batch = res.data.messages || [];
    ids.push(...batch);
    const est = res.data.resultSizeEstimate ?? "?";
    console.log(`   📄 page ${page}: +${batch.length} IDs  (total ${ids.length}, Gmail est ≈${est})`);
    pageToken = res.data.nextPageToken;
  } while (pageToken);

  return ids;
}

async function fetchFullMessage(gmail, id, throttler, progress, attempt = 0) {
  try {
    const res = await gmail.users.messages.get({
      userId: "me",
      id,
      format: "full",
      fields: GET_FIELDS,
    });
    throttler.onSuccess();
    return res.data;
  } catch (err) {
    const status = err?.code || err?.response?.status;
    if (shouldRetryGmailError(err) && attempt < MAX_GMAIL_RETRIES) {
      if (status === 429 || status === 503) throttler.onThrottle(status);
      const delay = BASE_BACKOFF_MS * Math.pow(2, attempt) + Math.random() * 500;
      if (progress) progress.recordRetry();
      console.log(
        `   🔄 get(${id}) retry ${attempt + 1}/${MAX_GMAIL_RETRIES}  HTTP ${status}  wait ${delay.toFixed(0)}ms`
      );
      await sleep(delay);
      return fetchFullMessage(gmail, id, throttler, progress, attempt + 1);
    }
    throw err;
  }
}

/**
 * Parallel-fetch all messages, streaming to NDJSON on disk.
 *
 * Each line: JSON.stringify({ i: <originalIndex>, d: <gmailMessage> })
 * Returns the number of messages successfully written.
 */
async function parallelFetchAll(auth, messageIds, ndjsonPath) {
  const gmail = google.gmail({ version: "v1", auth });
  const total = messageIds.length;
  const progress = new ProgressTracker(total, "Fetching");

  const rateLimiter = new RateLimiter(GMAIL_RPS);
  const throttler = new AdaptiveThrottler(rateLimiter, {
    initialRps: GMAIL_RPS,
    maxRps: GMAIL_MAX_RPS,
    minRps: GMAIL_MIN_RPS,
  });

  // ── NDJSON write stream ────────────────────────────────────────────────
  const ws = createWriteStream(ndjsonPath, { flags: "w", highWaterMark: 1024 * 256 });
  let wsError = null;
  ws.on("error", (e) => {
    wsError = e;
  });

  const writeLine = (obj) =>
    new Promise((resolve, reject) => {
      if (wsError) return reject(wsError);
      const ok = ws.write(JSON.stringify(obj) + "\n");
      if (ok) return resolve();
      ws.once("drain", resolve);
    });

  // ── Worker pool ────────────────────────────────────────────────────────
  let cursor = 0;

  async function worker() {
    while (cursor < total) {
      if (wsError) throw wsError;

      const idx = cursor++;
      const msgId = messageIds[idx].id;

      await rateLimiter.acquire();

      try {
        const msg = await fetchFullMessage(gmail, msgId, throttler, progress);
        await writeLine({ i: idx, d: msg });
        progress.tick();
      } catch (err) {
        progress.recordError();
        console.error(`   ❌ ${msgId}: ${err.message}`);
      }
    }
  }

  console.log(
    `   🔧 workers=${WORKERS}  rps=${GMAIL_RPS}  range=[${GMAIL_MIN_RPS},${GMAIL_MAX_RPS}]  retries=${MAX_GMAIL_RETRIES}`
  );

  await Promise.all(Array.from({ length: WORKERS }, worker));

  // Close stream
  await new Promise((resolve, reject) => {
    ws.on("finish", resolve);
    ws.on("error", reject);
    ws.end();
  });

  progress.complete();
  console.log(`   📊 Throttler: ${throttler.summary()}`);

  return progress.done;
}

// ============================================================================
// NDJSON READER  (streaming, memory-efficient)
// ============================================================================

/**
 * Process NDJSON in streaming batches to avoid loading everything into memory.
 * Yields sorted batches of messages.
 */
async function* streamNDJSONBatches(filePath, batchSize = 1000) {
  const rl = readline.createInterface({
    input: createReadStream(filePath),
    crlfDelay: Infinity,
  });

  let batch = [];
  for await (const line of rl) {
    if (!line) continue;
    try {
      batch.push(JSON.parse(line));
      if (batch.length >= batchSize) {
        batch.sort((a, b) => a.i - b.i);
        yield batch.map((e) => e.d);
        batch = [];
      }
    } catch {
      /* skip malformed lines */
    }
  }

  // Yield final batch
  if (batch.length > 0) {
    batch.sort((a, b) => a.i - b.i);
    yield batch.map((e) => e.d);
  }
}

/**
 * Legacy: Load entire NDJSON into memory (only for small datasets or --skip-fetch with old cache)
 */
async function readNDJSON(filePath) {
  const rl = readline.createInterface({
    input: createReadStream(filePath),
    crlfDelay: Infinity,
  });

  const entries = [];
  for await (const line of rl) {
    if (!line) continue;
    try {
      entries.push(JSON.parse(line));
    } catch {
      /* skip malformed lines */
    }
  }

  entries.sort((a, b) => a.i - b.i);
  return entries.map((e) => e.d);
}

// ============================================================================
// PROCESSING PIPELINE  (unchanged)
// ============================================================================

const decodeBase64 = (data = "") => {
  if (!data) return "";
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  const paddingNeeded = normalized.length % 4;
  const padded = paddingNeeded === 0 ? normalized : normalized + "=".repeat(4 - paddingNeeded);
  return Buffer.from(padded, "base64").toString("utf8");
};

const headersToMap = (headers = []) => {
  const map = {};
  for (let i = 0; i < headers.length; i++) {
    const header = headers[i];
    if (header?.name) {
      map[header.name.toLowerCase()] = header.value || "";
    }
  }
  return map;
};

const normalizeDate = (raw) => {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

const detectReply = (subject = "", headers = {}) => {
  return REPLY_PREFIX_REGEX.test(subject.trim()) || !!(headers["in-reply-to"] || headers.references);
};

const detectForward = (subject = "") => {
  return FORWARD_PREFIX_REGEX.test(subject.trim());
};

const extractBodies = (payload = {}) => {
  const textParts = [];
  const htmlParts = [];
  let hasAttachments = false;

  const visit = (part) => {
    if (!part) return;
    const mimeType = part.mimeType || "";
    const body = part.body || {};
    const filename = part.filename || "";

    if (filename || body.attachmentId) hasAttachments = true;
    if (mimeType.startsWith("multipart/") && Array.isArray(part.parts)) {
      for (let i = 0; i < part.parts.length; i++) {
        visit(part.parts[i]);
      }
      return;
    }
    if (!body.data) return;

    const decoded = decodeBase64(body.data).trim();
    if (!decoded) return;

    if (mimeType === "text/html") htmlParts.push(decoded);
    else if (mimeType === "text/plain" || mimeType === "") textParts.push(decoded);
  };

  visit(payload);
  return {
    text: textParts.length ? textParts.join("\n\n") : null,
    html: htmlParts.length ? htmlParts.join("\n\n") : null,
    hasAttachments,
  };
};

const flattenMessage = (message) => {
  if (!message || typeof message !== "object") return null;
  const payload = message.payload || {};
  const headers = headersToMap(payload.headers);
  const subject = headers.subject || "";
  const { text, html, hasAttachments } = extractBodies(payload);

  return {
    id: message.id || null,
    threadId: message.threadId || null,
    from: headers.from || null,
    to: headers.to || headers["delivered-to"] || null,
    subject: subject || null,
    date: normalizeDate(headers.date),
    snippet: message.snippet || null,
    body_text: text,
    body_html: html,
    is_reply: detectReply(subject, headers),
    is_forward: detectForward(subject),
    has_attachments: hasAttachments,
  };
};

const cleanUnicode = (text) => {
  if (!text || typeof text !== "string") return text;
  let cleaned = text.replace(UNICODE_CLEANUP_REGEX, "");
  if (cleaned.charCodeAt(0) === 0xFEFF) cleaned = cleaned.slice(1);
  cleaned = cleaned.replace(NEWLINE_REGEX, "\n");
  cleaned = cleaned.replace(MULTI_NEWLINE_REGEX, "\n\n");
  return cleaned.trim();
};

const cleanSnippet = (snippet) => {
  if (!snippet) return snippet;
  let cleaned = cleanUnicode(snippet);
  cleaned = cleaned.replace(HTML_ENTITY_REGEX, (match) => HTML_ENTITIES[match] || match);
  return cleaned;
};

const cleanMessage = (message) => {
  if (!message || typeof message !== "object") return message;
  return {
    ...message,
    subject: cleanUnicode(message.subject),
    snippet: cleanSnippet(message.snippet),
    body_text: cleanUnicode(message.body_text),
    body_html: cleanUnicode(message.body_html),
    from: cleanUnicode(message.from),
    to: cleanUnicode(message.to),
  };
};

const parseEmail = (emailStr) => {
  if (!emailStr || typeof emailStr !== "string") {
    return { name: null, email: null, domain: null };
  }
  const match = emailStr.match(EMAIL_REGEX);
  if (!match) {
    return { name: null, email: emailStr.trim(), domain: null };
  }
  const name = match[1] ? match[1].trim().replace(/^["']|["']$/g, "") : null;
  const email = match[2] ? match[2].trim().toLowerCase() : null;
  const domain = email ? email.split("@")[1] : null;
  return { name, email, domain };
};

const parseEmailList = (emailStr) => {
  if (!emailStr) return [];
  return emailStr.split(",").map((e) => e.trim()).filter(Boolean).map(parseEmail);
};

const normalizeDateField = (dateStr) => {
  if (!dateStr) return null;
  try {
    const date = new Date(dateStr);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  } catch {
    return null;
  }
};

const normalizeSubject = (subject) => {
  if (!subject) return null;
  return subject.trim().replace(SUBJECT_PREFIX_REGEX, "").trim();
};

const normalizeMessage = (message) => {
  if (!message || typeof message !== "object") return null;
  const fromParsed = parseEmail(message.from || "");
  const toParsed = parseEmailList(message.to || "");
  const toEmails = toParsed.map((p) => p.email).filter(Boolean);

  return {
    id: message.id || null,
    threadId: message.threadId || null,
    from_raw: message.from,
    to_raw: message.to,
    subject_raw: message.subject,
    from_email: fromParsed.email,
    from_name: fromParsed.name,
    from_domain: fromParsed.domain,
    to_emails: toEmails.length > 0 ? toEmails : null,
    subject: normalizeSubject(message.subject),
    subject_normalized: normalizeSubject(message.subject),
    date: normalizeDateField(message.date),
    date_sent: normalizeDateField(message.date),
    snippet: message.snippet || null,
    body_text: message.body_text || null,
    body_html: message.body_html || null,
    is_reply: Boolean(message.is_reply),
    is_forward: Boolean(message.is_forward),
    has_attachments: Boolean(message.has_attachments),
  };
};

const reconstructThreads = (messages, mailbox) => {
  const threadsByThreadId = new Map();

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const threadId = msg.threadId || msg.id;
    if (!threadsByThreadId.has(threadId)) {
      threadsByThreadId.set(threadId, []);
    }
    threadsByThreadId.get(threadId).push(msg);
  }

  const conversations = [];
  const processedMessages = [];

  threadsByThreadId.forEach((threadMessages, threadId) => {
    threadMessages.sort((a, b) => {
      const dateA = a.date_sent ? new Date(a.date_sent).getTime() : 0;
      const dateB = b.date_sent ? new Date(b.date_sent).getTime() : 0;
      return dateA - dateB;
    });

    const rootMessage = threadMessages.find((m) => !m.is_reply) || threadMessages[0];
    const prefixedThreadId = prefixId(mailbox, threadId);
    const messageMap = new Map();

    threadMessages.forEach((msg, index) => {
      const enriched = {
        ...msg,
        id: prefixId(mailbox, msg.id),
        conversation_id: prefixedThreadId,
        thread_position: index,
        parent_message_id: null,
      };
      messageMap.set(msg.id, enriched);
      processedMessages.push(enriched);
    });

    threadMessages.forEach((msg) => {
      const enriched = messageMap.get(msg.id);
      if (enriched && enriched.is_reply && enriched.thread_position > 0) {
        const prevMsg = threadMessages[enriched.thread_position - 1];
        if (prevMsg) enriched.parent_message_id = prefixId(mailbox, prevMsg.id);
      }
    });

    const participants = new Set();
    threadMessages.forEach((msg) => {
      if (msg.from_email) participants.add(msg.from_email);
      if (msg.to_emails) {
        msg.to_emails.forEach((email) => participants.add(email));
      }
    });

    conversations.push({
      id: prefixedThreadId,
      subject: rootMessage.subject_normalized || rootMessage.subject_raw || null,
      root_message_id: prefixId(mailbox, rootMessage.id),
      participant_count: participants.size,
      message_count: threadMessages.length,
      first_message_date: threadMessages[0]?.date_sent || null,
      last_message_date: threadMessages[threadMessages.length - 1]?.date_sent || null,
      is_active: true,
    });
  });

  return { conversations, messages: processedMessages };
};

// ============================================================================
// BATCH PROCESSING  (unchanged)
// ============================================================================

function* batchArray(array, batchSize) {
  for (let i = 0; i < array.length; i += batchSize) {
    yield array.slice(i, i + batchSize);
  }
}

async function processBatch(rawMessages, mailbox, batchIndex, totalBatches) {
  console.log(`\n   📦 Processing batch ${batchIndex + 1}/${totalBatches} (${rawMessages.length} messages)...`);

  const flattened = rawMessages.map(flattenMessage).filter((row) => row !== null);
  const cleaned = flattened.map(cleanMessage);
  const normalized = cleaned.map(normalizeMessage).filter((msg) => msg !== null && msg.id);
  const { conversations, messages: enrichedMessages } = reconstructThreads(normalized, mailbox);

  return { conversations, messages: enrichedMessages };
}

// ============================================================================
// DATABASE OPERATIONS  (unchanged)
// ============================================================================

const escapeSQL = (str) => {
  if (str === null || str === undefined) return "NULL";
  if (typeof str !== "string") return escapeSQL(String(str));
  return "'" + str.replace(/'/g, "''") + "'";
};

const escapeJSON = (obj) => {
  if (obj === null || obj === undefined) return "NULL";
  if (Array.isArray(obj) || typeof obj === "object") {
    return escapeSQL(JSON.stringify(obj));
  }
  return escapeSQL(String(obj));
};

async function bulkInsertWithPool(pool, tableName, rows, columns) {
  if (rows.length === 0) return;

  const client = await pool.connect();
  try {
    // Use batch INSERT (COPY requires pg-copy-streams library)
    await fallbackInsert(client, tableName, rows, columns);
  } finally {
    client.release();
  }
}

async function fallbackInsert(client, tableName, rows, columns) {
  const batchSize = 500;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const values = batch.map((row) => {
      const vals = columns.map((col) => {
        const val = row[col];
        if (val === null || val === undefined) return "NULL";
        // Use 1/0 for booleans (database uses smallint)
        if (typeof val === "boolean") return val ? "1" : "0";
        if (typeof val === "number") return String(val);
        if (Array.isArray(val) || (typeof val === "object" && val !== null)) {
          return escapeJSON(val);
        }
        return escapeSQL(String(val));
      });
      return `(${vals.join(", ")})`;
    });

    const query = `INSERT INTO ${tableName} (${columns.join(", ")}) VALUES ${values.join(", ")} ON CONFLICT DO NOTHING`;
    await client.query(query);
  }
}

const extractParticipants = (messages) => {
  const participantMap = new Map();

  messages.forEach((msg) => {
    if (msg.from_email) {
      if (!participantMap.has(msg.from_email)) {
        participantMap.set(msg.from_email, {
          email: msg.from_email,
          display_name: msg.from_name || null,
          domain: msg.from_domain || null,
          message_count: 0,
          first_seen: msg.date_sent,
          last_seen: msg.date_sent,
        });
      }
      const p = participantMap.get(msg.from_email);
      p.message_count++;
      if (msg.date_sent && (!p.first_seen || msg.date_sent < p.first_seen)) {
        p.first_seen = msg.date_sent;
      }
      if (msg.date_sent && (!p.last_seen || msg.date_sent > p.last_seen)) {
        p.last_seen = msg.date_sent;
      }
    }

    if (msg.to_emails && Array.isArray(msg.to_emails)) {
      msg.to_emails.forEach((email) => {
        if (!participantMap.has(email)) {
          participantMap.set(email, {
            email: email,
            display_name: null,
            domain: email.split("@")[1] || null,
            message_count: 0,
            first_seen: msg.date_sent,
            last_seen: msg.date_sent,
          });
        }
        const p = participantMap.get(email);
        p.message_count++;
        if (msg.date_sent && (!p.first_seen || msg.date_sent < p.first_seen)) {
          p.first_seen = msg.date_sent;
        }
        if (msg.date_sent && (!p.last_seen || msg.date_sent > p.last_seen)) {
          p.last_seen = msg.date_sent;
        }
      });
    }
  });

  return Array.from(participantMap.values());
};

const generateMessageParticipants = (messages) => {
  const rows = [];
  messages.forEach((msg) => {
    if (msg.from_email) {
      rows.push({ message_id: msg.id, participant_email: msg.from_email, role: "from" });
    }
    if (msg.to_emails && Array.isArray(msg.to_emails)) {
      msg.to_emails.forEach((email) => {
        rows.push({ message_id: msg.id, participant_email: email, role: "to" });
      });
    }
  });
  return rows;
};

async function importToPostgresDirectly(pool, conversations, messages) {
  console.log(`\n   📥 Importing to database (direct connection)...`);

  const startTime = Date.now();

  console.log(`   ➡️  Inserting ${conversations.length} conversations...`);
  await bulkInsertWithPool(pool, "conversations", conversations, [
    "id", "subject", "root_message_id", "participant_count", "message_count",
    "first_message_date", "last_message_date", "is_active",
  ]);

  const participants = extractParticipants(messages);
  console.log(`   ➡️  Inserting ${participants.length} participants...`);
  await bulkInsertWithPool(pool, "participants", participants, [
    "email", "display_name", "domain", "message_count", "first_seen", "last_seen",
  ]);

  console.log(`   ➡️  Inserting ${messages.length} messages...`);
  await bulkInsertWithPool(pool, "messages", messages, [
    "id", "conversation_id", "thread_position", "parent_message_id",
    "from_email", "from_name", "from_domain", "to_emails", "subject", "snippet",
    "body_text", "body_html", "date_sent", "is_reply", "is_forward", "has_attachments",
  ]);

  const messageParticipants = generateMessageParticipants(messages);
  console.log(`   ➡️  Inserting ${messageParticipants.length} message-participant relationships...`);
  await bulkInsertWithPool(pool, "message_participants", messageParticipants, [
    "message_id", "participant_email", "role",
  ]);

  const metadataRows = messages.map((msg) => ({
    message_id: msg.id,
    spam_score: null,
    spam_label: null,
    category: null,
    language: null,
    sentiment_score: null,
    word_count: msg.body_text ? msg.body_text.split(/\s+/).length : 0,
    char_count: msg.body_text ? msg.body_text.length : 0,
    link_count: msg.body_html ? (msg.body_html.match(LINK_REGEX) || []).length : 0,
    image_count: msg.body_html ? (msg.body_html.match(IMG_REGEX) || []).length : 0,
  }));
  console.log(`   ➡️  Inserting ${metadataRows.length} metadata records...`);
  await bulkInsertWithPool(pool, "metadata", metadataRows, [
    "message_id", "spam_score", "spam_label", "category", "language",
    "sentiment_score", "word_count", "char_count", "link_count", "image_count",
  ]);

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`   ✅ Database import complete in ${duration}s`);
}

// ============================================================================
// MAIN
// ============================================================================

async function main() {
  console.log("\n" + "=".repeat(80));
  console.log("🚀 GMAIL HISTORY PIPELINE  (fetch-optimised)");
  console.log("=".repeat(80));

  if (SERVICE_ACCOUNT_USER_EMAILS.length === 0) {
    console.error("❌ No mailboxes configured. Set SERVICE_ACCOUNT_USER_EMAIL in .env");
    process.exit(1);
  }

  // ── Resolve which mailboxes to process ─────────────────────────────────
  const mailboxes = mailboxFilter
    ? SERVICE_ACCOUNT_USER_EMAILS.filter((e) => e === mailboxFilter)
    : SERVICE_ACCOUNT_USER_EMAILS;

  if (mailboxes.length === 0) {
    console.error(`❌ --mailbox=${mailboxFilter} does not match any configured mailbox`);
    console.error(`   Available: ${SERVICE_ACCOUNT_USER_EMAILS.join(", ")}`);
    process.exit(1);
  }

  console.log(`\n📋 Configuration:`);
  console.log(`   Mailboxes:    ${mailboxes.join(", ")}`);
  console.log(`   Date range:   ${FETCH_FROM_DATE} → ${FETCH_UNTIL_DATE}`);
  console.log(`   Workers:      ${WORKERS}`);
  console.log(`   RPS:          ${GMAIL_RPS} (range ${GMAIL_MIN_RPS}–${GMAIL_MAX_RPS})`);
  console.log(`   Max retries:  ${MAX_GMAIL_RETRIES}`);
  console.log(`   Batch size:   ${BATCH_SIZE}`);
  console.log(`   Database:     ${DB_URL ? "✅ configured" : "❌ not configured"}`);

  const startTime = Date.now();
  let totalMessages = 0;
  let totalConversations = 0;

  // Initialize database pool if needed
  let pool = null;
  if (!skipImport && DB_URL) {
    pool = new pg.Pool({
      connectionString: DB_URL,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
    console.log(`   ✅ Database connection pool initialised`);
  }

  try {
    for (const mailbox of mailboxes) {
      console.log(`\n${"=".repeat(80)}`);
      console.log(`📧 Processing: ${mailbox}`);
      console.log("=".repeat(80));

      const mailboxKey = safeDirName(mailbox);
      const mailboxDataDir = path.join(DATA_DIR, mailboxKey);
      await fs.mkdir(mailboxDataDir, { recursive: true });

      const ndjsonPath = path.join(mailboxDataDir, "gmail_emails.ndjson");
      const jsonPath = path.join(mailboxDataDir, "gmail_emails.json");

      // ── Step 1 : Fetch ──────────────────────────────────────────────
      if (!skipFetch) {
        console.log(`\n1️⃣  Listing message IDs (${FETCH_FROM_DATE} → ${FETCH_UNTIL_DATE})…`);
        const auth = await authorizeAs(mailbox);
        const gmail = google.gmail({ version: "v1", auth });

        // Create a dedicated rate limiter + throttler for the listing phase
        const listRl = new RateLimiter(GMAIL_RPS);
        const listTh = new AdaptiveThrottler(listRl, {
          initialRps: GMAIL_RPS,
          maxRps: GMAIL_MAX_RPS,
          minRps: GMAIL_MIN_RPS,
        });

        const ids = await fetchMessageIds(gmail, listRl, listTh, FETCH_FROM_DATE, FETCH_UNTIL_DATE);
        console.log(`   📬 ${ids.length} message IDs collected`);

        if (ids.length > 0) {
          console.log(`\n2️⃣  Fetching full messages → ${ndjsonPath}`);
          const fetchCount = await parallelFetchAll(auth, ids, ndjsonPath);
          console.log(`   📁 ${fetchCount} messages streamed to NDJSON`);
        }
      } else {
        console.log(`\n⏭️  Skipping fetch (--skip-fetch flag)`);
      }

      // Check if NDJSON file exists
      try {
        await fs.access(ndjsonPath);
      } catch {
        console.log(`   ℹ️  No NDJSON file found for ${mailbox}`);
        continue;
      }

      // ── Step 2 : Process (streaming) ────────────────────────────────────────────
      console.log(`\n3️⃣  Processing messages from ${ndjsonPath} in streaming batches of ${BATCH_SIZE}…`);
      let batchIndex = 0;
      let messagesProcessedCount = 0;

      // Process in streaming batches to avoid loading everything into memory
      for await (const rawMessageBatch of streamNDJSONBatches(ndjsonPath, BATCH_SIZE)) {
        console.log(`\n   📦 Processing batch ${batchIndex + 1} (${rawMessageBatch.length} messages)...`);

        const flattened = rawMessageBatch.map(flattenMessage).filter((row) => row !== null);
        const cleaned = flattened.map(cleanMessage);
        const normalized = cleaned.map(normalizeMessage).filter((msg) => msg !== null && msg.id);
        const { conversations, messages: enrichedMessages } = reconstructThreads(normalized, mailbox);

        messagesProcessedCount += enrichedMessages.length;
        totalConversations += conversations.length;

        // Import batch directly to database
        if (!skipImport && pool) {
          await importToPostgresDirectly(pool, conversations, enrichedMessages);
        }

        batchIndex++;
      }

      totalMessages += messagesProcessedCount;
      console.log(`   ✅ Processed ${messagesProcessedCount} messages in ${batchIndex} batches`);

      if (skipImport || !pool) {
        console.log(`\n⏭️  Database import skipped (--skip-import flag or DB_URL not set)`);
      }
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log("\n" + "=".repeat(80));
    console.log("🎉 PIPELINE FINISHED");
    console.log("=".repeat(80));
    console.log(`Total messages:       ${totalMessages}`);
    console.log(`Total conversations:  ${totalConversations}`);
    console.log(`Wall time:            ${duration}s`);
    console.log("=".repeat(80) + "\n");
  } catch (error) {
    console.error("\n" + "=".repeat(80));
    console.error("❌ PIPELINE FAILED");
    console.error("=".repeat(80));
    console.error("Error:", error.message);
    if (error.stack) console.error("\nStack:", error.stack);
    process.exit(1);
  } finally {
    if (pool) {
      await pool.end();
      console.log("   ✅ Database connection pool closed");
    }
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
