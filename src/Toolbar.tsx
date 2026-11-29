// The Develop status bar's Inspect toggle, styled as the view toggles beside it
// (Assess, Proof, Focus), with a small options card above it: the channel and
// the range, saved as view preferences. Marking clipped pixels is in
// Preferences.

import { React, api } from "./rt";
import { RANGES, type Channel } from "./curve";
import { TOGGLE_ACTION } from "./ids";
import { CHANNEL_LABELS, PREF_KEYS, rangeLabel } from "./prefs";
import { viewStore } from "./view";

/** A text button in the status bar's look: muted, primary when on or hovered. */
function BarButton(props: {
  pressed?: boolean;
  expanded?: boolean;
  label: string;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const [hover, setHover] = React.useState(false);
  const { tokens } = api.ui;
  const lit = props.pressed === true || props.expanded === true || hover;
  return (
    <button
      type="button"
      onClick={props.onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      title={props.title}
      aria-label={props.label}
      aria-pressed={props.pressed}
      aria-expanded={props.expanded}
      style={{ fontSize: 10, color: lit ? tokens.textPrimary : tokens.textMuted }}
    >
      {props.children}
    </button>
  );
}

const CHANNEL_OPTIONS = (Object.keys(CHANNEL_LABELS) as Channel[]).map((value) => ({
  value,
  label: value === "all" ? CHANNEL_LABELS.all : CHANNEL_LABELS[value].charAt(0),
  title: value === "all" ? "All channels, in colour" : `The ${CHANNEL_LABELS[value].toLowerCase()} channel, as grey`,
}));

const RANGE_OPTIONS = RANGES.map((r) => ({ value: String(r), label: rangeLabel(r) }));

function Options(props: { onClose: () => void }) {
  const { Field, SegmentedControl, Stack, tokens } = api.ui;
  const prefs = viewStore()((s) => s.prefs);
  const card = React.useRef<HTMLDivElement>(null);
  const { onClose } = props;

  React.useEffect(() => {
    const away = (e: PointerEvent) => {
      const anchor = card.current?.parentElement;
      if (anchor && e.target instanceof Node && !anchor.contains(e.target)) onClose();
    };
    document.addEventListener("pointerdown", away, true);
    const giveBack = api.ui.onEscape(onClose);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      giveBack();
    };
  }, [onClose]);

  return (
    <div
      ref={card}
      role="dialog"
      aria-label="Highlight inspection options"
      style={{
        position: "absolute",
        bottom: "calc(100% + 8px)",
        right: 0,
        width: 232,
        zIndex: 60,
        padding: 10,
        borderRadius: 6,
        border: `1px solid ${tokens.border}`,
        background: tokens.surface2,
        color: tokens.textPrimary,
        boxShadow: "0 6px 20px rgba(0, 0, 0, 0.35)",
      }}
    >
      <Stack gap={8}>
        <Field label="Channel">
          <SegmentedControl value={prefs.channel} onChange={(v) => api.settings.set(PREF_KEYS.channel, v)} options={CHANNEL_OPTIONS} />
        </Field>
        <Field label="Range">
          <SegmentedControl value={String(prefs.range)} onChange={(v) => api.settings.set(PREF_KEYS.range, v)} options={RANGE_OPTIONS} />
        </Field>
      </Stack>
    </div>
  );
}

export function InspectionToolbar() {
  const store = viewStore();
  const on = store((s) => s.on);
  const toggle = store((s) => s.toggle);
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  const combo = api.keybindings.getBinding(TOGGLE_ACTION);
  return (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 3 }}>
      <BarButton
        pressed={on}
        onClick={toggle}
        label="Toggle highlight inspection"
        title={`Highlight inspection${combo ? ` (${combo})` : ""}: the RAW's top stops, with the shadows dimmed`}
      >
        Inspect
      </BarButton>
      <BarButton expanded={open} onClick={() => setOpen(!open)} label="Highlight inspection options" title="Highlight inspection options">
        ▾
      </BarButton>
      {open && <Options onClose={close} />}
    </span>
  );
}
