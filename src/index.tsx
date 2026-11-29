// Highlight Inspection, a Safelight extension (GPL-3.0-or-later).
//
// Redraws the Develop canvas from the decoded RAW rather than the camera's
// preview, with the shadows and midtones dimmed and the top stops stretched,
// all channels or one at a time, and clipped pixels marked, so what each
// highlight holds can be judged while culling. Registers the view-only stage
// (stage.ts), the status bar toggle with its options (Toolbar.tsx), a shortcut
// and the options in Preferences.

import { EXTENSION_ID, STAGE_ID, TOGGLE_ACTION, TOOLBAR_SLOT } from "./ids";
import { SETTINGS_FIELDS } from "./prefs";
import { initRuntime } from "./rt";
import type { SafelightAPI } from "./safelight";
import { inspectionStage } from "./stage";
import { InspectionToolbar } from "./Toolbar";
import { inDevelop, initView, stopView, viewStore } from "./view";

export { EXTENSION_ID };

// Null until activate() runs.
let activeHost: SafelightAPI | null = null;

export function activate(host: SafelightAPI): void {
  initRuntime(host);
  initView();
  activeHost = host;
  host.registerProcessingStage(inspectionStage());
  host.registerSlot({ id: TOOLBAR_SLOT, slot: "develop-toolbar", component: InspectionToolbar });
  host.registerKeybinding({
    id: TOGGLE_ACTION,
    label: "Highlight inspection",
    category: "Develop",
    defaultCombo: "Shift+H",
    handler: () => {
      if (inDevelop()) viewStore().getState().toggle();
    },
  });
  host.registerSettings({
    title: "Highlight Inspection",
    fields: SETTINGS_FIELDS,
    keywords: ["highlights", "clipping", "overexposure", "channels"],
  });
}

export function deactivate(): void {
  const host = activeHost;
  if (!host) return;
  activeHost = null;
  // A throw here would skip the host's sweep of this extension's
  // registrations, so a failure is logged instead.
  try {
    stopView();
    host.unregisterProcessingStage(STAGE_ID);
  } catch (err) {
    console.warn("[highlight-inspection] deactivate failed:", err);
  }
}
