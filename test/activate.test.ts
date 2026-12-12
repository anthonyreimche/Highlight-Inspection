// What activate() registers, all named under the manifest's id, and what
// deactivate() takes down.

import { afterEach, describe, expect, it } from "vitest";
import manifest from "../safelight.json";
import pkg from "../package.json";
import { activate, deactivate } from "../src/index";
import { EXTENSION_ID, STAGE_ID, TOGGLE_ACTION, TOOLBAR_SLOT } from "../src/ids";
import { PREF_KEYS, SETTINGS_FIELDS } from "../src/prefs";
import { InspectionToolbar } from "../src/Toolbar";
import { viewStore } from "../src/view";
import { fakeApi } from "./support/fake-api";

afterEach(() => deactivate());

describe("activate", () => {
  it("registers the view-only stage", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.stages.map((s) => [s.id, s.viewOnly])).toEqual([[STAGE_ID, true]]);
  });

  it("puts the toggle in the Develop status bar", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.slots).toEqual([{ id: TOOLBAR_SLOT, slot: "develop-toolbar", component: InspectionToolbar }]);
  });

  it("binds Shift+H, which toggles the inspection in Develop only", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.keys.map((k) => [k.id, k.defaultCombo, k.category])).toEqual([[TOGGLE_ACTION, "Shift+H", "Develop"]]);
    rig.keys[0].handler();
    expect(viewStore().getState().on).toBe(true);
    rig.nav.module = "library";
    rig.keys[0].handler();
    expect(viewStore().getState().on).toBe(true);
  });

  it("offers the channel, the range and the clipping mark in Preferences", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.settingsSections).toHaveLength(1);
    expect(rig.settingsSections[0].fields).toBe(SETTINGS_FIELDS);
    expect(SETTINGS_FIELDS.map((f) => [f.key, f.type, f.default])).toEqual([
      [PREF_KEYS.channel, "select", "all"],
      [PREF_KEYS.range, "select", "3"],
      [PREF_KEYS.markClipped, "boolean", true],
    ]);
  });

  it("takes the inspection down when stopped", () => {
    const rig = fakeApi();
    activate(rig.api);
    viewStore().getState().toggle();
    deactivate();
    expect(rig.viewValues.at(-1)).toBeNull();
    expect(rig.unregistered).toEqual([STAGE_ID]);
  });
});

describe("the manifest", () => {
  it("names the contributions' id and needs a build with view-only stages", () => {
    expect(EXTENSION_ID).toBe(manifest.id);
    expect(STAGE_ID.startsWith(`${manifest.id}.`)).toBe(true);
    // api.library.isRawName (3.2.9) and api.i18n (3.2.11).
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("says the same version as package.json", () => {
    expect(manifest.version).toBe("1.1.0");
    expect(pkg.version).toBe(manifest.version);
  });

  it("names no other program", () => {
    const text = `${manifest.description} ${manifest.keywords.join(" ")}`.toLowerCase();
    for (const name of ["fastrawviewer", "rawdigger", "lightroom", "darktable", "photoshop"]) expect(text).not.toContain(name);
  });
});
