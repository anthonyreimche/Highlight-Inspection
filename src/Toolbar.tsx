// The Develop status bar's Inspect toggle, in the kit's look of the view toggles
// beside it (Assess, Proof, Focus), with core's popover above it for the options:
// the channel and the range, saved as view preferences. Marking clipped pixels
// is in Preferences.

import { React, api } from "./rt";
import { RANGES, type Channel } from "./curve";
import { TOGGLE_ACTION } from "./ids";
import { CHANNEL_LABELS, PREF_KEYS, rangeLabel } from "./prefs";
import { viewStore } from "./view";

const CHANNEL_OPTIONS = (Object.keys(CHANNEL_LABELS) as Channel[]).map((value) => ({
  value,
  label: value === "all" ? CHANNEL_LABELS.all : CHANNEL_LABELS[value].charAt(0),
  title: value === "all" ? "All channels, in colour" : `The ${CHANNEL_LABELS[value].toLowerCase()} channel, as grey`,
}));

// A StatusButton's hit box overhangs it by 4 px a side, so two of them touch,
// without overlapping, at core's own status-bar spacing.
const STATUS_GAP = 8;

const RANGE_OPTIONS =RANGES.map((r) => ({ value: String(r), label: rangeLabel(r) }));

function Options(props: { onClose: () => void }) {
  const { Button, Field, Row, SegmentedControl, Stack } = api.ui;
  const prefs = viewStore()((s) => s.prefs);
  return (
    <Stack gap={8}>
      <Row justify="flex-end">
        <Button variant="ghost" size="sm" aria-label="Close" title="Close" onClick={props.onClose}>
          ✕
        </Button>
      </Row>
      <Field label="Channel">
        <SegmentedControl value={prefs.channel} onChange={(v) => api.settings.set(PREF_KEYS.channel, v)} options={CHANNEL_OPTIONS} />
      </Field>
      <Field label="Range">
        <SegmentedControl value={String(prefs.range)} onChange={(v) => api.settings.set(PREF_KEYS.range, v)} options={RANGE_OPTIONS} />
      </Field>
    </Stack>
  );
}

export function InspectionToolbar() {
  const store = viewStore();
  const on = store((s) => s.on);
  const toggle = store((s) => s.toggle);
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  const pair = React.useRef<HTMLSpanElement>(null);
  const { StatusButton } = api.ui;
  const { Popover } = api.components;
  const combo = api.keybindings.getBinding(TOGGLE_ACTION);
  return (
    <span ref={pair} style={{ display: "inline-flex", alignItems: "center", gap: STATUS_GAP }}>
      <StatusButton
        pressed={on}
        onClick={toggle}
        aria-label="Toggle highlight inspection"
        title={`Highlight inspection${combo ? ` (${combo})` : ""}: the RAW's top stops, with the shadows dimmed`}
      >
        Inspect
      </StatusButton>
      <StatusButton expanded={open} onClick={() => setOpen(!open)} aria-label="Highlight inspection options" title="Highlight inspection options">
        ▾
      </StatusButton>
      <Popover open={open} onClose={close} ariaLabel="Highlight inspection options" anchor={pair} placement="top-end" width={232}>
        <Options onClose={close} />
      </Popover>
    </span>
  );
}
