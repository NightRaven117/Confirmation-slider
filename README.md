# Confirmation Slider

A usability prototype for the slide-to-confirm control on the mutual fund redeem flow.

- **Figma:** Rishabh's Playground, file `Or0YGPDYDvuKkQOBY6iPak`, node `3228-51727`
- **Repo:** https://github.com/NightRaven117/Confirmation-slider (public; the Mint DS docs stay local and are git-ignored)
- **Built on:** the earlier `Haptics` playground (moved to Trash 2026-11-18)

**Problem.** The slider just sits there. A user who doesn't know to drag it, or who taps it, gets no response.

**Fix.**
- Tapping the slider makes the thumb jump forward a little and spring back. This shows that it moves sideways and has to be dragged.
- Releasing anywhere past **80%** of the track completes it, so the user doesn't have to reach the end. While the finger is down, the thumb goes exactly where they drag it; nothing completes until they lift.
- The arrow stays as it is for most of the drag, then morphs into a tick just before completion. The finished tick signals that it's done.

Both changes follow "Healthy friction in UX" (Swiggy Design, 2023), which found that users stop short of the end of a slider. Swiggy completes at 70% and turns the chevron into a checkmark at that point; we use 80%, applied on release.

**Two designs to compare.** The slider will be used everywhere, in Classic and in Prime, and these are two candidate designs for it. Both are green.
- To switch, open the confirm sheet and use the **A · Arrow / B · Chevron** switch on the dimmed area above it. It works on web and in Expo Go.
- Both behave identically: tap spring, release past 80%, and the icon turning into a tick between 70% and 80%. Only the look differs.
- Variant B is specified in section 3b; everything else applies to both.

This file is the full spec: dimensions, colours, motion, timings and easing.
The numbers come from the code: `src/components/SlideToConfirm.tsx`, `src/animConfig.ts` and `src/theme.ts`.
To change one, edit `DEFAULT_CONFIG` in `animConfig.ts` or the constants at the top of `SlideToConfirm.tsx`, then update this file.

---

## 1. Anatomy

```
 ┌──────────────────────────────── track 328 × 48, radius 8 ────────────────────────────────┐
 │┌──────┐                                                                                  │
 ││  →   │                           Slide to redeem                                        │
 │└──────┘                                                                                  │
 └──────────────────────────────────────────────────────────────────────────────────────────┘
  thumb 48 × 48                       label, centred, fixed
  icon 28 × 28, centred
```

Layers, bottom to top:

1. **Track:** grey background. It clips everything inside it (`overflow: hidden`).
2. **Label:** centred in the track. It never moves; it only fades.
3. **Fill:** green, anchored left. Its right edge stays tucked under the thumb, and it covers the label as it grows.
4. **Gesture surface:** spans the whole track, so a tap or drag anywhere on the track counts.
5. **Thumb:** green square that moves with `translateX`.
6. **Icon:** one arrow drawn as 4 round-capped strokes, which morphs into a tick (section 4.2).

## 2. Dimensions

| Part | Value | Notes |
|---|---|---|
| Device frame | 360 × 800 | Fixed size, not responsive |
| Slide area padding | 16 on all sides | Around the track, inside the sheet |
| Track | 328 × 48 | Same height and corners as the Proceed and Done CTAs |
| Track corner radius | 8 | `radius.sm` |
| Thumb | 48 × 48, radius 8 | `THUMB` |
| Icon | 28 × 28 | 10px inset from the thumb's edges |
| Fill width | thumb position + 48 | Always at least the thumb's width |
| Thumb travel (`maxX`) | 280px | Track width minus thumb width |
| Morph starts | 70% of travel, 196px | `MORPH_START = 0.7` |
| Complete threshold | 80% of travel, 224px | `COMPLETE_RATIO = 0.8`; checked when the finger lifts |
| Icon stroke | 1.75px (1.5 in the 24-unit box) | Round caps and joins |
| Tap nudge | 28px | 10% of travel |

The track width comes from layout at runtime, so the travel and threshold follow it if the frame changes.

## 3. Colour and type

| Part | Token | Value |
|---|---|---|
| Track | `backgroundSlideTrack` | `#F0F0F2` |
| Fill and thumb | `backgroundAccent` | `#04B488` |
| Icons | `contentOnColour` | `#FFFFFF` |
| Label | `contentPrimary`, `bodyBaseHeavy` | `#353839`, 14 / 20, weight 500 |
| Label text | | "Slide to redeem" |
| Arrow shape | Groww Visual Library | `arrow-right-02` (hugeicons), redrawn from its stroke centre lines |
| Tick shape | Groww Visual Library | `tick-02` (hugeicons), redrawn the same way |

The fonts are system sans as a stand-in for GrowwSans; the brand fonts aren't bundled.

## 3b. Variant B: Chevron

Layout from Figma file `khPIqiGeoBHuRGmg79oNvl`, node `29852:25517`. Figma draws it in indigo; here it uses the same green accent as variant A.

| Part | Value | Token |
|---|---|---|
| Track | 328 × 48, radius 8, `#E9FAF3` | `backgroundAccentSubtle` |
| Thumb | **64** × 48, radius 8, `#04B488` | `backgroundAccent` |
| Fill | `#04B488` (not in Figma; matches the thumb) | `backgroundAccent` |
| Icon | 28 × 28, centred: three white gradient pixel chevrons (›››) | `pixelarticons:arrows-horizontal`, `assets/arrows-horizontal.svg` |
| Label | Same as variant A: 14 / 20, weight 500, `#353839`, centred on the track | `bodyBaseHeavy`, `contentPrimary` |

**How B differs from A**

| | A · Arrow | B · Chevron |
|---|---|---|
| Thumb width | 48 | 64 |
| Thumb travel | 280px | 264px |
| Tick starts forming (70%) | 196px | 185px |
| Release completes from (80%) | 224px | 211px |
| Track | grey `#F0F0F2` | green tint `#E9FAF3` |
| Icon change | arrow bends into the tick | ››› cross-fades into the tick |

**Icon change.** Pixel chevrons can't bend into a tick the way variant A's arrow does. Over the same 70% → 80% window (smoothstep), the ››› fades out and shrinks to 80%, while the white `tick-02` fades in, growing from 80% to 100%.

**Not from Figma** (filled in for the prototype):
- the green colours;
- the label style, which matches variant A (Figma uses 16px `#4452D6`);
- the drag fill;
- the ››› → tick transition;
- the label copy: "Slide to redeem", where Figma says "Slide to upgrade".

---

## 4. Motion

All motion runs off one value: **`x`**, the thumb's offset from the start, in px.
`p = |x| / 280` is the progress from 0 to 1, and every visual follows `p`.

### 4.1 Drag

- The thumb follows the finger 1:1. It is clamped to 0–280px, with no rubber-banding at either end.
- Nothing happens until the finger lifts. The user can drag to any point, including past 80% and back, and the thumb stays under their finger.
- On release, **position only** decides the outcome; flick speed is ignored.
- The pan uses `react-native-gesture-handler` defaults, with no custom activation offset.

### 4.2 What changes as `p` goes from 0 to 1

| Element | Property | `p` range | Thumb px | Value | Curve |
|---|---|---|---|---|---|
| Label | opacity | 0 → 0.30 | 0 → 84 | 1 → 0 | linear |
| Icon | shape | 0 → 0.70 | 0 → 196 | arrow, unchanged | — |
| Icon | shape | 0.70 → 0.80 | 196 → 224 | arrow → tick morph | smoothstep (ease-in-out) |
| Icon | shape | 0.80 → 1.00 | 224 → 280 | tick | — |
| Fill | width | 0 → 1 | 0 → 280 | 48 → 328 | linear |

All of these are clamped outside their range.

**The arrow-to-tick morph.** The icon is 4 strokes in a 24 × 24 box. They're the stroke centre lines of the library icons, so the start and end look exactly like `arrow-right-02` and `tick-02`. With morph progress `m` from 0 to 1:

| Stroke | Arrow (`m` = 0) | Tick (`m` = 1) | In between |
|---|---|---|---|
| Shaft, 3 points | (5, 12) → (8.75, 12) → (19, 12) | (4.25, 13.5) → (8.75, 18) → (19.75, 6) | Each point moves in a straight line, so the shaft bends into the tick's V |
| Head, 2 arms | Chevron (13, 6) → (19, 12) → (13, 18) | Shrinks to nothing at (19.75, 6) | Stays on the shaft's tip, turns with the shaft's last segment, and its arms shrink from 6 to 0 |

So mid-morph it still reads as an arrow, its head riding up and shrinking into the end of the tick's long arm.
The morph is position-driven: dragging back un-morphs it. The tick is fully formed at 80%, so it shows that letting go now will confirm.
Each stroke is a rounded bar positioned and rotated by animated styles, because animated SVG path data doesn't update on web.

### 4.3 Release before the threshold (under 224px)

The thumb returns to 0.

| | |
|---|---|
| Duration | **340ms** |
| Easing | **cubic ease-out**: fast at first, then slows into rest |
| Spring | none |

The label and fill play backwards with the thumb, because they follow `p`. A partly morphed icon un-morphs back to the arrow on the way.

### 4.4 Release at or past the threshold (224px or more)

1. The slider locks. Further taps and drags are ignored.
2. From wherever it was released, the thumb snaps to the end (280px) over **160ms** with **quad ease-out**.
3. When the snap finishes, `onComplete` fires:
   - the sheet slides down over **220ms**;
   - the success screen is already mounted underneath, so it's revealed as the sheet leaves.

### 4.5 Tap: jump forward, then spring back

This is the usability fix. A tap anywhere on the track counts.

**How it works**

- **Tap detection:** the finger lifts within **250ms** (`maxDuration`).
- **Tap vs drag:** the tap and pan gestures race (`Gesture.Race`). If the finger moves, the pan wins and it's a drag.
- **Tapping again mid-animation:** the animation restarts from wherever the thumb is.

**Sequence**

1. **Jump forward:** 0 → 28px over **140ms** with **quad ease-out**.
2. **Spring back:** 28 → 0px with `withSpring`, using:
   - stiffness **260**
   - damping **10**
   - mass **1**

**Why the spring doesn't leave the track.** A spring overshoots past its rest point, which would push the thumb off the left edge. The thumb is drawn at `|x|`, so instead it bounces off the start edge, like a ball hitting a wall. The fill, label and icons also use `|x|`.

**Spring physics**

| | |
|---|---|
| Natural frequency ω | √(260/1) ≈ 16.1 rad/s |
| Damping ratio ζ | 10 / (2√260) ≈ **0.31**: clearly bouncy, settles fast |
| Bounce period | about 410ms |

**Timeline from the tap** (calculated from the spring formula; not measured on a device)

| Time | Thumb at | Event |
|---|---|---|
| 0ms | 0 | Tap ends |
| 140ms | 28px | Peak of the jump; spring starts |
| 264ms | 0 | Touches the start edge, 1st rebound |
| 345ms | 10.0px | Rebound peak |
| 468ms | 0 | 2nd touch |
| 550ms | 3.6px | Rebound peak |
| 673ms | 0 | 3rd touch |
| 755ms | 1.3px | Rebound peak |
| about 840ms | under 0.5px | Visually at rest |

**At the 28px peak** (`p = 0.10`), the jump gives a preview of the drag:
- the label fades to about 67%;
- the fill shows 28px of green beside the thumb;
- the arrow doesn't change; the morph only starts at `p = 0.70`.

**Tuning the feel**
- **Damping:** higher means fewer, smaller bounces. Around 32 (ζ about 1) removes the bounce.
- **Stiffness:** higher means faster and snappier.
- **Mass:** higher means heavier and slower, with more travel.

---

## 5. Context: the screens around the slider

### Amount entry
- **Proceed CTA:** 328 × 48, radius 8, `#04B488`, label 16 / 24 weight 500 in white.
- **Tapping Proceed** opens the confirm sheet.

### Confirm sheet

| | |
|---|---|
| Open | **280ms**; sheet `translateY` 800 → 0 |
| Close | **220ms**; sheet `translateY` 0 → 800 |
| Easing (both) | Reanimated default, quad ease-in-out |
| Overlay | `rgba(0,0,0,0.7)`; opacity follows the sheet's progress, 0 → 1 |
| Tapping the overlay | Closes the sheet |
| Top corner radius | 20 |
| Content top padding | 24 |
| Slider | Bottom of the sheet, 16 padding on all sides |
| Home indicator | 108 × 4, radius 12, `#7F8283`, 8px bottom padding |

### Success screen
Entrance animations, staggered:

| Element | Animation | Delay | Duration |
|---|---|---|---|
| Tick circle (96 × 96, radius 48, `#04B488`; 56px white tick) | `FadeIn` | 0ms | 400ms |
| Title "Redeem order placed" | `FadeInDown` | 120ms | 400ms |
| Order details box | `FadeInDown` | 220ms | 400ms |

**Done** returns to amount entry and resets the slider.

---

## 6. Default config

```json
{
  "returnDuration": 340,
  "returnEase": { "family": "cubic", "dir": "out" },
  "completeDuration": 160,
  "completeEase": { "family": "quad", "dir": "out" },
  "hintNudge": 28,
  "hintForwardDuration": 140,
  "hintForwardEase": { "family": "quad", "dir": "out" },
  "springStiffness": 260,
  "springDamping": 10,
  "springMass": 1
}
```

Hard-coded in `SlideToConfirm.tsx`, outside the tuning panel:
- `TRACK_HEIGHT = 48`, `THUMB = 48`, `COMPLETE_RATIO = 0.8`, `MORPH_START = 0.7`
- the morph geometry: `SHAFT_FROM`, `SHAFT_TO`, `HEAD_ARM = 6`
- tap `maxDuration` 250ms
- all the `p` ranges in section 4.2

## 7. Tuning panel

A dev panel sits beside the phone frame when the window is at least **684px** wide. Changes apply live.

| Group | Control | Range | Step |
|---|---|---|---|
| Return (released early) | Duration | 60–1500ms | 20 |
| | Easing | linear / sine / quad / cubic / quart / quint / expo, each in / out / inOut | |
| Complete (snap to end) | Duration | 60–1500ms | 20 |
| | Easing | same presets | |
| Tap hint (spring back) | Nudge | 8–120px | 2 |
| | Forward duration | 40–800ms | 10 |
| | Forward easing | same presets | |
| | Stiffness | 40–1200 | 20 |
| | Damping | 2–60 | 1 |
| | Mass | 0.5–5 | 0.5 |

**Reset to defaults** restores section 6.
The JSON readout at the bottom of the panel can be pasted straight into `DEFAULT_CONFIG`.

## 8. Known gaps

- **Haptics:** `expo-haptics` is installed but not wired up. Swiggy fires a subtle haptic as the icon becomes a checkmark; here that would be on reaching 80%. The tap jump is another candidate.
- **Accessibility:** there's no screen-reader action or button fallback yet. A VoiceOver or TalkBack user can't drag, so the slider needs an accessibility action that confirms.
- **Label vs Figma:** the label fades out as you drag. Figma's end frame shows the label in white on the green fill instead.
- **Web testing:** simulated browser drags only move the thumb about half the distance, so the morph and the 80% completion can't be checked with them. Test with a real mouse or touch, or on a device.

---

## Run

```bash
npm install
npx expo start --web --port 8087
```

Or run `npx expo start` and scan the QR code in Expo Go.

**Stack:** Expo 56, React Native 0.85, Reanimated 4 with react-native-worklets, react-native-gesture-handler, react-native-svg.
