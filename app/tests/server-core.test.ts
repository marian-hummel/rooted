// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The server core: the columns it asks Appwrite for, and a new instance after an unexpected error
// (issue #146). Runs in the folder `app`, like the server (public/core/core_bg.wasm).

import { test } from "node:test";
import assert from "node:assert/strict";
import { CoreError } from "../src/lib/core";
import { serverCore, withServerCore } from "../src/lib/server-core";

test("the server loads only the columns the display needs, never email or photos", async () => {
  const columns = (await serverCore()).loadedColumns();
  assert.deepEqual(columns.people, ["$id", "first_name", "last_name", "active", "public_allowed"]);
  for (const table of ["departments", "positions", "assignments", "symbols", "markers"]) {
    assert.ok(columns[table]?.includes("$id"), `${table}: $id is needed for paging`);
  }
  assert.ok(!columns.positions.includes("location") && !columns.positions.includes("external_id"));
});

test("after an unexpected error the next request gets a fresh core", async () => {
  await assert.rejects(
    withServerCore(() => {
      throw new RangeError("crash inside the WebAssembly");
    }),
    RangeError,
  );
  // A new instance is loaded and works.
  const core = await serverCore();
  assert.match(core.version(), /^\d+\.\d+\.\d+$/);
  assert.equal(core.activeLanguages({ $id: "o", languages: ["en"], default_language: "de" }).default_language, "de");
});

test("a refusal of the core is passed on unchanged (it is no crash)", async () => {
  const refusal = new CoreError({ code: "request_too_large" });
  await assert.rejects(withServerCore(() => { throw refusal; }), (e) => e === refusal);
  assert.match((await withServerCore((core) => core.version())), /^\d+\.\d+\.\d+$/);
});
