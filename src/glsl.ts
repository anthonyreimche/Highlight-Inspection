// The stage's GLSL, written out from curve.ts so the shader and the CPU model
// share every constant.
//   pass    the decoded source with core's baseline tone undone (slUntone), or STAND_IN
//           while the camera's preview stands in for the RAW
//   inline  the inspection curve and the clipping mark, in light, over the
//           finished look

import { CLIP_AT, CLIP_LINEAR } from "./curve";
import { RAW_KEY, VIEW_KEY } from "./ids";

/** What the pass hands on while the source is the camera's preview: below any
 *  decode, and exact in half float. */
export const STAND_IN = -16384;

/** A GLSL float literal that always carries a decimal point. */
export function glslLiteral(v: number): string {
  const s = v.toPrecision(10);
  if (/e/i.test(s)) {
    const [mantissa, exponent] = s.split(/e/i);
    const m = mantissa.includes(".") ? mantissa : `${mantissa}.0`;
    return `${m}e${Number(exponent)}`;
  }
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, ".0") : `${s}.0`;
}

const lit = glslLiteral;

// On a RAW photo, a source that isn't linear is its camera preview, uploaded as
// a bitmap, and uIsFallbackPreview marks a stored preview standing in. Other
// photos have no stand-in: core raises the fallback flag for a display-referred
// bitmap too. The first read went through baselineTone wherever uApplyBaseCurve
// is set, a RAW's default look; core's slUntone undoes it, leaving the decode
// itself whatever display transform the photo uses.
export const PASS_GLSL = `if (${RAW_KEY} > ${lit(0.5)} && (uIsFallbackPreview || !uSrcLinear)) {
  c = vec3(${lit(STAND_IN)});
} else if (uApplyBaseCurve) {
  c = slUntone(c);
}`;

const pick = (v: string): string => `(${VIEW_KEY}.x > ${lit(3.5)} ? ${v}.b : ${VIEW_KEY}.x > ${lit(2.5)} ? ${v}.g : ${v}.r)`;

/** The view over the finished look, in light. The photo shows as it is while
 *  the camera's preview stands in for the RAW. */
export const INLINE_GLSL = [
  `if (${VIEW_KEY}.x > ${lit(0.5)}) {`,
  "  vec3 hiSrc = stageResult;",
  `  if (hiSrc.g > ${lit(STAND_IN / 2)}) {`,
  `    vec3 hiScaled = hiSrc * ${VIEW_KEY}.z;`,
  `    vec3 hiLit = pow(clamp(hiScaled, 0.0, 1.0), vec3(${VIEW_KEY}.y));`,
  `    bool hiOne = ${VIEW_KEY}.x > ${lit(1.5)};`,
  `    vec3 hiOut = hiOne ? vec3${pick("hiLit")} : hiLit;`,
  `    float hiTop = hiOne ? ${pick("hiScaled")} : max(hiScaled.r, max(hiScaled.g, hiScaled.b));`,
  `    c = ${VIEW_KEY}.w > ${lit(0.5)} && hiTop >= ${lit(CLIP_AT)} ? vec3(${CLIP_LINEAR.map(lit).join(", ")}) : hiOut;`,
  "  }",
  "}",
].join("\n");
