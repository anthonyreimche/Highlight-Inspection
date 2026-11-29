// The view preferences, kept in api.settings: the channel shown, how many
// stops under white the view spreads over the display, and whether clipped
// pixels are marked. They are the person's, not the photo's, so they never
// reach an edit, a preset or the history. The range is stored as Preferences'
// select stores it, a string.

import { RANGES, type Channel, type Range } from "./curve";
import type { SafelightAPI, SettingsField } from "./safelight";

export interface Prefs {
  channel: Channel;
  range: Range;
  markClipped: boolean;
}

export const PREF_KEYS = { channel: "channel", range: "range", markClipped: "markClipped" } as const;

export const DEFAULT_PREFS: Prefs = { channel: "all", range: 3, markClipped: true };

export const CHANNEL_LABELS: Readonly<Record<Channel, string>> = { all: "All", red: "Red", green: "Green", blue: "Blue" };

const isChannel = (v: unknown): v is Channel => typeof v === "string" && Object.hasOwn(CHANNEL_LABELS, v);

function asRange(v: unknown): Range | undefined {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return RANGES.find((r) => r === n);
}

export const rangeLabel = (range: Range): string => `${range} stops`;

/** The stored preferences, each one that is missing or malformed at its default. */
export function readPrefs(settings: SafelightAPI["settings"]): Prefs {
  const channel: unknown = settings.get(PREF_KEYS.channel, DEFAULT_PREFS.channel);
  const range: unknown = settings.get(PREF_KEYS.range, String(DEFAULT_PREFS.range));
  const markClipped: unknown = settings.get(PREF_KEYS.markClipped, DEFAULT_PREFS.markClipped);
  return {
    channel: isChannel(channel) ? channel : DEFAULT_PREFS.channel,
    range: asRange(range) ?? DEFAULT_PREFS.range,
    markClipped: typeof markClipped === "boolean" ? markClipped : DEFAULT_PREFS.markClipped,
  };
}

/** The same preferences in Preferences ▸ Extensions, with the clipping mark. */
export const SETTINGS_FIELDS: SettingsField[] = [
  {
    key: PREF_KEYS.channel,
    label: "Channel",
    hint: "Show all three colour channels, or one of them as grey.",
    type: "select",
    default: DEFAULT_PREFS.channel,
    options: (Object.keys(CHANNEL_LABELS) as Channel[]).map((value) => ({ value, label: CHANNEL_LABELS[value] })),
  },
  {
    key: PREF_KEYS.range,
    label: "Range",
    hint: "How many stops under white fill the display. Fewer stretch the brightest highlights further.",
    type: "select",
    default: String(DEFAULT_PREFS.range),
    options: RANGES.map((r) => ({ value: String(r), label: rangeLabel(r) })),
  },
  {
    key: PREF_KEYS.markClipped,
    label: "Mark clipped",
    hint: "Paint pixels whose channel reached white in red.",
    type: "boolean",
    default: DEFAULT_PREFS.markClipped,
  },
];
