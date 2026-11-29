// The stage on the real renderer. Run via `npm run test:gpu` (run.cjs copies
// this file into a SafeLight checkout and runs it under its headless
// Chromium + SwiftShader rig). What the CPU suite cannot check:
//  • core's stage contract takes the stage without a warning;
//  • the copy of core's baseline tone is core's, and the pass, compiled with
//    the host's namespacing, hands on the decode itself whether or not the
//    photo's display transform keeps the baseline;
//  • the view drawn over the live view is the CPU model's (curve.ts), for
//    every channel, both ranges' ends, a raised white level and the mark;
//  • the camera's preview standing in for the RAW is never inspected;
//  • the view is a view aid: off, it draws nothing; a float capture, the
//    histogram and any renderer that doesn't draw for the eye (the export's,
//    the thumbnails') draw the photo exactly as without the stage.

import { describe, expect, it } from "vitest";
import { BASELINE, baselineTone, inspect, whiteLevel, exponentFor, type Rgb } from "@hi/curve";
import { EXTENSION_ID } from "@hi/ids";
import { DEFAULT_PREFS, type Prefs } from "@hi/prefs";
import { inspectionStage } from "@hi/stage";
import { viewValues } from "@hi/view";
import { CURRENT_PROCESS_VERSION } from "@/catalog/process-version";
import { checkStageContract } from "@/extensions/stage-validation";
import type { ProcessingStageContribution } from "@/extensions/types";
import { baselineTone as coreBaselineTone } from "@/rendering/baseline-tone";
import type { ResolvedPipeline } from "@/extensions/pipelines";
import type { WebGLRenderer, WebGLRendererOpts } from "@/rendering/webgl/renderer";
import { OPEN_PROBE, floatImage, glHarness, identityParams, toHalf, withRenderer, type FloatImage } from "@/rendering/webgl/webgl.test-support";

const LINEAR = { encoding: "linear", primaries: "rec709" } as const;
const PARAMS = identityParams({ processVersion: CURRENT_PROCESS_VERSION });
const RAW = { raw: true } as const;

/** OPEN_PROBE with the RAW baseline kept, as the stock display transform keeps it. */
const RAW_PIPE: ResolvedPipeline = { ...OPEN_PROBE, id: "hitest.raw", skipBaseCurve: false, sig: "hitest.raw" };

const W = 96;
const H = 64;

/** Every channel from below black to past a raised white along x, a different
 *  mix of them on each row, so each channel's clip and the curve's whole range
 *  show. */
const SCENE: FloatImage = floatImage(W, H, (x, y) => {
  const t = -0.05 + (1.9 * x) / (W - 1);
  const row = y / (H - 1);
  return [t, t * (0.35 + 0.65 * row), t * (1 - 0.8 * row)];
});

/** The decoded value at pixel i, as the half-float source holds it. */
const source = (image: FloatImage, i: number): Rgb => [toHalf(image.data[4 * i]), toHalf(image.data[4 * i + 1]), toHalf(image.data[4 * i + 2])];

function withScene<T>(
  opts: Partial<WebGLRendererOpts>,
  bag: Record<string, unknown>,
  fn: (r: WebGLRenderer) => T,
  { image = SCENE, standIn = false }: { image?: Parameters<WebGLRenderer["setImage"]>[0]; standIn?: boolean } = {},
): T {
  return withRenderer({ pipeline: RAW_PIPE, stages: [], ...opts }, (renderer) => {
    renderer.setImage(image, undefined, standIn);
    renderer.setParams(PARAMS);
    renderer.setContributedParams(bag);
    return fn(renderer);
  });
}

/** The canvas, RGBA8 rows from the top. */
function canvasPixels(): { data: Uint8Array; width: number; height: number } {
  const { canvas, gl } = glHarness();
  const { width, height } = canvas;
  const raw = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, raw);
  const data = new Uint8Array(raw.length);
  for (let y = 0; y < height; y++) data.set(raw.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
  return { data, width, height };
}

const rendered = (r: WebGLRenderer) => {
  r.render();
  return canvasPixels();
};

function stats(diffs: number[]): { max: number; p99: number } {
  const sorted = [...diffs].sort((a, b) => b - a);
  return { max: sorted[0], p99: sorted[Math.floor(sorted.length / 100)] };
}

const encode = (v: number): number => {
  const c = Math.min(Math.max(v, 0), 1);
  return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
};

/** The stage with its result drawn plainly, so a capture reads the pass. */
function probeStage(): ProcessingStageContribution {
  return { ...inspectionStage("hitest.probe"), viewOnly: false, glsl: "c = stageResult;" };
}
const PROBE_BAG = { "hitest.probe.hiView": [1, 1, 1, 0] };

describe("Highlight Inspection on the GPU", () => {
  it("passes core's stage contract without a warning", () => {
    expect(checkStageContract(inspectionStage(), EXTENSION_ID)).toMatchObject({ error: null, warnings: [] });
  });

  it("carries core's own baseline tone", () => {
    for (let i = -20; i <= 140; i++) expect(baselineTone(i / 100)).toBeCloseTo(coreBaselineTone(i / 100), 12);
    expect(Object.values(BASELINE)).toHaveLength(7);
  });

  it.each([
    ["the baseline kept", RAW_PIPE],
    ["the baseline left out by the display transform", OPEN_PROBE],
  ])("hands on the decode itself with %s", (_, pipeline) => {
    const frame = withScene({ pipeline, stages: [probeStage()] }, PROBE_BAG, (r) => r.readFloatFrame("pre-output", Infinity, LINEAR));
    expect(frame).not.toBeNull();
    if (!frame) return;
    expect([frame.width, frame.height]).toEqual([W, H]);
    const diffs: number[] = [];
    for (let i = 0; i < W * H; i++) {
      const want = source(SCENE, i);
      for (let c = 0; c < 3; c++) diffs.push(Math.abs(frame.data[4 * i + c] - want[c]) / Math.max(Math.abs(want[c]), 0.01));
    }
    const s = stats(diffs);
    console.log(`[hi-gpu] decode with ${_}: relative max ${s.max.toExponential(2)} p99 ${s.p99.toExponential(2)}`);
    expect(s.max).toBeLessThan(4e-3);
  });

  describe("the view over the live view", () => {
    const LIVE: Partial<WebGLRendererOpts> = { stages: [inspectionStage()], drawsViewStages: true };

    const cases: [string, Prefs, number | undefined][] = [
      ["all channels", DEFAULT_PREFS, undefined],
      ["all channels, clipping not marked", { ...DEFAULT_PREFS, markClipped: false }, undefined],
      ["the red channel over two stops", { channel: "red", range: 2, markClipped: true }, undefined],
      ["the green channel over four stops", { channel: "green", range: 4, markClipped: true }, undefined],
      ["the blue channel", { ...DEFAULT_PREFS, channel: "blue" }, undefined],
      ["a Fujifilm DR200 white", DEFAULT_PREFS, -0.72],
    ];

    it.each(cases)("is the model's, for %s", (what, prefs, bias) => {
      const got = withScene(LIVE, viewValues(prefs, { raw: true, rawExposureBias: bias }), rendered);
      expect([got.width, got.height]).toEqual([W, H]);
      const view = { channel: prefs.channel, exponent: exponentFor(prefs.range), white: whiteLevel(bias), markClipped: prefs.markClipped };
      const diffs: number[] = [];
      let marked = 0;
      for (let i = 0; i < W * H; i++) {
        const src = source(SCENE, i);
        // Half-float rounding may put a value right at the threshold either side.
        if (src.some((v) => Math.abs(v / view.white - 0.98) < 0.004)) continue;
        const want = inspect(src, view);
        if (prefs.markClipped && want[1] < 0.1 && want[0] === 1) marked++;
        for (let c = 0; c < 3; c++) diffs.push(Math.abs(got.data[4 * i + c] - encode(want[c])));
      }
      const s = stats(diffs);
      console.log(`[hi-gpu] ${what}: max ${s.max.toFixed(2)} p99 ${s.p99.toFixed(2)} (8-bit levels); ${marked} px marked`);
      expect(s.max).toBeLessThanOrEqual(2);
      if (prefs.markClipped) expect(marked).toBeGreaterThan(0);
    });

    it("leaves the camera's preview standing in for the RAW as it is", () => {
      const plain = withScene({}, {}, rendered, { standIn: true });
      const inspected = withScene(LIVE, viewValues(DEFAULT_PREFS, RAW), rendered, { standIn: true });
      // The stage's block still takes the colour to light and back: a level at most.
      const diffs = Array.from(inspected.data, (v, i) => Math.abs(v - plain.data[i]));
      expect(Math.max(...diffs)).toBeLessThanOrEqual(1);
      // Once the RAW is in, the same values redraw it.
      const raw = withScene({}, {}, rendered);
      const rawInspected = withScene(LIVE, viewValues(DEFAULT_PREFS, RAW), rendered);
      expect(Math.max(...Array.from(rawInspected.data, (v, i) => Math.abs(v - raw.data[i])))).toBeGreaterThan(50);
    });

    // Develop uploads a RAW's camera preview as an ordinary bitmap, as it does a JPEG.
    it("leaves the camera's preview bitmap of a RAW as it is, and inspects a JPEG's", async () => {
      const bytes = new Uint8ClampedArray(W * H * 4);
      for (let i = 0; i < W * H; i++) {
        for (let c = 0; c < 3; c++) bytes[4 * i + c] = Math.round(encode(SCENE.data[4 * i + c]));
        bytes[4 * i + 3] = 255;
      }
      const bitmap = await createImageBitmap(new ImageData(bytes, W, H), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
      const image = bitmap;
      const plain = withScene({}, {}, rendered, { image });
      const preview = withScene(LIVE, viewValues(DEFAULT_PREFS, RAW), rendered, { image });
      const jpeg = withScene(LIVE, viewValues(DEFAULT_PREFS, { raw: false }), rendered, { image });
      const furthest = (got: { data: Uint8Array }) => Math.max(...Array.from(got.data, (v, i) => Math.abs(v - plain.data[i])));
      const lit = Array.from(plain.data).filter((v, i) => i % 4 !== 3 && v > 0).length;
      console.log(`[hi-gpu] bitmap: ${plain.width}×${plain.height}, ${lit} lit channel values; RAW preview within ${furthest(preview)} of plain, JPEG inspected by up to ${furthest(jpeg)}`);
      expect(furthest(preview)).toBeLessThanOrEqual(1);
      expect(furthest(jpeg)).toBeGreaterThan(50);
    });

    it("inspects the RAW once it replaces the preview in the same view", () => {
      const fresh = withScene(LIVE, viewValues(DEFAULT_PREFS, RAW), rendered);
      const replaced = withScene(
        LIVE,
        viewValues(DEFAULT_PREFS, RAW),
        (r) => {
          r.render();
          r.setImage(SCENE);
          return rendered(r);
        },
        { standIn: true },
      );
      expect(Array.from(replaced.data)).toEqual(Array.from(fresh.data));
    });

    it("draws nothing while off", () => {
      const plain = withScene({}, {}, rendered);
      const off = withScene(LIVE, {}, rendered);
      expect(Array.from(off.data)).toEqual(Array.from(plain.data));
    });
  });

  describe("as a view aid", () => {
    const ON = viewValues(DEFAULT_PREFS, RAW);
    const stages = [inspectionStage()];

    it("stays out of a float capture and the histogram of the live view", () => {
      const measure = (r: WebGLRenderer) => {
        r.render();
        return { frame: r.readFloatFrame("output"), histogram: r.computeHistogram() };
      };
      const without = withScene({}, {}, measure);
      const withView = withScene({ stages, drawsViewStages: true }, ON, measure);
      expect(Array.from(withView.frame?.data ?? [])).toEqual(Array.from(without.frame?.data ?? [1]));
      expect(Array.from(withView.histogram.r)).toEqual(Array.from(without.histogram.r));
      expect(Array.from(withView.histogram.b)).toEqual(Array.from(without.histogram.b));
    });

    it("stays out of an export or a thumbnail, even with its values in the bag", () => {
      const plain = withScene({}, {}, rendered);
      const withValues = withScene({ stages }, ON, rendered);
      expect(Array.from(withValues.data)).toEqual(Array.from(plain.data));
    });

    it("draws in the live view's frame from the same bag", () => {
      const plain = withScene({}, {}, rendered);
      const live = withScene({ stages, drawsViewStages: true }, ON, rendered);
      expect(Array.from(live.data)).not.toEqual(Array.from(plain.data));
    });
  });
});
