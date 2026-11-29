// The view on the CPU: how a decoded value becomes what the canvas shows.
// The GPU spec (test/gpu) holds the shader to these same functions.

import { describe, expect, it } from "vitest";
import {
  CLIP_AT,
  CLIP_LINEAR,
  FLOOR_STOPS,
  RANGES,
  baselineTone,
  exponentFor,
  inspect,
  untone,
  whiteLevel,
  type InspectView,
  type Rgb,
} from "../src/curve";

const view = (over: Partial<InspectView> = {}): InspectView => ({
  channel: "all",
  exponent: exponentFor(3),
  white: 1,
  markClipped: false,
  ...over,
});

const grey = (v: number): Rgb => [v, v, v];

describe("undoing the baseline tone", () => {
  it("gives back the decoded value across the whole range", () => {
    let worst = 0;
    for (let i = 0; i <= 2000; i++) {
      const x = i / 2000;
      worst = Math.max(worst, Math.abs(untone(baselineTone(x)) - x));
    }
    expect(worst).toBeLessThan(1e-6);
  });

  it("holds white, passes headroom through and carries values below black on the curve's line", () => {
    expect(baselineTone(1)).toBeCloseTo(1, 12);
    expect(untone(1)).toBeCloseTo(1, 9);
    expect(untone(1.65)).toBeCloseTo(1.65, 9);
    expect(untone(baselineTone(-0.02))).toBeCloseTo(-0.02, 9);
  });
});

describe("the white the view measures against", () => {
  it("is the decode's white, raised by a RAW's exposure bias", () => {
    expect(whiteLevel(undefined)).toBe(1);
    expect(whiteLevel(0)).toBe(1);
    expect(whiteLevel(-0.72)).toBeCloseTo(2 ** 0.72, 12);
    expect(whiteLevel(-2.72)).toBeCloseTo(2 ** 2.72, 12);
  });

  it("ignores a bias that isn't a number", () => {
    expect(whiteLevel(Number.NaN)).toBe(1);
    expect(whiteLevel(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe("the inspection curve", () => {
  it("offers two, three or four stops, three by default", () => {
    expect(RANGES).toEqual([2, 3, 4]);
  });

  it("draws white as white and the range's bottom at a hundredth of it, in light", () => {
    for (const range of RANGES) {
      const v = view({ exponent: exponentFor(range) });
      expect(inspect(grey(1), v)[1]).toBeCloseTo(1, 12);
      expect(inspect(grey(2 ** -range), v)[1]).toBeCloseTo(2 ** -FLOOR_STOPS, 12);
      expect(2 ** -FLOOR_STOPS).toBeCloseTo(0.01, 12);
    }
  });

  it("stretches each stop under white over more than a stop of the display", () => {
    const v = view();
    const stops = (x: number) => Math.log2(inspect(grey(x), v)[1]);
    expect(stops(0.5) - stops(1)).toBeCloseTo(-FLOOR_STOPS / 3, 9);
    expect(stops(0.5) - stops(1)).toBeLessThan(-2);
  });

  it("dims the midtones and shadows far below the plain view", () => {
    const v = view();
    expect(inspect(grey(0.18), v)[1]).toBeLessThan(0.18 / 8);
    expect(inspect(grey(0.02), v)[1]).toBeLessThan(1e-3);
  });

  it("measures against the white level", () => {
    const v = view({ white: 2 ** 0.72 });
    expect(inspect(grey(2 ** 0.72), v)[1]).toBeCloseTo(1, 12);
    expect(inspect(grey(1), v)[1]).toBeCloseTo(inspect(grey(2 ** -0.72), view())[1], 12);
  });

  it("draws black below black and white above white", () => {
    expect(inspect([-0.1, 0, 0], view())).toEqual([0, 0, 0]);
    expect(inspect(grey(3), view())).toEqual([1, 1, 1]);
  });

  it("rises with the value, channel by channel", () => {
    const v = view();
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const out = inspect(grey(i / 100), v)[0];
      expect(out).toBeGreaterThanOrEqual(prev);
      prev = out;
    }
  });
});

describe("channels", () => {
  const pixel: Rgb = [0.9, 0.5, 0.25];

  it("keeps the colour in the All view", () => {
    const [r, g, b] = inspect(pixel, view());
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(r).toBeCloseTo(0.9 ** exponentFor(3), 12);
  });

  it("shows one channel as grey", () => {
    expect(inspect(pixel, view({ channel: "red" }))).toEqual(grey(0.9 ** exponentFor(3)));
    expect(inspect(pixel, view({ channel: "green" }))).toEqual(grey(0.5 ** exponentFor(3)));
    expect(inspect(pixel, view({ channel: "blue" }))).toEqual(grey(0.25 ** exponentFor(3)));
  });
});

describe("marking clipped pixels", () => {
  const redClipped: Rgb = [0.99, 0.6, 0.4];

  it("paints core's clipping red where a channel is at white", () => {
    const v = view({ markClipped: true });
    expect(inspect(redClipped, v)).toEqual(CLIP_LINEAR);
    expect(inspect(grey(1), v)).toEqual(CLIP_LINEAR);
  });

  it("starts just under white, as core's channel recovery does", () => {
    const v = view({ markClipped: true });
    expect(CLIP_AT).toBe(0.98);
    expect(inspect(grey(0.981), v)).toEqual(CLIP_LINEAR);
    expect(inspect(grey(0.979), v)).not.toEqual(CLIP_LINEAR);
  });

  it("judges against the white level", () => {
    const v = view({ markClipped: true, white: 2 });
    expect(inspect(grey(1), v)).not.toEqual(CLIP_LINEAR);
    expect(inspect(grey(1.97), v)).toEqual(CLIP_LINEAR);
  });

  it("judges only the channel shown in a channel view", () => {
    expect(inspect(redClipped, view({ markClipped: true, channel: "red" }))).toEqual(CLIP_LINEAR);
    expect(inspect(redClipped, view({ markClipped: true, channel: "green" }))).toEqual(grey(0.6 ** exponentFor(3)));
  });

  it("is the red of sRGB (1, 0.2, 0.2), in light", () => {
    const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    expect(CLIP_LINEAR[0]).toBeCloseTo(1, 12);
    expect(CLIP_LINEAR[1]).toBeCloseTo(toLinear(0.2), 12);
    expect(CLIP_LINEAR[2]).toBeCloseTo(toLinear(0.2), 12);
  });

  it("leaves clipped pixels white while off", () => {
    expect(inspect(grey(1), view())).toEqual([1, 1, 1]);
  });
});
