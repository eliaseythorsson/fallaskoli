/* The weekly backup outside Fly (issue #158, .github/workflows/backup.yml).
 *
 * The workflow makes the backup on the server with `server/backup.mjs taka`,
 * so it is encrypted there, with FALLASKOLI_BACKUP_KEY, and the passphrase
 * never reaches GitHub. It fetches the encrypted file and uploads it to a
 * private Cloudflare R2 bucket. This file is the part of that worth testing:
 *
 *   node tools/offsite-backup.mjs check <file>   is it an encrypted backup, and nothing else?
 *   node tools/offsite-backup.mjs key            the object's name for a backup made now
 *   node tools/offsite-backup.mjs expire         which objects to delete (S3 listing on stdin);
 *                                                exit 3 if an object had no readable date
 *
 * The log of a workflow in a public repository is public, so nothing here
 * prints what is in a file: `check` prints its size and date, `expire` prints
 * object names, which are dates.
 *
 * How long a backup may live is not decided here. The privacy notice
 * (/personuvernd) promises that a deleted account is gone from every backup
 * within `backupDays` (server/privacy.mjs, FALLASKOLI_BACKUP_DAYS, 30). A
 * backup is deleted by the first weekly run at which it is older than
 * `maxAgeDays`, so it lives at most `maxAgeDays + everyDays`; with one day's
 * slack for a late or retried run that is 30 − 7 − 1 = 22, and the oldest
 * backup in the bucket is at most 29 days old. Weekly, that is the newest
 * four. Age is what counts, not how many there are: if the backups stop, the
 * old ones are still deleted, and the bucket can end up empty — that is what
 * the promise asks for.
 *
 * Only what ships with Node, like the server.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { privacyConfig } from "../server/privacy.mjs";

export const OFFSITE = {
  prefix: "afrit/",
  everyDays: 7,      // the workflow's schedule: once a week (tests/tools/offsite-backup.test.js holds the cron to it)
  slackDays: 1,      // a run that starts late, or is retried the next day
};

const DAY = 86400000;
const NAME = /^afrit\/fallaskoli-afrit-(\d{4}-\d{2}-\d{2}T\d{4}Z)\.json$/;

/** The object name for a backup made at `date`: sorts by time, says nothing else. */
export function objectKey(date = new Date()) {
  const iso = date.toISOString();                       // 2026-12-07T03:17:42.123Z
  return `${OFFSITE.prefix}fallaskoli-afrit-${iso.slice(0, 10)}T${iso.slice(11, 13)}${iso.slice(14, 16)}Z.json`;
}

/** The oldest a backup may be when a run looks at it and keeps it. */
export function maxAgeDays(backupDays, { everyDays = OFFSITE.everyDays, slackDays = OFFSITE.slackDays } = {}) {
  const max = backupDays - everyDays - slackDays;
  if (!(max >= 1))
    throw new Error(`A backup every ${everyDays} days cannot be gone within ${backupDays} days (FALLASKOLI_BACKUP_DAYS); run it more often.`);
  return max;
}

/**
 * The objects to delete, from an S3 listing (`list-objects-v2`, its JSON or
 * its `Contents`). Only names this workflow writes are considered; an object
 * of any other name is left alone. The age is the bucket's own LastModified.
 * An object without a readable date is not deleted but named in `undated`, so
 * that one odd object neither stops the others going nor passes unnoticed.
 * @returns {{ keys: string[], undated: string[] }}
 */
export function expired(listing, now, maxAge) {
  const contents = Array.isArray(listing) ? listing : (listing && listing.Contents) || [];
  const keys = [], undated = [];
  for (const o of contents) {
    if (!o || !NAME.test(String(o.Key))) continue;
    const at = Date.parse(o.LastModified);
    if (!Number.isFinite(at)) undated.push(o.Key);
    else if (now - at > maxAge * DAY) keys.push(o.Key);
  }
  return { keys: keys.sort(), undated: undated.sort() };
}

/**
 * Do these bytes read as text: UTF-8 (Icelandic letters included), at least
 * 95 % of the characters printable? A printable character is a tab, a line
 * break, U+0020–U+007E, or U+00A0 and above; not DEL, not the C0/C1 controls
 * (U+0000–U+001F, U+007F–U+009F), and not U+FFFD, which stands for bytes that
 * are not UTF-8. Plain JSON and prose read as text. Noise does not: most bytes
 * from 0x80 up are not valid UTF-8, so about 44 % of the characters in random
 * bytes are printable, and 95 % happens by chance with a probability near
 * 1e-17 in 64 bytes and below 1e-50 in 256 (a binomial tail; 200,000 random
 * windows of 64 bytes reached at most 71 %).
 * (What the first byte is says nothing: ciphertext starts with `{`, `[` or `"`
 * one time in 85, and the check once refused those, issue #207.)
 * @param {Buffer} bytes
 */
function looksLikeText(bytes) {
  const chars = [...bytes.toString("utf8")];
  /* A character cut in two at the end of the window is not held against it
     (one cut at the start is at most three of 256, well inside the 5 %). */
  if (chars.length > 1 && chars[chars.length - 1] === "\uFFFD") chars.pop();
  const printable = (c) => {
    const u = /** @type {number} */ (c.codePointAt(0));
    return u === 0x09 || u === 0x0a || u === 0x0d || (u >= 0x20 && u <= 0x7e) || (u >= 0xa0 && u !== 0xfffd);
  };
  return chars.filter(printable).length >= 0.95 * chars.length;
}

/**
 * Does any part of `data` read as text? The first 64 bytes, then windows of
 * 256 every 128 bytes, the last one ending at the end: so a plain stretch of
 * 384 bytes or more anywhere, or a plain start of 64, is found. A backup of
 * 100 MB is about 800,000 windows, each wrong with a probability below 1e-50.
 * @param {Buffer} data
 */
function hasText(data) {
  if (looksLikeText(data.subarray(0, 64))) return true;
  const last = Math.max(0, data.length - 256);
  for (let at = 0; ; at += 128) {
    const from = Math.min(at, last);
    if (looksLikeText(data.subarray(from, from + 256))) return true;
    if (from === last) return false;
  }
}

const ENVELOPE_KEYS = ["at", "cipher", "data", "fallaskoli", "iv", "kdf", "salt", "tag", "v"];
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Is this text one encrypted backup (server/backup.mjs `seal`), and nothing
 * more? Throws with a message that quotes nothing from the file.
 * @returns {{bytes:number, at:string}}
 */
export function checkEnvelope(text) {
  let env;
  try { env = JSON.parse(text); } catch { throw new Error("The file is not JSON: not a backup."); }
  if (!env || typeof env !== "object" || Array.isArray(env)) throw new Error("Not a backup.");
  const keys = Object.keys(env).sort();
  if (keys.join() !== ENVELOPE_KEYS.join()) throw new Error("Not an encrypted backup: it has other fields than the envelope's.");
  if (env.fallaskoli !== "afrit" || env.v !== 1 || env.kdf !== "scrypt" || env.cipher !== "aes-256-gcm")
    throw new Error("Not an encrypted backup of this version.");
  for (const k of ["salt", "iv", "tag", "data"])
    if (typeof env[k] !== "string" || !B64.test(env[k])) throw new Error(`The backup's ${k} is not base64.`);
  if (Buffer.from(env.salt, "base64").length !== 16 || Buffer.from(env.iv, "base64").length !== 12
    || Buffer.from(env.tag, "base64").length !== 16)
    throw new Error("The backup's salt, iv or tag has the wrong length.");
  const data = Buffer.from(env.data, "base64");
  if (data.length < 64) throw new Error("The backup is empty.");
  /* Ciphertext is noise. Base64 of plain JSON or text, under the envelope's
     names, is not, nor is a backup with a plain stretch in it: refuse it. */
  let json = false;
  try { JSON.parse(data.toString("utf8")); json = true; } catch { /* noise, as it should be */ }
  if (json || hasText(data))
    throw new Error("The backup's data is not encrypted.");
  if (!Number.isFinite(Date.parse(env.at))) throw new Error("The backup has no date.");
  return { bytes: Buffer.byteLength(text), at: env.at };
}

/* ---------- run by the workflow ---------- */

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(path.resolve(process.argv[1]));
if (isMain) {
  const [cmd, arg] = process.argv.slice(2);
  try {
    if (cmd === "check" && arg) {
      const { bytes, at } = checkEnvelope(fs.readFileSync(arg, "utf8"));
      console.log(`An encrypted backup: ${bytes} bytes, made ${at}.`);
    } else if (cmd === "key") {
      console.log(objectKey(new Date()));
    } else if (cmd === "expire") {
      const days = privacyConfig(process.env).backupDays;
      const max = maxAgeDays(days);
      const text = fs.readFileSync(0, "utf8").trim();
      const { keys, undated } = expired(text ? JSON.parse(text) : null, Date.now(), max);
      console.error(`The privacy notice promises backups are gone within ${days} days; deleting those older than ${max}.`);
      for (const k of keys) console.log(k);
      for (const k of undated) console.error(`No date the run can read on ${k}: not deleted.`);
      if (undated.length) process.exit(3);
    } else {
      console.error("node tools/offsite-backup.mjs check <file> | key | expire < listing.json");
      process.exit(2);
    }
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
