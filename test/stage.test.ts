// The stage contract the host relies on. Unit tests can't run GLSL; the GPU
// spec (test/gpu) renders it.

import { describe, expect, it } from "vitest";
import { RAW_KEY, STAGE_ID, VIEW_KEY } from "../src/ids";
import { STAND_IN, glslLiteral } from "../src/glsl";
import { STAGE_PRIORITY, inspectionStage } from "../src/stage";

const stage = inspectionStage();
const passes = stage.passes ?? [];

/** Texture reads in a piece of GLSL. */
const reads = (glsl: string): number => (glsl.match(/\b(readPrev|readSource|fetchInput|texture|textureLod|texelFetch)\(/g) ?? []).length;

describe("the stage", () => {
  it("is a view aid drawn over the finished look, under the focus mask", () => {
    expect(stage).toMatchObject({ id: STAGE_ID, phase: "output-encode", viewOnly: true });
    // Soft Proofing draws at 990 and Focus Mask at 1000.
    expect(STAGE_PRIORITY).toBeGreaterThan(990);
    expect(STAGE_PRIORITY).toBeLessThan(1000);
    expect(stage.priority).toBe(STAGE_PRIORITY);
  });

  it("works in light, so the curve and the white level are plain ratios", () => {
    expect(stage.space).toEqual({ encoding: "linear" });
  });

  it("reads the decoded source, before any edit", () => {
    expect(stage.reads ?? "source").toBe("source");
  });

  it("stays in the live view's program while off, so turning it on builds no develop program, and draws nothing until then", () => {
    expect(stage.dormantWhen).toBeUndefined();
    expect(stage.uniforms).toEqual([{ key: VIEW_KEY, glslType: "vec4", default: [0, 0, 0, 0] }]);
    expect(stage.glsl.trim().startsWith(`if (${VIEW_KEY}.x > 0.5) {`)).toBe(true);
  });

  it("is kept out of presets", () => {
    expect(stage.presetScope).toBe("per-image");
  });
});

describe("its pass", () => {
  it("is one draw that reads nothing past the texel the host hands it", () => {
    expect(passes).toHaveLength(1);
    expect(passes[0].iterations ?? 1).toBe(1);
    expect(reads(passes[0].glsl) + reads(passes[0].helpers ?? "")).toBe(0);
  });

  it("is told whether the photo is a RAW, as its one uniform", () => {
    expect(passes[0].uniforms).toEqual([{ key: RAW_KEY, glslType: "float", default: 0 }]);
  });

  it("undoes the baseline tone with core's own inverse, only where core applied it", () => {
    expect(passes[0].glsl).toMatch(/\buApplyBaseCurve\b/);
    expect(passes[0].glsl).toContain("c = slUntone(c);");
    expect(passes[0].helpers).toBeUndefined();
  });

  it("marks the camera's preview standing in for the RAW, so the view never inspects it", () => {
    // The preview reaches the GPU as a bitmap: a source that isn't linear, on a RAW photo.
    expect(passes[0].glsl).toMatch(/\buSrcLinear\b/);
    expect(passes[0].glsl).toMatch(new RegExp(`\\b${RAW_KEY}\\b`));
    expect(passes[0].glsl).toMatch(/\buIsFallbackPreview\b/);
    // Only a RAW photo has a stand-in: core also raises the fallback flag for a
    // display-referred bitmap, such as a JPEG read through an input profile.
    expect(passes[0].glsl.split("\n")[0]).toBe(`if (${RAW_KEY} > 0.5 && (uIsFallbackPreview || !uSrcLinear)) {`);
    expect(passes[0].glsl).toContain(glslLiteral(STAND_IN));
    expect(stage.glsl).toContain(glslLiteral(STAND_IN / 2));
    // Below anything a decode holds, and exact in half float.
    expect(STAND_IN).toBeLessThan(-1000);
    expect(Math.log2(-STAND_IN) % 1).toBe(0);
  });
});

describe("its GLSL", () => {
  it("reads the result once a pixel, inside the switch", () => {
    expect(reads(stage.glsl)).toBe(0);
    expect(stage.glsl.match(/\bstageResult\b/g)).toHaveLength(1);
  });

  it("writes float literals GLSL ES accepts", () => {
    expect(glslLiteral(1)).toBe("1.0");
    expect(glslLiteral(-16384)).toBe("-16384.0");
    expect(Number(glslLiteral(1.5e-9))).toBe(1.5e-9);
    for (const glsl of [stage.glsl, passes[0].glsl, passes[0].helpers ?? ""]) {
      // A bare integer next to a float operator is a compile error in GLSL ES.
      expect(glsl).not.toMatch(/(?<![\w.])\d+\s*[*/]|(?<![eE])[*/+-]\s*\d+(?![\d.eE])\s*[*;),]/);
    }
  });
});
