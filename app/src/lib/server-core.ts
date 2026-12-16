// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The Rust core on the server (from the WebAssembly file in the `public` folder), loaded once
// and then reused. Shared by all server actions and pages that check permissions.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Core, loadCoreFromBytes } from "./core";

let core: Core | null = null;

export async function serverCore(): Promise<Core> {
  core ??= loadCoreFromBytes(await readFile(join(process.cwd(), "public", "core", "core_bg.wasm")));
  return core;
}
