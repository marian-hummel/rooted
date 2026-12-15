// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Settings at the top right: tree style, fonts, colors, logo and offered languages.
// The display language is NOT chosen here; it follows the browser settings automatically.
// Saved on this device; with permission also for the whole organization (see lib/settings.ts).

"use client";

import { type ChangeEvent, useEffect, useState } from "react";
import { type CoreMessage, loadCore } from "../lib/core";
import { errorText } from "../lib/error-texts";
import {
  type ColorSet,
  DEFAULT_SETTINGS,
  FONTS,
  type FontId,
  MAX_LOGO_BYTES,
  PRESETS,
  readSettings,
  type Settings as SettingsData,
  type TreeStyle,
} from "../lib/settings";
import type { Texts } from "../lib/texts";

interface Props {
  texts: Texts;
  settings: SettingsData;
  onChange: (changed: SettingsData) => void;
  /** All languages of the organization. */
  languages: string[];
  /** Language shown right now. */
  language: string;
  browserLanguages: string[];
  /** Only with permission: saves for the whole organization; returns a message to show. */
  onSaveForEveryone?: () => Promise<string>;
}

export default function Settings({ texts, settings, onChange, languages, language, browserLanguages, onSaveForEveryone }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  // Contrast check with the Rust core (the same rule as on the server).
  const [findings, setFindings] = useState<CoreMessage[]>([]);
  const { text, background, accent } = settings.colors;
  useEffect(() => {
    if (!isOpen) return;
    let isCurrent = true;
    loadCore()
      .then((core) => isCurrent && setFindings(core.checkColors({ text, background, accent })))
      .catch(() => isCurrent && setFindings([])); // without the core no warning – the colors stay usable
    return () => {
      isCurrent = false;
    };
  }, [isOpen, text, background, accent]);

  const setColor = (key: keyof ColorSet, value: string) => onChange({ ...settings, colors: { ...settings.colors, [key]: value } });
  const choosePreset = (p: ColorSet) => onChange({ ...settings, colors: { accent: p.accent, background: p.background, lines: p.lines, text: p.text } });

  const onLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLogoError("");
    if (file.size > MAX_LOGO_BYTES) return setLogoError(texts.logoTooLarge);
    const reader = new FileReader();
    reader.onload = () => {
      // Checked like when loading: only real PNG/JPG/WebP/SVG data is accepted.
      const checked = readSettings(JSON.stringify({ logo: String(reader.result) }));
      if (!checked.logo) return setLogoError(texts.logoInvalid);
      onChange({ ...settings, logo: checked.logo });
    };
    reader.readAsDataURL(file);
  };

  // If `languages` is null, all languages of the organization are offered.
  const offered = settings.languages ?? languages;
  const toggleLanguage = (l: string) => {
    const changed = offered.includes(l) ? offered.filter((x) => x !== l) : [...offered, l];
    if (changed.length === 0) return; // at least one language stays
    onChange({ ...settings, languages: changed });
  };

  return (
    <div className="settings-box" data-no-drag>
      <button type="button" className={`round-button${isOpen ? " active" : ""}`} aria-expanded={isOpen} aria-label={texts.settings} title={texts.settings} onClick={() => setIsOpen(!isOpen)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2L5.5 5.5" />
        </svg>
      </button>
      {isOpen && (
        <div className="settings-window" role="dialog" aria-label={texts.settings}>
          <button type="button" className="close-button" onClick={() => setIsOpen(false)} aria-label={texts.closeWindow}>×</button>
          <h2>{texts.settings}</h2>

          <section>
            <h3>{texts.treeStyle}</h3>
            <label>
              <select value={settings.tree_style} onChange={(e) => onChange({ ...settings, tree_style: e.target.value as TreeStyle })}>
                <option value="tree">{texts.treeStyleTree}</option>
                <option value="plain">{texts.treeStylePlain}</option>
              </select>
            </label>
          </section>

          <section>
            <h3>{texts.fonts}</h3>
            <label>{texts.titleFont}
              <select value={settings.title_font} onChange={(e) => onChange({ ...settings, title_font: e.target.value as FontId })}>
                {Object.entries(FONTS).map(([id, font]) => <option key={id} value={id}>{font.name}</option>)}
              </select>
            </label>
            <label>{texts.nameFont}
              <select value={settings.name_font} onChange={(e) => onChange({ ...settings, name_font: e.target.value as FontId })}>
                {Object.entries(FONTS).map(([id, font]) => <option key={id} value={id}>{font.name}</option>)}
              </select>
            </label>
          </section>

          <section>
            <h3>{texts.colors}</h3>
            <div className="presets" role="group" aria-label={texts.presets}>
              {Object.entries(PRESETS).map(([id, p]) => (
                <button key={id} type="button" className="preset" onClick={() => choosePreset(p)} title={p.name} style={{ background: p.background, color: p.text, borderColor: p.accent }}>
                  <span className="dot" style={{ background: p.accent }} aria-hidden="true" />{p.name}
                </button>
              ))}
            </div>
            <div className="color-fields">
              {([["accent", texts.accent], ["background", texts.background], ["lines", texts.lines], ["text", texts.textColor]] as [keyof ColorSet, string][]).map(([key, name]) => (
                <label key={key} className="color-field">
                  <input type="color" value={settings.colors[key]} onChange={(e) => setColor(key, e.target.value)} />
                  {name}
                </label>
              ))}
            </div>
            {findings.length > 0 && (
              <ul className="small contrast-warning" role="status">
                {findings.map((f, i) => <li key={i}>{errorText(f, language)}</li>)}
              </ul>
            )}
          </section>

          <section>
            <h3>{texts.logo}</h3>
            <div className="logo-row">
              {settings.logo && <img src={settings.logo} alt="" className="logo-preview" />}
              <label className="text-button file-button">
                {texts.chooseLogo}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={onLogo} />
              </label>
              {settings.logo && <button type="button" className="text-button" onClick={() => onChange({ ...settings, logo: null })}>{texts.removeLogo}</button>}
            </div>
            <p className="small" role={logoError ? "alert" : undefined}>{logoError || texts.logoHint}</p>
          </section>

          <section>
            <h3>{texts.availableLanguages}</h3>
            <div className="language-list">
              {languages.map((l) => (
                <label key={l} className="checkbox">
                  <input type="checkbox" checked={offered.includes(l)} onChange={() => toggleLanguage(l)} />
                  {l.toUpperCase()}
                  {l === language && <em> · {texts.shown}</em>}
                </label>
              ))}
            </div>
            <p className="small">{texts.languagesHint} {texts.browserLanguage}: {(browserLanguages[0] ?? "–").toLowerCase()}.</p>
          </section>

          <button type="button" className="text-button" onClick={() => onChange({ ...DEFAULT_SETTINGS })}>{texts.resetSettings}</button>
          {onSaveForEveryone && (
            <button type="button" className="text-button" onClick={async () => setSaveMessage(await onSaveForEveryone())}>{texts.saveForEveryone}</button>
          )}
          {saveMessage && <p className="small" role="status">{saveMessage}</p>}
          <p className="small">{texts.settingsHint}</p>
        </div>
      )}
    </div>
  );
}
