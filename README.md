# Highlight Inspection

A Safelight extension that redraws the Develop canvas from the RAW data, with the shadows and midtones dimmed and the brightest stops stretched, so you can see what each highlight still holds and what has clipped. It is meant for culling: step through a burst with it on and pick the frame whose highlights survived.

## Using it

- Click **Inspect** in the Develop status bar, or press **Shift+H**, to turn the inspection on or off. It stays on as you move from photo to photo.
- The **▾** beside it opens the options:
  - **Channel**: **All** shows the three colour channels together; **R**, **G** and **B** show one of them as grey, so you can see which channel clips first in a red flower or a blue sky.
  - **Range**: how many stops under white fill the display: 2, 3 or 4. Fewer stops stretch the brightest highlights further apart.
- **Preferences ▸ Extensions ▸ Highlight Inspection** has the same options, plus **Mark clipped**, which paints pixels whose channel reached white in red (on by default). Turn it off to judge the highlights by the curve alone.
- Change the shortcut in **Preferences ▸ Shortcuts**.

## What it shows

- The view reads the photo as it was decoded, before your edits and before Safelight's default look, so Exposure, Highlights or a tone curve don't change what reads as clipped. It shows what the capture holds.
- Each channel is measured against the decode's white. For a camera mode that underexposes to protect highlights and records how much, the white is raised to match.
- Every stop under white is stretched across about 1.7 to 3.3 stops of the display (4 to 2 stops of range), so a highlight half a stop under white looks clearly different from one at white. The bottom of the range lands at 1 % of white, and anything darker fades to black.
- A pixel counts as clipped once a channel is at 98 % of white, where Safelight's own highlight reconstruction starts. In a single-channel view only that channel counts.
- The channels are the decoded colour channels, after white balance, not the sensor's own photosites.
- While Develop still shows the camera's preview, before the RAW has decoded, the photo shows as usual: the inspection never measures the preview. It appears as soon as the RAW is in.
- It samples the photo at the size Develop draws it from, so a clipped speck smaller than a screen pixel can vanish at fit view. Zoom in to check small speculars.

## A view aid only

The inspection is drawn only on the Develop canvas. It never appears in exports, thumbnails, the stored preview, the histogram or colour pickers, and it isn't part of the edit: turning it on doesn't mark the photo as edited, and it isn't in the history, presets or copied settings.

While it is off it does no work on the photo. The first time you pause in Develop, Safelight quietly gets it ready in the background, so it appears as soon as you turn it on.

Needs Safelight 3.2.11 or later.

## Languages

From 1.1.0, on Safelight 3.2.11 or newer, the Inspect toggle, its options and Preferences ▸ Highlight Inspection follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text.

## Licence

GPL-3.0-or-later. See `LICENSE`.
