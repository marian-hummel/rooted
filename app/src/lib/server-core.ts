// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The Rust core on the server (from the WebAssembly file in the `public` folder), loaded once
// and then reused. Shared by all server actions and pages that check permissions.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Core, CoreError, loadCoreFromBytes, resetCore } from "./core";

let core: Core | null = null;

export async function serverCore(): Promise<Core> {
  core ??= loadCoreFromBytes(await readFile(join(process.cwd(), "public", "core", "core_bg.wasm")));
  return core;
}

/**
 * Runs `work` with the server core. After an unexpected error (not a refusal of the core such as
 * `request_too_large`, but for example a crash inside the WebAssembly), the instance is dropped:
 * the next request loads a new one with fresh memory (issue #146). WebAssembly memory never
 * shrinks, and a crash may leave the old instance in a bad state.
 */
export async function withServerCore<T>(work: (core: Core) => T): Promise<T> {
  const loaded = await serverCore();
  try {
    return work(loaded);
  } catch (e) {
    if (!(e instanceof CoreError)) forgetServerCore();
    throw e;
  }
}

/** Drops the server core; the next call of `serverCore()` loads a new instance. */
export function forgetServerCore(): void {
  core = null;
  resetCore();
}
