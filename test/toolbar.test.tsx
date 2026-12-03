// The status bar's Inspect toggle and its options card.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { PREF_KEYS } from "../src/prefs";
import { React } from "../src/rt";
import { InspectionToolbar } from "../src/Toolbar";
import { viewStore } from "../src/view";
import { fakeApi, type Rig } from "./support/fake-api";

let rig: Rig;
beforeEach(() => {
  rig = fakeApi();
  activate(rig.api);
});
afterEach(() => {
  cleanup();
  deactivate();
});

const toggleButton = () => screen.getByRole("button", { name: "Toggle highlight inspection" });
const optionsButton = () => screen.getByRole("button", { name: "Highlight inspection options" });
const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("the Inspect toggle", () => {
  it("turns the inspection on and off, and shows which", () => {
    render(<InspectionToolbar />);
    expect(toggleButton().textContent).toBe("Inspect");
    expect(toggleButton().getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggleButton());
    expect(viewStore().getState().on).toBe(true);
    expect(toggleButton().getAttribute("aria-pressed")).toBe("true");
    expect(rig.viewValues).toHaveLength(1);
    fireEvent.click(toggleButton());
    expect(rig.viewValues.at(-1)).toBeNull();
  });

  it("says what it does and names its shortcut", () => {
    render(<InspectionToolbar />);
    expect(toggleButton().title).toBe("Highlight inspection (Shift+H): the RAW's top stops, with the shadows dimmed");
  });

  it("is the kit's status-bar word, as its options trigger is", () => {
    render(<InspectionToolbar />);
    expect(toggleButton().hasAttribute("data-status-button")).toBe(true);
    expect(optionsButton().hasAttribute("data-status-button")).toBe(true);
    expect(optionsButton().getAttribute("aria-expanded")).toBe("false");
  });

  it("sits beside its ▾ with hit boxes that touch, as core spaces its status words", () => {
    render(<InspectionToolbar />);
    // Each status word's hit box overhangs its layout box by 4 px a side, so two
    // touch, and never overlap, 8 px apart: core's Fit and zoom stops (gap-2).
    const pair = toggleButton().parentElement;
    expect(pair?.contains(optionsButton())).toBe(true);
    expect(pair?.style.gap).toBe("8px");
  });

  it("follows the shortcut", () => {
    render(<InspectionToolbar />);
    act(() => rig.keys[0].handler());
    expect(toggleButton().getAttribute("aria-pressed")).toBe("true");
  });
});

describe("the options card", () => {
  it("opens with the channel and the range", () => {
    render(<InspectionToolbar />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(optionsButton());
    screen.getByRole("dialog", { name: "Highlight inspection options" });
    expect(["All", "R", "G", "B"].map(pressed)).toEqual(["true", "false", "false", "false"]);
    expect(["2 stops", "3 stops", "4 stops"].map(pressed)).toEqual(["false", "true", "false"]);
  });

  it("saves each change as a view preference, as Preferences stores it", () => {
    render(<InspectionToolbar />);
    fireEvent.click(optionsButton());
    fireEvent.click(screen.getByRole("button", { name: "G" }));
    fireEvent.click(screen.getByRole("button", { name: "2 stops" }));
    expect(Object.fromEntries(rig.settings)).toEqual({ [PREF_KEYS.channel]: "green", [PREF_KEYS.range]: "2" });
    expect(viewStore().getState().prefs).toEqual({ channel: "green", range: 2, markClipped: true });
    expect(pressed("G")).toBe("true");
    expect(rig.develop.getState().paramBag).toEqual({});
  });

  it("is core's popover, opening above the pair of buttons", () => {
    render(<InspectionToolbar />);
    fireEvent.click(optionsButton());
    expect(optionsButton().getAttribute("aria-expanded")).toBe("true");
    const props = rig.popover();
    expect(props).toMatchObject({ open: true, ariaLabel: "Highlight inspection options", placement: "top-end", width: 232 });
    const anchor = props?.anchor?.current;
    expect(anchor?.contains(toggleButton())).toBe(true);
    expect(anchor?.contains(optionsButton())).toBe(true);
  });

  it("closes when the popover asks, as on Esc or a press outside it", () => {
    render(<InspectionToolbar />);
    fireEvent.click(optionsButton());
    act(() => rig.popover()?.onClose());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(optionsButton().getAttribute("aria-expanded")).toBe("false");
  });

  it("closes with its ✕ and with the ▾ that opened it", () => {
    render(<InspectionToolbar />);
    fireEvent.click(optionsButton());
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(optionsButton());
    fireEvent.click(optionsButton());
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
