/* The part of Node's API that the type-checked server modules use, and no more
 * (docs/TYPES.md, "The server").
 *
 * Why not `@types/node`: a new devDependency is a new line in the licence list
 * (tools/licenses.mjs → data/licenses.js, shipped in the app) and in the
 * manifest's dependency versions (tools/manifest.mjs → data/manifest.json), so
 * it is a data change of its own. Until that is worth doing, these few
 * declarations stand in for it. They follow Node 22's documentation, narrowed
 * to the overloads the checked modules call; a module that needs more adds it
 * here, in the same shape as Node's own.
 *
 * tsc only: nothing imports this file at run time, and the image does not
 * carry it (the Dockerfile copies server/*.mjs). */

interface Buffer extends Uint8Array {
  toString(encoding?: "utf8" | "hex" | "base64" | "base64url"): string;
}
declare var Buffer: {
  from(data: string, encoding?: "utf8" | "hex" | "base64" | "base64url"): Buffer;
  byteLength(data: string, encoding?: "utf8"): number;
};

declare var process: {
  env: Record<string, string | undefined>;
  exit(code?: number): never;
};

/** What Node's setTimeout returns. Under the "dom" lib the checked modules
    see the browser's `number`; a server module that calls `unref` casts to
    this (`/** @type {NodeTimer} *\/ (setTimeout(...))`). */
type NodeTimer = ReturnType<typeof setTimeout> & { unref?(): void };

declare module "node:crypto" {
  interface Hash { update(data: string): Hash; digest(encoding: "hex" | "base64"): string }
  interface ScryptOptions { N?: number; r?: number; p?: number; maxmem?: number }
  export function randomBytes(size: number): Buffer;
  export function randomInt(max: number): number;
  export function randomInt(min: number, max: number): number;
  export function scrypt(password: string, salt: string, keylen: number, options: ScryptOptions,
    callback: (err: Error | null, derivedKey: Buffer) => void): void;
  export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean;
  export function createHash(algorithm: string): Hash;
  const crypto: {
    randomBytes: typeof randomBytes; randomInt: typeof randomInt; scrypt: typeof scrypt;
    timingSafeEqual: typeof timingSafeEqual; createHash: typeof createHash;
  };
  export default crypto;
}

declare module "node:fs/promises" {
  interface FileHandle {
    writeFile(data: string, encoding?: "utf8"): Promise<void>;
    sync(): Promise<void>;
    close(): Promise<void>;
  }
  interface Stats { mtimeMs: number; size: number }
  export function open(path: string, flags: string, mode?: number): Promise<FileHandle>;
  export function rename(from: string, to: string): Promise<void>;
  export function rm(path: string, options?: { force?: boolean; recursive?: boolean }): Promise<void>;
  export function mkdir(path: string, options?: { recursive?: boolean }): Promise<string | undefined>;
  export function readFile(path: string, encoding: "utf8"): Promise<string>;
  export function readdir(path: string): Promise<string[]>;
  export function stat(path: string): Promise<Stats>;
  export function appendFile(path: string, data: string): Promise<void>;
  const fs: {
    open: typeof open; rename: typeof rename; rm: typeof rm; mkdir: typeof mkdir;
    readFile: typeof readFile; readdir: typeof readdir; stat: typeof stat; appendFile: typeof appendFile;
  };
  export default fs;
}

declare module "node:path" {
  export function join(...parts: string[]): string;
  export function dirname(p: string): string;
  const path: { join: typeof join; dirname: typeof dirname };
  export default path;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}

declare module "node:child_process" {
  interface Readable {
    setEncoding(encoding: "utf8"): Readable;
    on(event: "data", listener: (chunk: string) => void): Readable;
    unref?(): void;
  }
  interface Writable {
    write(chunk: string): boolean;
    on(event: "error", listener: (err: Error) => void): Writable;
    unref?(): void;
  }
  interface ChildProcess {
    stdin: Writable;
    stdout: Readable;
    kill(signal?: string): boolean;
    unref(): void;
    on(event: "error", listener: (err: Error) => void): ChildProcess;
    on(event: "exit", listener: (code: number | null, signal: string | null) => void): ChildProcess;
  }
  interface SpawnOptions {
    stdio?: ("pipe" | "ignore" | "inherit")[];
    env?: Record<string, string>;
  }
  export function spawn(command: string, args: string[], options?: SpawnOptions): ChildProcess;
  export function execFile(file: string, args: string[], options: { timeout?: number; env?: Record<string, string> },
    callback: (err: Error | null, stdout: string, stderr: string) => void): ChildProcess;
}
