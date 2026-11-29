// The extension's ids and its stage's key. The key starts with `hi`: the host
// rewrites uniform keys wherever they appear as whole words in the stage's
// GLSL, so a key must not collide with a GLSL name.

import type { Channel } from "./curve";

export const EXTENSION_ID = "highlight-inspection";
export const STAGE_ID = `${EXTENSION_ID}.stage`;
export const TOGGLE_ACTION = `${EXTENSION_ID}.toggle`;
export const TOOLBAR_SLOT = `${EXTENSION_ID}.toolbar`;

/** The stage's one uniform, which the live view binds every frame, on or off:
 *  x the channel (0 while off, else CHANNEL_CODES), y the curve's exponent,
 *  z one over the white level, w 1 to mark clipped pixels. */
export const VIEW_KEY = "hiView";

/** The pass's uniform: 1 while the open photo is a RAW (api.library.isRawName),
 *  whose camera preview reaches the GPU as a bitmap until the decode lands. */
export const RAW_KEY = "hiRaw";

export const CHANNEL_CODES: Readonly<Record<Channel, number>> = { all: 1, red: 2, green: 3, blue: 4 };

export const qualified = (key: string): string => `${STAGE_ID}.${key}`;
