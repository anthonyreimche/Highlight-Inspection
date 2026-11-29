// The inspection is a view aid: on and off reach the live view as view values
// alone, never the photo's edit, so the photo isn't marked as edited and no
// history step, preset or copied setting can carry it.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { CHANNEL_CODES, RAW_KEY, VIEW_KEY, qualified } from "../src/ids";
import { exponentFor, whiteLevel } from "../src/curve";
import { DEFAULT_PREFS, PREF_KEYS, readPrefs } from "../src/prefs";
import { viewStore, viewValues } from "../src/view";
import { fakeApi, photo, type Rig } from "./support/fake-api";

let rig: Rig;
beforeEach(() => {
  rig = fakeApi();
  activate(rig.api);
});
afterEach(() => deactivate());

const toggle = () => viewStore().getState().toggle();
const last = () => rig.viewValues.at(-1);
const shown = () => last()?.[qualified(VIEW_KEY)];

describe("turning the inspection on and off", () => {
  it("starts off and hands the view nothing", () => {
    expect(viewStore().getState().on).toBe(false);
    expect(rig.viewValues).toEqual([]);
  });

  it("hands the view the stage's values, and clears them again", () => {
    toggle();
    expect(last()).toEqual(viewValues(DEFAULT_PREFS, { raw: true }));
    toggle();
    expect(last()).toBeNull();
  });

  it("never touches the photo's edit", () => {
    toggle();
    rig.api.settings.set(PREF_KEYS.channel, "red");
    toggle();
    expect(rig.develop.getState().paramBag).toEqual({});
    expect(rig.commits).toEqual([]);
  });
});

describe("the values handed over", () => {
  it("carry the channel, the curve's exponent, the white level and whether to mark clipping, in one switch", () => {
    expect(viewValues({ channel: "green", range: 2, markClipped: false }, { raw: true, rawExposureBias: -0.72 })).toEqual({
      [qualified(VIEW_KEY)]: [CHANNEL_CODES.green, exponentFor(2), 1 / whiteLevel(-0.72), 0],
      [qualified(RAW_KEY)]: 1,
    });
    expect(viewValues(DEFAULT_PREFS, { raw: false })).toEqual({
      [qualified(VIEW_KEY)]: [CHANNEL_CODES.all, exponentFor(3), 1, 1],
      [qualified(RAW_KEY)]: 0,
    });
  });

  it("never switch the stage off while on", () => {
    expect(Math.min(...Object.values(CHANNEL_CODES))).toBeGreaterThan(0.5);
  });

  it("follow the preferences while on", () => {
    toggle();
    rig.api.settings.set(PREF_KEYS.channel, "blue");
    rig.api.settings.set(PREF_KEYS.range, "4");
    rig.api.settings.set(PREF_KEYS.markClipped, false);
    expect(shown()).toEqual([CHANNEL_CODES.blue, exponentFor(4), 1, 0]);
  });

  it("wait while off", () => {
    rig.api.settings.set(PREF_KEYS.channel, "red");
    expect(rig.viewValues).toEqual([]);
  });

  it("follow the open photo's exposure bias", () => {
    toggle();
    rig.develop.setState({ photoId: "p2" });
    expect((shown() as number[])[2]).toBe(1 / whiteLevel(-0.72));
    rig.catalog.setState({ photos: [photo("p1"), photo("p2", -1.72)] });
    expect((shown() as number[])[2]).toBe(1 / whiteLevel(-1.72));
  });

  // The decode writes a bias it learns onto the photo it holds, without a
  // catalogue store update; the RAW's first frame follows it.
  it("pick up a bias the decode learned once the RAW draws", () => {
    toggle();
    const p1 = rig.catalog.getState().photos[0];
    p1.exif = { ...p1.exif, rawExposureBias: -2.72 };
    rig.develop.setState({ sourceSize: { width: 3000, height: 2000, fullWidth: 6000, fullHeight: 4000, native: true } });
    expect((shown() as number[])[2]).toBe(1 / whiteLevel(-2.72));
  });

  it("say whether the open photo is a RAW, by its name", () => {
    rig.catalog.setState({ photos: [photo("p1", undefined, "IMG_0001.JPG"), photo("p2")] });
    toggle();
    expect(last()?.[qualified(RAW_KEY)]).toBe(0);
    rig.develop.setState({ photoId: "p2" });
    expect(last()?.[qualified(RAW_KEY)]).toBe(1);
  });

  it("aren't handed again for a change that changes none of them", () => {
    toggle();
    const calls = rig.viewValues.length;
    rig.catalog.setState({ photos: [...rig.catalog.getState().photos] });
    rig.develop.setState({ paramBag: { other: 1 } });
    expect(rig.viewValues).toHaveLength(calls);
  });
});

describe("stored preferences", () => {
  it("fall back to the defaults when missing or malformed", () => {
    expect(readPrefs(rig.api.settings)).toEqual(DEFAULT_PREFS);
    rig.api.settings.set(PREF_KEYS.channel, "toString");
    rig.api.settings.set(PREF_KEYS.range, "7");
    rig.api.settings.set(PREF_KEYS.markClipped, "yes");
    expect(readPrefs(rig.api.settings)).toEqual(DEFAULT_PREFS);
  });

  it("read the range as Preferences stores it, or as a number", () => {
    rig.api.settings.set(PREF_KEYS.range, "2");
    expect(readPrefs(rig.api.settings).range).toBe(2);
    rig.api.settings.set(PREF_KEYS.range, 4);
    expect(readPrefs(rig.api.settings).range).toBe(4);
  });

  it("start at all channels, three stops, clipping marked", () => {
    expect(DEFAULT_PREFS).toEqual({ channel: "all", range: 3, markClipped: true });
  });
});
