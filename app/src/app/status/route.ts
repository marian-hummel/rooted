// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Small health check: only shows whether the app is running and in which environment
// (test/live). On purpose it reveals no data and no settings.

export const dynamic = "force-dynamic";

export function GET() {
  const environment = (process.env.ROOTED_ENVIRONMENT || "test").toLowerCase() === "live" ? "live" : "test";
  return Response.json({ ok: true, app: "rooted", environment });
}
