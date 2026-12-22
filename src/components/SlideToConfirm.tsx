import React, { useState } from 'react';
import { StyleSheet, Text, View, LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { colors, radius, type } from '../theme';
import { HugeIcon } from './icons';
import { chevronArrows } from '../icons/chevrons';
import { AnimConfig, DEFAULT_CONFIG, makeEasing } from '../animConfig';

const TRACK_HEIGHT = 48; // matches the 48px primary CTA (Proceed / Done)

export type SliderVariant = 'arrow' | 'chevron';

// Two candidate designs for the one slider used across Classic and Prime.
// Behaviour is identical; only the look differs. Both use the green accent.
//  - arrow:   Figma Rishabh's Playground 3228-51727 (48px thumb, grey track, arrow → tick morph)
//  - chevron: Figma khPIqiGeoBHuRGmg79oNvl 29852:25517, recoloured green
//             (64px thumb, accent-subtle track, ››› → tick cross-fade)
const VARIANTS = {
  arrow: {
    thumbWidth: 48,
    track: colors.backgroundSlideTrack,
    fill: colors.backgroundAccent,
    thumb: colors.backgroundAccent,
    label: { ...type.bodyBaseHeavy, color: colors.contentPrimary },
  },
  chevron: {
    thumbWidth: 64,
    track: colors.backgroundAccentSubtle,
    fill: colors.backgroundAccent,
    thumb: colors.backgroundAccent,
    label: { ...type.bodyBaseHeavy, color: colors.contentPrimary }, // same as arrow
  },
} as const;
// Releasing anywhere past 80% of travel completes it — the user doesn't need
// to reach the end (people tend to stop short of it; see "Healthy friction in
// UX", Swiggy Design). While the finger is down the thumb goes wherever the
// user drags it; nothing happens until they lift.
const COMPLETE_RATIO = 0.8;
// The arrow stays as is until 70% of travel, then morphs into the tick,
// finishing exactly at the completion point.
const MORPH_START = 0.7;

// Arrow → tick morph, in a 24×24 box. Points are the stroke centre lines of
// the library's arrow-right-02 and tick-02 glyphs (1.5px round strokes), so
// the end states look exactly like those icons.
//  - Shaft: a straight line through 3 points that bends into the tick's V.
//  - Head: the chevron rides the shaft's tip, turning with the shaft's last
//    segment and shrinking away as the tip becomes the end of the tick's long
//    arm. So mid-morph it still reads as an arrow, never a bent one.
// Each stroke is drawn as a rounded bar positioned with animated styles
// (animated SVG path props don't update on web).
const SHAFT_FROM = [5, 12, 8.75, 12, 19, 12];
const SHAFT_TO = [4.25, 13.5, 8.75, 18, 19.75, 6];
const HEAD_ARM = 6; // chevron arms reach 6 back and 6 out from the tip
const ICON = 28; // px the 24-unit box is drawn at
const UNIT = ICON / 24;
const STROKE = 1.5 * UNIT;

function lerp(a: number, b: number, t: number) {
  'worklet';
  return a + (b - a) * t;
}

/** The 4 strokes at morph t, each [x1, y1, x2, y2] in 24-unit space. */
function strokesAt(t: number) {
  'worklet';
  const p = SHAFT_FROM.map((v, i) => lerp(v, SHAFT_TO[i], t));
  const tx = p[4];
  const ty = p[5];
  const a = Math.atan2(ty - p[3], tx - p[2]); // direction of the last segment
  const k = HEAD_ARM * (1 - t);
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  // Chevron offsets (-k, -k) and (-k, +k), rotated to the segment direction.
  const ax = tx - k * cos + k * sin;
  const ay = ty - k * sin - k * cos;
  const bx = tx - k * cos - k * sin;
  const by = ty - k * sin + k * cos;
  return [
    [p[0], p[1], p[2], p[3]],
    [p[2], p[3], tx, ty],
    [ax, ay, tx, ty],
    [bx, by, tx, ty],
  ];
}

// 0 → arrow, 1 → tick. Smoothstep so the morph eases in and out.
function morphAt(p: number) {
  'worklet';
  const t = Math.min(Math.max((p - MORPH_START) / (COMPLETE_RATIO - MORPH_START), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Chevron thumb icon: the ››› cross-fades into a tick over the morph window. */
function ChevronIcon({ x, range }: { x: { value: number }; range: number }) {
  const arrowsStyle = useAnimatedStyle(() => {
    const m = morphAt(Math.abs(x.value) / range);
    return { opacity: 1 - m, transform: [{ scale: 1 - 0.2 * m }] };
  });
  const tickStyle = useAnimatedStyle(() => {
    const m = morphAt(Math.abs(x.value) / range);
    return { opacity: m, transform: [{ scale: 0.8 + 0.2 * m }] };
  });
  return (
    <View style={styles.icon}>
      <Animated.View style={[StyleSheet.absoluteFill, arrowsStyle]}>
        <SvgXml xml={chevronArrows} width={ICON} height={ICON} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, tickStyle]}>
        <HugeIcon name="tick" size={ICON} color={colors.contentOnColour} />
      </Animated.View>
    </View>
  );
}

/** One round-capped stroke of the icon, following the slide position. */
function Stroke({ index, x, range }: { index: number; x: { value: number }; range: number }) {
  const style = useAnimatedStyle(() => {
    const [x1, y1, x2, y2] = strokesAt(morphAt(Math.abs(x.value) / range))[index];
    const len = Math.hypot(x2 - x1, y2 - y1) * UNIT + STROKE; // + caps
    return {
      width: len,
      left: ((x1 + x2) / 2) * UNIT - len / 2,
      top: ((y1 + y2) / 2) * UNIT - STROKE / 2,
      transform: [{ rotate: `${Math.atan2(y2 - y1, x2 - x1)}rad` }],
    };
  });
  return <Animated.View style={[styles.stroke, style]} />;
}

type Props = {
  label?: string;
  onComplete: () => void;
  config?: AnimConfig;
  variant?: SliderVariant;
};

export default function SlideToConfirm({
  label = 'Slide to redeem',
  onComplete,
  config = DEFAULT_CONFIG,
  variant = 'arrow',
}: Props) {
  const v = VARIANTS[variant];
  const THUMB = v.thumbWidth;
  const [trackWidth, setTrackWidth] = useState(0);
  const x = useSharedValue(0);
  const done = useSharedValue(0); // 0 → idle, 1 → completed

  const maxX = Math.max(trackWidth - THUMB, 0);
  const range = maxX > 0 ? maxX : 1;

  const onLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const finish = () => onComplete();

  // Lock in and snap the thumb to the end, then hand off.
  const complete = () => {
    'worklet';
    done.value = 1;
    x.value = withTiming(
      maxX,
      {
        duration: config.completeDuration,
        easing: makeEasing(config.completeEase.family, config.completeEase.dir),
      },
      (isDone) => {
        if (isDone) runOnJS(finish)();
      },
    );
  };

  const pan = Gesture.Pan()
    .onChange((e) => {
      if (done.value === 1) return;
      x.value = Math.min(Math.max(x.value + e.changeX, 0), maxX);
    })
    .onEnd(() => {
      if (done.value === 1) return;
      if (maxX > 0 && x.value >= maxX * COMPLETE_RATIO) {
        complete();
        return;
      }
      // Released short of the threshold: organic return, quick at first,
      // decelerating into rest. No spring.
      x.value = withTiming(0, {
        duration: config.returnDuration,
        easing: makeEasing(config.returnEase.family, config.returnEase.dir),
      });
    });

  // Tap (no drag) → thumb jumps forward, then springs back to rest, showing
  // the user it moves sideways and has to be dragged. The spring overshoots
  // past 0; rendering at |x| mirrors that so the thumb rebounds off the start edge
  // instead of leaving the track.
  const tap = Gesture.Tap().maxDuration(250).onEnd(() => {
    if (done.value === 1) return;
    const nudge = Math.min(config.hintNudge, maxX);
    x.value = withSequence(
      withTiming(nudge, {
        duration: config.hintForwardDuration,
        easing: makeEasing(config.hintForwardEase.family, config.hintForwardEase.dir),
      }),
      withSpring(0, {
        stiffness: config.springStiffness,
        damping: config.springDamping,
        mass: config.springMass,
      }),
    );
  });

  const gesture = Gesture.Race(pan, tap);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.abs(x.value) }],
  }));

  // Fill grows from the left, its right edge tucked under the thumb.
  const fillStyle = useAnimatedStyle(() => ({
    width: Math.abs(x.value) + THUMB,
  }));

  // Label stays centered and fixed; only its opacity tracks slide position.
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(x.value) / range, [0, 0.3], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={[styles.track, { backgroundColor: v.track }]} onLayout={onLayout}>
      {/* Centered label — fades with slide position, never moves */}
      <Animated.View style={[styles.labelWrap, labelStyle]} pointerEvents="none">
        <Text style={[styles.label, v.label]} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>

      {/* Fill */}
      <Animated.View
        style={[styles.fill, { backgroundColor: v.fill }, fillStyle]}
        pointerEvents="none"
      />

      {/* Gesture surface spans the whole track; thumb is the visual handle */}
      <GestureDetector gesture={gesture}>
        <Animated.View style={StyleSheet.absoluteFill}>
          <Animated.View
            style={[styles.thumb, { width: THUMB, backgroundColor: v.thumb }, thumbStyle]}
          >
            <View style={styles.iconLayer}>
              {variant === 'chevron' ? (
                <ChevronIcon x={x} range={range} />
              ) : (
                <View style={styles.icon}>
                  {[0, 1, 2, 3].map((i) => (
                    <Stroke key={i} index={i} x={x} range={range} />
                  ))}
                </View>
              )}
            </View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: TRACK_HEIGHT,
    borderRadius: radius.sm,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius.sm,
  },
  labelWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { textAlign: 'center' },
  thumb: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: TRACK_HEIGHT,
    borderRadius: radius.sm,
  },
  icon: { width: ICON, height: ICON },
  stroke: {
    position: 'absolute',
    height: STROKE,
    borderRadius: STROKE / 2,
    backgroundColor: colors.contentOnColour,
  },
  iconLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
