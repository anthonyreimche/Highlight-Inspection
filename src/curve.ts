// The inspection on the CPU, value for value as the stage's GLSL (glsl.ts)
// computes it, so the unit tests can pin what the canvas shows and the GPU
// spec can hold the shader to it.
//
// The view reads the decoded source and measures every channel against the
// decode's white: what the sensor recorded, before the default look and every
// edit. Each stop under white is stretched over FLOOR_STOPS / range stops of
// the display, so the top `range` stops fill it and everything darker fades
// towards black.

export type Rgb = readonly [number, number, number];

export type Channel = "all" | "red" | "green" | "blue";

export const RANGES = [2, 3, 4] as const;
export type Range = (typeof RANGES)[number];

/** Stops of the display, in light, that the range's bottom lands under white: 1 %. */
export const FLOOR_STOPS = Math.log2(100);

/** Where a channel reads as clipped, as a share of white: core's own channel
 *  reconstruction starts here (uClipThreshold). */
export const CLIP_AT = 0.98;

const srgbToLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** Core's highlight clipping red, sRGB (1, 0.2, 0.2), in light. */
export const CLIP_LINEAR: Rgb = [1, srgbToLinear(0.2), srgbToLinear(0.2)];

// Core's baseline tone for RAW sources (src/rendering/baseline-tone.ts), which
// a pass's first read applies on top of the decode. G = A + B + C - D - E - F,
// rounded as core rounds it, so f(1) = 1.
export const BASELINE = { A: 0.5323, B: 1.2015, C: 0.0293, D: -0.4781, E: 1.9616, F: 0.2281, G: 0.0515 } as const;

/** Newton steps that undo the baseline tone; six reach 1e-7 everywhere. */
export const UNTONE_STEPS = 6;

const { A, B, C, D, E, F, G } = BASELINE;

/** Core's baselineTone, one channel. */
export function baselineTone(x: number): number {
  const c = Math.min(Math.max(x, 0), 1);
  return (c * ((A * c + B) * c + C)) / (((D * c + E) * c + F) * c + G) + Math.max(x - 1, 0) + (Math.min(x, 0) * C) / G;
}

/** The decoded value `y` came from: baselineTone undone, its continuations above
 *  white and below black included. */
export function untone(y: number): number {
  const t = Math.min(Math.max(y, 0), 1);
  let x = t;
  for (let i = 0; i < UNTONE_STEPS; i++) {
    const n = ((A * x + B) * x + C) * x;
    const dn = (3 * A * x + 2 * B) * x + C;
    const q = ((D * x + E) * x + F) * x + G;
    const dq = (3 * D * x + 2 * E) * x + F;
    const slope = (dn * q - n * dq) / (q * q);
    x = Math.min(Math.max(x - (n / q - t) / slope, 0), 1);
  }
  return x + Math.max(y - 1, 0) + (Math.min(y, 0) * G) / C;
}

/** The decode's white for a photo: 1, raised by a RAW's exposure bias, which
 *  the decode gains back (a Fujifilm DR mode's -0.72 EV puts white at 1.65). */
export function whiteLevel(rawExposureBias: number | undefined): number {
  return typeof rawExposureBias === "number" && Number.isFinite(rawExposureBias) ? 2 ** -rawExposureBias : 1;
}

/** The curve's power for `range` stops: the range's bottom lands FLOOR_STOPS under white. */
export function exponentFor(range: number): number {
  return FLOOR_STOPS / range;
}

export interface InspectView {
  channel: Channel;
  exponent: number;
  white: number;
  markClipped: boolean;
}

const CHANNEL_INDEX = { red: 0, green: 1, blue: 2 } as const;

/** What the canvas shows, in linear light, for a decoded value `src`. */
export function inspect(src: Rgb, view: InspectView): Rgb {
  const scaled = src.map((v) => v / view.white);
  const lit = scaled.map((v) => Math.min(Math.max(v, 0), 1) ** view.exponent);
  let out: Rgb;
  let clipped: boolean;
  if (view.channel === "all") {
    out = [lit[0], lit[1], lit[2]];
    clipped = Math.max(...scaled) >= CLIP_AT;
  } else {
    const i = CHANNEL_INDEX[view.channel];
    out = [lit[i], lit[i], lit[i]];
    clipped = scaled[i] >= CLIP_AT;
  }
  return view.markClipped && clipped ? CLIP_LINEAR : out;
}
