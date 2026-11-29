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

  it("closes on Escape through the app's Escape stack, and gives the key back", () => {
    render(<InspectionToolbar />);
    expect(rig.escapeHolders()).toBe(0);
    fireEvent.click(optionsButton());
    expect(rig.escapeHolders()).toBe(1);
    act(() => rig.pressEscape());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(rig.escapeHolders()).toBe(0);
  });

  it("closes on a press outside it, and stays open for one inside", () => {
    render(
      <div>
        <InspectionToolbar />
        <p>canvas</p>
      </div>,
    );
    fireEvent.click(optionsButton());
    fireEvent.pointerDown(screen.getByRole("dialog"));
    expect(screen.queryByRole("dialog")).not.toBeNull();
    fireEvent.pointerDown(screen.getByText("canvas"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
