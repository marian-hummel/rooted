// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Start page: shows the org chart of the configured organization.
// It is created on the server for every request (SSR), so the page arrives in the browser
// ready to use. Signed-in users get their roles; the edit button only appears with the
// matching permission.

import { cookies, headers } from "next/headers";
import OrgChartApp from "../components/OrgChartApp";
import { loadAppearance, loadOrgChart } from "../lib/appwrite";
import { ConfigError, readConfig } from "../lib/config";
import { serverCore, withServerCore } from "../lib/server-core";
import { COOKIE_NAME, loadUser } from "../lib/session";
import { m } from "../lib/i18n";
import { requestLocale } from "../lib/request-locale";

export const dynamic = "force-dynamic";

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <main className="page">
      <h1>rooted</h1>
      <div className="notice" role="status">
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </main>
  );
}

export default async function StartPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const requestHeaders = await headers();
  const parameters = await searchParams;
  // Notices before the organization's languages are known: the browser's language (or German).
  const locale = await requestLocale();

  let config;
  try {
    config = readConfig(requestHeaders);
  } catch (e) {
    // Configuration errors are our own messages (without secrets) and may be shown.
    return <Notice title={m.not_set_up({}, { locale })} text={e instanceof ConfigError ? e.message : m.config_missing({}, { locale })} />;
  }
  if (!config.organizationId) {
    return <Notice title={m.no_organization_selected({}, { locale })} text={m.organization_id_missing({}, { locale })} />;
  }

  // Signed in? An invalid or expired cookie counts as "not signed in".
  let user = null;
  try {
    user = await loadUser(config, (await cookies()).get(COOKIE_NAME)?.value);
  } catch (e) {
    console.error("Could not check the user:", e instanceof Error ? e.message : e);
  }

  let data;
  try {
    // Only the columns the display needs (the core knows which, issue #146).
    const columns = (await serverCore()).loadedColumns();
    // Signed-in users always see fresh data (after saving nothing old may appear).
    data = await loadOrgChart(user ? { ...config, cacheSeconds: 0 } : config, fetch, Date.now, columns);
  } catch (e) {
    console.error("Loading failed:", e instanceof Error ? e.message : e);
    return <Notice title={m.load_failed({}, { locale })} text={m.try_again_later({}, { locale })} />;
  }
  if (!data.organization) {
    return <Notice title={m.organization_not_found({}, { locale })} text={m.no_data_for_organization({}, { locale })} />;
  }

  // Appearance of the organization (the same for everybody); without a row the default applies.
  let organizationTheme: string | null = null;
  try {
    organizationTheme = (await loadAppearance(config))?.theme_json ?? null;
  } catch (e) {
    console.error("Appearance not loaded:", e instanceof Error ? e.message : e);
  }

  // Preparation with the Rust core: consent and data minimization, language, tree.
  // First language for the server side: request (?language=) or the browser's Accept-Language.
  // After that the browser chooses by its own settings (no cookie, no switch).
  // The old German parameter `?sprache=` still works, so that existing links keep working.
  const parameter = parameters?.language ?? parameters?.sprache;
  const requested = Array.isArray(parameter) ? parameter[0] : parameter;
  let prepared;
  try {
    // After an unexpected error the server core is loaded again for the next request (#146).
    prepared = await withServerCore((core) => {
      const languages = core.activeLanguages(data.organization);
      const startLanguage = core.chooseLanguage(requested, requestHeaders.get("accept-language"), languages.languages, languages.default_language);
      // Names only with consent. Only the explicit switch ROOTED_TEST_SHOW_ALL_NAMES (test
      // environment, made-up data) turns the filter off – a missing setting never does (#145).
      const reduced = core.reduceForBrowser(data, !config.showAllNames);
      // startTree is needed (checked for #146): it is the tree of the first page from the server,
      // shown before the WebAssembly core is loaded in the browser and if the browser core fails.
      // Since symbols are only IDs per position (#146, part 1), it is small.
      return { languages, startLanguage, reduced, startTree: core.buildTree(reduced, startLanguage, languages.default_language) };
    });
  } catch (e) {
    console.error("Preparing the data failed:", e instanceof Error ? e.message : e);
    return <Notice title={m.prepare_failed({}, { locale })} text={m.try_again_later({}, { locale })} />;
  }
  const { languages, startLanguage, reduced, startTree } = prepared;
  const fixedLanguage = typeof requested === "string" && languages.languages.includes(requested.toLowerCase()) ? requested.toLowerCase() : null;

  return (
    <OrgChartApp
      data={reduced}
      startTree={startTree}
      languages={languages}
      startLanguage={startLanguage}
      fixedLanguage={fixedLanguage}
      isTestEnvironment={config.environment === "test"}
      editPreview={config.editPreview}
      user={user ? { name: user.name, roles: user.roles } : null}
      organizationTheme={organizationTheme}
    />
  );
}
