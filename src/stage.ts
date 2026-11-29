// The processing stage: one pass that hands on the decoded source, and the
// inspection drawn over the finished look. It is a view aid (viewOnly):
// exports, thumbnails, captures, colour pickers and the histogram draw the
// photo without it, and its values come from api.develop.setViewValues alone,
// never the photo's edit. While it is off its pass doesn't run (the bag holds
// none of its values) and its block stays in the live view's program behind
// one uniform, so turning it on builds no develop program: no dormantWhen,
// which would leave it out and rebuild the program on the first toggle.

import { INLINE_GLSL, PASS_GLSL, PASS_HELPERS } from "./glsl";
import { RAW_KEY, STAGE_ID, VIEW_KEY } from "./ids";
import type { ProcessingStageContribution } from "./safelight";

/** Over Soft Proofing's 990, under Focus Mask's 1000, so a focus mask still
 *  shows over the inspection. */
export const STAGE_PRIORITY = 995;

export function inspectionStage(id: string = STAGE_ID): ProcessingStageContribution {
  return {
    id,
    name: "Highlight Inspection",
    phase: "output-encode",
    priority: STAGE_PRIORITY,
    space: { encoding: "linear" },
    viewOnly: true,
    presetScope: "per-image",
    glsl: INLINE_GLSL,
    uniforms: [{ key: VIEW_KEY, glslType: "vec4", default: [0, 0, 0, 0] }],
    passes: [{ glsl: PASS_GLSL, helpers: PASS_HELPERS, uniforms: [{ key: RAW_KEY, glslType: "float", default: 0 }] }],
  };
}
