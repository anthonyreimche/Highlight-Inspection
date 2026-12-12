// Highlight Inspection in the interface's language (Safelight 3.2.11, #326). Its
// text is keyed by the English: the status bar toggle and its options read it
// through api.i18n, and what it registers (the shortcut's name, Preferences ▸
// Highlight Inspection) Safelight translates under the same keys. Every locale
// file translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { React } from "../src/rt";
import { InspectionToolbar } from "../src/Toolbar";
import manifest from "../safelight.json";
import { fakeApi } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> => JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => {
  cleanup();
  deactivate();
});

/** Every key Highlight Inspection shows: what it registers, and what the
 *  toggle and its options ask for, with and without a shortcut bound. */
function shownKeys(): Set<string> {
  const keys = new Set<string>();
  const rig = fakeApi();
  activate(rig.api);
  for (const k of rig.keys) keys.add(k.label);
  for (const s of rig.settingsSections) {
    if (s.title) keys.add(s.title);
    for (const f of s.fields) {
      keys.add(f.label);
      if (f.hint) keys.add(f.hint);
      if (f.type === "select") for (const o of f.options) keys.add(o.label);
    }
  }
  keys.add(manifest.name);
  render(<InspectionToolbar />);
  fireEvent.click(screen.getByRole("button", { name: "Highlight inspection options" }));
  cleanup();
  rig.keys.length = 0;
  render(<InspectionToolbar />);
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Highlight Inspection in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels the toggle and its options in the language in use", () => {
    const fr = locale("fr");
    const rig = fakeApi({ language: "fr", messages: fr });
    activate(rig.api);
    render(<InspectionToolbar />);
    const toggle = screen.getByRole("button", { name: fr["Toggle highlight inspection"] });
    expect(toggle.textContent).toBe(fr.Inspect);
    expect(toggle.title).toBe(fr["Highlight inspection ({combo}): the RAW's top stops, with the shadows dimmed"].replace("{combo}", "Shift+H"));
    fireEvent.click(screen.getByRole("button", { name: fr["Highlight inspection options"] }));
    screen.getByRole("dialog", { name: fr["Highlight inspection options"] });
    const green = screen.getByRole("button", { name: fr.Green.charAt(0) });
    expect(green.title).toBe(fr["The green channel, as grey"]);
    screen.getByRole("button", { name: fr["3 stops"] });
    expect(screen.queryByRole("button", { name: "3 stops" })).toBeNull();
  });
});
