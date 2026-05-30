/**
 * VEYRA Claw Machine
 * Sequence:
 *   1. Preview claw open/close
 *   2. Drop arm down → open claw → flutter/grab bag1 → close claw
 *   3. Rise up with bag1 hanging
 *   4. DROP bag1 (open claw, bag1 disappears)
 *   5. Sweep left then right (searching)
 *   6. Settle at bag2 X position
 *   7. Drop arm down → flutter/grab bag2 → close claw
 *   8. Rise up with bag2 (winner) → onGrabComplete
 */

import React, {
  useRef, useState, useCallback, forwardRef,
  useImperativeHandle, useEffect, useMemo,
} from 'react';
import {
  View, StyleSheet, Animated, Easing, Dimensions, PanResponder, Image,
} from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Path, Rect, Ellipse,
  Defs, LinearGradient as SvgLinearGradient, Stop,
} from 'react-native-svg';
import { BAG_IMAGES } from '../assets';
import { COLORS, GAME_CONFIG } from '../utils/theme';
import { playSfx } from '../utils/audio';

const { width: W, height: H } = Dimensions.get('window');

const ARM_TOP          = 0;
const CLAW_SVG_W       = 72;
const CLAW_SVG_H       = 120;
const CLAW_HALF        = CLAW_SVG_W / 2;
const CLAW_PAD         = 28;
const CLAW_RENDER_W    = CLAW_SVG_W + CLAW_PAD * 2;
const CLAW_RENDER_HALF = CLAW_RENDER_W / 2;
const ARM_MIN_H        = 80;
const ARM_MAX_H        = H * 0.72;

const PILE_TOP = H * 0.72;
const PILE_BOT = H;

const BAG_W = 170;
const BAG_H = 210;

const PUSH_R = 130;

const Z_CLAW_BACK  = 10000;
const Z_BAG_BASE   = 20000;
const Z_CLAW_FRONT = 15000;

const CLAW_HALF_AV = new Animated.Value(CLAW_RENDER_HALF);

// Three depth layers: back (darkest/smallest), mid, front (largest/brightest)
const LAYER_DEFS = [
  { scale: 0.82, shadeTop: 0.55, shadeBottom: 0.72, pushMult: 0.30, yStart: PILE_TOP + 10  },
  { scale: 1.2, shadeTop: 0.28, shadeBottom: 0.50, pushMult: 0.20, yStart: PILE_TOP - 10  },
  { scale: 1.30, shadeTop: 0.05, shadeBottom: 0.22, pushMult: 0.12, yStart: PILE_TOP - 30  },
];
const FRONT_LAYER = LAYER_DEFS.length - 1;

interface BagDef {
  id: number; layer: number; imgIndex: number;
  baseX: number; baseY: number; rot: number;
  scale: number; squashY: number; zIndex: number; shade: number;
}

// Deterministic noise — same layout every render
function rng(seed: number) { return ((seed * 1664525 + 1013904223) & 0xffffffff) / 0x100000000 + 0.5; }

function buildLayout(): BagDef[] {
  const layout: BagDef[] = [];
  let id = 0;

  LAYER_DEFS.forEach((ld, layerIdx) => {
    const baseZLayer = layerIdx * 10000;

    // Tightly packed rows — step is much smaller than bag height so bags overlap heavily
    const rowStep   = BAG_H * 0.28;   // bags overlap ~72% vertically
    const colStep   = BAG_W  * 0.72;  // bags overlap ~28% horizontally
    const colCount  = Math.ceil(W / colStep) + 2;

    let rowIndex = 0;
    for (let y = ld.yStart; y < PILE_BOT + BAG_H * 0.5; y += rowStep, rowIndex++) {
      // Alternate rows offset by half a column so bags interlock like bricks
      const xOffset = rowIndex % 2 === 0 ? 0 : colStep * 0.48;

      for (let i = 0; i < colCount; i++) {
        const baseX = -colStep * 0.5 + i * colStep + xOffset;
        if (baseX < -BAG_W * 0.6 || baseX > W + BAG_W * 0.6) continue;

        // Seeded randoms so layout is stable across re-renders
        const s1 = id * 73 + rowIndex * 31 + i * 19 + layerIdx * 11;
        const s2 = s1 + 1000;
        const s3 = s1 + 2000;
        const s4 = s1 + 3000;
        const s5 = s1 + 4000;

        // Heavy jitter so no grid is visible
        const jx  = (rng(s1) - 0.5) * colStep * 0.70;
        const jy  = (rng(s2) - 0.5) * rowStep * 1.20;

        // Wild rotation — bags are tossed in, not placed
        const rot = (rng(s3) - 0.5) * 70;   // ±35°

        // Scale variation within the layer
        const sc  = ld.scale * (0.88 + rng(s4) * 0.26);

        // Squash toward bottom of pile (bags below feel crushed)
        const depthT  = Math.min(1, (y - ld.yStart) / (PILE_BOT - ld.yStart + 1));
        const squashY = 1.0 - depthT * 0.18;

        // Shade: deeper in pile = darker
        const shade = Math.min(0.80, ld.shadeTop + (ld.shadeBottom - ld.shadeTop) * depthT);

        // zIndex: back-to-front by layer, then by Y within layer (lower Y = further back)
        const zIndex = baseZLayer + rowIndex * 100 + i;

        layout.push({
          id, layer: layerIdx,
          imgIndex: id % BAG_IMAGES.length,
          baseX: baseX + jx,
          baseY: y + jy,
          rot, scale: sc, squashY, zIndex, shade,
        });
        id++;
      }
    }
  });

  return layout;
}

const BAG_LAYOUT = buildLayout();

export type ClawPhase =
  | 'ready'
  | 'dropping'
  | 'grabbing'
  | 'rising'
  | 'releasing'
  | 'sweeping'
  | 'dropping2'
  | 'grabbing2'
  | 'rising2'
  | 'done';

export interface ClawRef { phase: ClawPhase }
interface Props { selectedBagIndex: number; onGrabComplete: (i: number) => void }

const ClawMachine = forwardRef<ClawRef, Props>(
  ({ selectedBagIndex, onGrabComplete }, ref) => {

  const [phase, setPhase] = useState<ClawPhase>('ready');
  const phaseRef = useRef<ClawPhase>('ready');
  const sync = useCallback((p: ClawPhase) => { phaseRef.current = p; setPhase(p); }, []);

  const [frontClawAboveBags, setFrontClawAboveBags] = useState(true);
  const frontClawAboveBagsRef = useRef(true);

  // ── Pick two target bags ───────────────────────────────────────────────────
  // bag1 = most visible instance of selectedBagIndex
  // bag2 = random bag with a DIFFERENT imgIndex so it is a different looking bag
  const [targetBagId, targetBagId2] = useMemo(() => {
    const matches = BAG_LAYOUT.filter(b => b.imgIndex === selectedBagIndex);
    const id1 = matches.length
      ? [...matches].sort((a, b) => b.zIndex - a.zIndex)[0].id
      : Math.min(selectedBagIndex, BAG_LAYOUT.length - 1);

    const bag1 = BAG_LAYOUT[id1];
    // Prefer front-layer bags with a different image at a meaningfully different X
    const pool = BAG_LAYOUT.filter(
      b => b.layer === FRONT_LAYER &&
           b.imgIndex !== selectedBagIndex &&
           Math.abs(b.baseX - bag1.baseX) > W * 0.15,
    );
    const fallbackPool = BAG_LAYOUT.filter(b => b.imgIndex !== selectedBagIndex);
    const candidates = pool.length ? pool : (fallbackPool.length ? fallbackPool : BAG_LAYOUT);
    const id2 = candidates[Math.floor(Math.random() * candidates.length)].id;
    return [id1, id2];
  }, [selectedBagIndex]);

  // Visual display copies that hang from the claw
  const grabbedDisplayId1 = useMemo(() => {
    const c = BAG_LAYOUT.filter(b => b.imgIndex === selectedBagIndex);
    return c.length ? c[Math.floor(Math.random() * c.length)].id : targetBagId;
  }, [selectedBagIndex, targetBagId]);

  const grabbedDisplayId2 = useMemo(() => {
    const bag2 = BAG_LAYOUT[targetBagId2];
    const c = BAG_LAYOUT.filter(b => b.imgIndex === bag2.imgIndex);
    return c.length ? c[Math.floor(Math.random() * c.length)].id : targetBagId2;
  }, [targetBagId2]);

  // ── Animated values ────────────────────────────────────────────────────────
  const clawCX   = useRef(new Animated.Value(W / 2)).current;
  const armH     = useRef(new Animated.Value(ARM_MIN_H)).current;
  const cageOpen = useRef(new Animated.Value(0.15)).current;
  const swing    = useRef(new Animated.Value(0)).current;

  const bagSwingDeg = useMemo(
    () => swing.interpolate({ inputRange: [-30, 30], outputRange: ['-6deg', '6deg'] }),
    [swing],
  );

  // ── Falling bag (released bag1 drops into the pile) ───────────────────────
  const [fallingBag, setFallingBag] = useState<{ x: number; startY: number; imgIndex: number } | null>(null);
  const fallY   = useRef(new Animated.Value(0)).current;
  const fallX   = useRef(new Animated.Value(0)).current;
  const fallRot = useRef(new Animated.Value(0)).current;
  const fallOpa = useRef(new Animated.Value(1)).current;

  const clawCXjs = useRef(W / 2);
  const armHjs   = useRef(ARM_MIN_H);
  const rawCX    = useRef(W / 2);

  const disp = useRef(
    BAG_LAYOUT.map(() => ({
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      z: new Animated.Value(0),
    })),
  ).current;

  // ── Push physics ───────────────────────────────────────────────────────────
  const pushBags = useCallback(() => {
    const tx = clawCXjs.current;
    const ty = armHjs.current + CLAW_SVG_H * 0.85;
    BAG_LAYOUT.forEach((bag, i) => {
      if (i === targetBagId || i === targetBagId2) return;
      const ld = LAYER_DEFS[bag.layer];
      const dx = bag.baseX - tx, dy = bag.baseY - ty;
      const d  = Math.sqrt(dx * dx + dy * dy);
      const r  = PUSH_R * (0.7 + bag.layer * 0.2);
      if (d < r && d > 1) {
        const f = (1 - d / r) * 58 * ld.pushMult;
        if (bag.layer === FRONT_LAYER) {
          disp[i].x.setValue(0); disp[i].y.setValue(0);
          disp[i].z.setValue((1 - d / r) * 0.09);
        } else {
          disp[i].x.setValue((dx / d) * f);
          disp[i].y.setValue((dy / d) * f);
          disp[i].z.setValue(0);
        }
      } else {
        disp[i].x.setValue(0); disp[i].y.setValue(0); disp[i].z.setValue(0);
      }
    });
  }, [disp, targetBagId, targetBagId2]);

  useEffect(() => {
    const a = clawCX.addListener(({ value }) => { clawCXjs.current = value; pushBags(); });
    const b = armH.addListener(({ value }) => {
      armHjs.current = value;
      pushBags();
      const nextAbove = value <= PILE_TOP - 10;
      if (nextAbove !== frontClawAboveBagsRef.current) {
        frontClawAboveBagsRef.current = nextAbove;
        setFrontClawAboveBags(nextAbove);
      }
    });
    return () => { clawCX.removeListener(a); armH.removeListener(b); };
  }, [pushBags]);

  const dropRef = useRef<() => void>(() => {});

  // ── Animation helpers ──────────────────────────────────────────────────────
  const run = (anim: Animated.CompositeAnimation) =>
    new Promise<void>(resolve => anim.start(() => resolve()));

  const flutter = () => Animated.sequence([
    Animated.timing(cageOpen, { toValue: 0.50, duration: 200, useNativeDriver: false }),
    Animated.timing(cageOpen, { toValue: 0.95, duration: 220, useNativeDriver: false }),
    Animated.timing(cageOpen, { toValue: 0.35, duration: 190, useNativeDriver: false }),
    Animated.timing(cageOpen, { toValue: 0.90, duration: 210, useNativeDriver: false }),
    Animated.timing(cageOpen, { toValue: 0.25, duration: 190, useNativeDriver: false }),
    Animated.timing(cageOpen, { toValue: 0.05, duration: 200, useNativeDriver: false }),
  ]);

  const riseWithSwing = (iterations: number) => Animated.parallel([
    Animated.timing(armH, { toValue: ARM_MIN_H, duration: GAME_CONFIG.clawRiseDuration, useNativeDriver: false }),
    Animated.sequence([
      Animated.timing(swing, { toValue: 14,  duration: 420, useNativeDriver: false }),
      Animated.loop(Animated.sequence([
        Animated.timing(swing, { toValue: -8, duration: 600, useNativeDriver: false }),
        Animated.timing(swing, { toValue:  6, duration: 600, useNativeDriver: false }),
      ]), { iterations }),
      Animated.timing(swing, { toValue: 0, duration: 420, useNativeDriver: false }),
    ]),
  ]);

  // ── Main sequence — fully callback-chained, no sync timers ────────────────
  const triggerDrop = useCallback(async () => {
    if (phaseRef.current !== 'ready') return;

    const DROP   = GAME_CONFIG.clawDropDuration;
    const SEARCH = GAME_CONFIG.clawSearchDuration;

    const tBag1  = BAG_LAYOUT[targetBagId];
    const tArmH1 = Math.min(tBag1.baseY - CLAW_SVG_H * 0.55, ARM_MAX_H);
    const tBag2  = BAG_LAYOUT[targetBagId2];
    const tArmH2 = Math.min(tBag2.baseY - CLAW_SVG_H * 0.55, ARM_MAX_H);
    const tCX2   = Math.max(CLAW_HALF, Math.min(W - CLAW_HALF, tBag2.baseX));
    const sweepL = Math.max(CLAW_HALF + 10, W * 0.08);
    const sweepR = Math.min(W - CLAW_HALF - 10, W * 0.92);

    // ── 1. Preview ────────────────────────────────────────────────────────
    await run(Animated.sequence([
      Animated.timing(cageOpen, { toValue: 1,    duration: 420, useNativeDriver: false }),
      Animated.timing(cageOpen, { toValue: 0.15, duration: 220, useNativeDriver: false }),
    ]));

    // ── 2. DROP 1 ────────────────────────────────────────────────────────
    sync('dropping');
    playSfx('claw_drop');
    await run(Animated.parallel([
      Animated.timing(armH,     { toValue: tArmH1, duration: DROP, useNativeDriver: false }),
      Animated.timing(cageOpen, { toValue: 1,       duration: 700, useNativeDriver: false }),
    ]));

    // ── 3. SEARCH / GRAB 1 ───────────────────────────────────────────────
    sync('grabbing');
    playSfx('claw_flutter');
    await run(Animated.delay(SEARCH));
    await run(flutter());
    await run(Animated.delay(120));

    // ── 4. RISE 1 — bag1 hanging ─────────────────────────────────────────
    sync('rising');
    playSfx('claw_rise');
    await run(riseWithSwing(2));

    // ── 5. RELEASE — open claw, bag1 falls into pile ─────────────────────
    sync('releasing');

    // Snapshot the bag's current screen position for the falling animation
    const dropX      = clawCXjs.current;
    const dropStartY = armHjs.current + CLAW_SVG_H * 0.84 - (BAG_H * 1.15) * 0.38;
    const dispBag1   = BAG_LAYOUT[grabbedDisplayId1];
    fallY.setValue(0);
    fallOpa.setValue(1);
    setFallingBag({ x: dropX, startY: dropStartY, imgIndex: dispBag1.imgIndex });

    // Elegant fall — gravity arc with sideways drift, spins slightly, fades late
    const driftX  = (Math.random() - 0.5) * 60;   // gentle left/right drift
    const driftRot = (Math.random() - 0.5) * 30;  // mild rotation as it falls
    fallX.setValue(0);
    fallRot.setValue(0);
    Animated.parallel([
      // Drop with accelerating easing (mimics gravity)
      Animated.timing(fallY, {
        toValue: H - dropStartY + 80,
        duration: 900,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      // Gentle sideways drift
      Animated.timing(fallX, {
        toValue: driftX,
        duration: 900,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      // Slow tumble
      Animated.timing(fallRot, {
        toValue: driftRot,
        duration: 900,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      // Fade starts late — only once it's behind the pile top
      Animated.sequence([
        Animated.delay(480),
        Animated.timing(fallOpa, {
          toValue: 0,
          duration: 420,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => setFallingBag(null));

    await run(Animated.parallel([
      Animated.timing(cageOpen, { toValue: 1, duration: 320, useNativeDriver: false }),
      Animated.timing(swing,    { toValue: 0, duration: 320, useNativeDriver: false }),
    ]));
    await run(Animated.delay(200));

    // Spring the pile bags back now that claw is up and released
    BAG_LAYOUT.forEach((_, i) => {
      Animated.spring(disp[i].x, { toValue: 0, tension: 32, friction: 7, useNativeDriver: false }).start();
      Animated.spring(disp[i].y, { toValue: 0, tension: 32, friction: 7, useNativeDriver: false }).start();
      Animated.spring(disp[i].z, { toValue: 0, tension: 32, friction: 7, useNativeDriver: false }).start();
    });

    // ── 6. SWEEP left → right (searching for bag2) ────────────────────────
    sync('sweeping');
    await run(Animated.parallel([
      Animated.sequence([
        Animated.timing(clawCX, { toValue: sweepL, duration: 500, useNativeDriver: false }),
        Animated.timing(clawCX, { toValue: sweepR, duration: 700, useNativeDriver: false }),
      ]),
      Animated.sequence([
        Animated.timing(swing, { toValue:  12, duration: 500, useNativeDriver: false }),
        Animated.timing(swing, { toValue: -12, duration: 700, useNativeDriver: false }),
      ]),
    ]));
    await run(Animated.timing(swing, { toValue: 0, duration: 250, useNativeDriver: false }));

    // ── 7. SLIDE to bag2 position ─────────────────────────────────────────
    await run(Animated.timing(clawCX, { toValue: tCX2, duration: 400, useNativeDriver: false }));

    // ── 8. DROP 2 ────────────────────────────────────────────────────────
    sync('dropping2');
    playSfx('claw_drop');
    await run(Animated.timing(armH, { toValue: tArmH2, duration: DROP, useNativeDriver: false }));

    // ── 9. SEARCH / GRAB 2 ───────────────────────────────────────────────
    sync('grabbing2');
    playSfx('claw_flutter');
    await run(Animated.delay(SEARCH));
    await run(flutter());
    await run(Animated.delay(120));

    // ── 10. RISE 2 — bag2 (winner) ────────────────────────────────────────
    sync('rising2');
    playSfx('claw_rise');
    await run(riseWithSwing(3));

    // ── 11. DONE ──────────────────────────────────────────────────────────
    sync('done');
    onGrabComplete(BAG_LAYOUT[targetBagId2].imgIndex);

  }, [armH, clawCX, cageOpen, swing, disp, sync, selectedBagIndex, targetBagId, targetBagId2, onGrabComplete]);

  useEffect(() => { dropRef.current = triggerDrop; }, [triggerDrop]);

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => phaseRef.current === 'ready',
    onMoveShouldSetPanResponder:  () => phaseRef.current === 'ready',
    onPanResponderMove: (_, gs) => {
      const nx = Math.max(CLAW_HALF, Math.min(W - CLAW_HALF, rawCX.current + gs.dx));
      clawCX.setValue(nx); clawCXjs.current = nx;
    },
    onPanResponderRelease: (_, gs) => {
      rawCX.current = Math.max(CLAW_HALF, Math.min(W - CLAW_HALF, rawCX.current + gs.dx));
      dropRef.current();
    },
  })).current;

  useImperativeHandle(ref, () => ({ phase }));

  // grabbed1: bag1 shows during rising (after grab, before release)
  const grabbed1 = phase === 'rising';
  // grabbed2: bag2 shows from grab2 onward
  const grabbed2 = phase === 'grabbing2' || phase === 'rising2' || phase === 'done';

  const clawLeft   = Animated.subtract(clawCX, CLAW_HALF_AV);
  const sortedBags = useMemo(() => [...BAG_LAYOUT].sort((a, b) => a.zIndex - b.zIndex), []);

  const renderGrabbedBag = (displayId: number) => {
    const dispBag = BAG_LAYOUT[displayId];
    const bW = BAG_W * 1.15;
    const bH = BAG_H * 1.15;
    return (
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: bW, height: bH,
          left: Animated.subtract(clawCX, new Animated.Value(bW / 2)),
          top:  Animated.add(armH, new Animated.Value(CLAW_SVG_H * 0.84 - bH * 0.38)),
          zIndex: Z_BAG_BASE,
          transform: [{ rotate: bagSwingDeg }],
        }}>
        <Image
          source={BAG_IMAGES[dispBag.imgIndex]}
          style={{ width: bW, height: bH, opacity: 0.97 }}
          resizeMode="contain"
        />
        <BagDepthShade
          source={BAG_IMAGES[dispBag.imgIndex]}
          width={bW} height={bH}
          shadowOpacity={0.20} highlightOpacity={0.15} darkenOpacity={0}
        />
      </Animated.View>
    );
  };

  return (
    <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>

      {sortedBags.filter(b => b.layer < FRONT_LAYER).map(bag => {
        const bW = BAG_W * bag.scale, bH = BAG_H * bag.scale;
        const d = disp[bag.id];
        return (
          <Animated.View key={`bg-${bag.id}`} pointerEvents="none" style={{
            position: 'absolute', width: bW, height: bH,
            left: bag.baseX - bW / 2, top: bag.baseY - bH / 2,
            zIndex: bag.zIndex + Z_BAG_BASE,
            transform: [{ translateX: d.x }, { translateY: d.y }, { rotate: `${bag.rot}deg` }, { scaleY: bag.squashY }],
          }}>
            <Image source={BAG_IMAGES[bag.imgIndex]} style={{ width: bW, height: bH }} resizeMode="contain" />
            <BagDepthShade source={BAG_IMAGES[bag.imgIndex]} width={bW} height={bH}
              shadowOpacity={bag.layer === 0 ? 0.55 : 0.38}
              highlightOpacity={bag.layer === 0 ? 0.10 : 0.14}
              darkenOpacity={bag.shade} />
          </Animated.View>
        );
      })}

      {/* ── Falling bag1 — drops behind the front pile after release ── */}
      {fallingBag && (() => {
        const bW = BAG_W * 1.15;
        const bH = BAG_H * 1.15;
        return (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: bW, height: bH,
              left: fallingBag.x - bW / 2,
              top:  fallingBag.startY,
              // sits above back bags but below front pile bags so it "drops into" the pile
              zIndex: Z_BAG_BASE + 5000,
              opacity: fallOpa,
              transform: [{ translateY: fallY }, { translateX: fallX }, { rotate: fallRot.interpolate({ inputRange: [-180, 180], outputRange: ['-180deg', '180deg'] }) }],
            }}>
            <Image
              source={BAG_IMAGES[fallingBag.imgIndex]}
              style={{ width: bW, height: bH, opacity: 0.97 }}
              resizeMode="contain"
            />
            <BagDepthShade
              source={BAG_IMAGES[fallingBag.imgIndex]}
              width={bW} height={bH}
              shadowOpacity={0.20} highlightOpacity={0.15} darkenOpacity={0}
            />
          </Animated.View>
        );
      })()}

      <Animated.View pointerEvents="none" style={[styles.armRoot, { left: clawLeft, zIndex: Z_CLAW_BACK }]}>
        <Animated.View style={{ width: CLAW_SVG_W, height: armH }}>
          <TelescopeArm armH={armH} svgW={CLAW_SVG_W} />
        </Animated.View>
        <ClawHead cageOpen={cageOpen} layer="back" />
      </Animated.View>

      {sortedBags.filter(b => b.layer === FRONT_LAYER).map(bag => {
        const bW = BAG_W * bag.scale, bH = BAG_H * bag.scale;
        const d = disp[bag.id];
        const zScale = Animated.add(new Animated.Value(1), d.z);
        return (
          <Animated.View key={`fg-${bag.id}`} pointerEvents="none" style={{
            position: 'absolute', width: bW, height: bH,
            left: bag.baseX - bW / 2, top: bag.baseY - bH / 2,
            zIndex: bag.zIndex + Z_BAG_BASE,
            transform: [{ translateX: d.x }, { translateY: d.y }, { rotate: `${bag.rot}deg` }, { scaleY: bag.squashY }, { scale: zScale }],
          }}>
            <Image source={BAG_IMAGES[bag.imgIndex]} style={{ width: bW, height: bH }} resizeMode="contain" />
            <BagDepthShade source={BAG_IMAGES[bag.imgIndex]} width={bW} height={bH}
              shadowOpacity={0.22} highlightOpacity={0.18} darkenOpacity={bag.shade} />
          </Animated.View>
        );
      })}

      {grabbed1 && renderGrabbedBag(grabbedDisplayId1)}
      {grabbed2 && renderGrabbedBag(grabbedDisplayId2)}

      <Animated.View pointerEvents="none" style={[
        styles.armRoot,
        { left: clawLeft, zIndex: frontClawAboveBags ? Z_BAG_BASE + 1 : Z_CLAW_FRONT },
      ]}>
        <Animated.View style={{ width: CLAW_SVG_W, height: armH }} />
        <ClawHead cageOpen={cageOpen} layer="front" />
      </Animated.View>

      {phase === 'ready' && (
        <Animated.View pointerEvents="none"
          style={[styles.aimGuide, { left: Animated.subtract(clawCX, new Animated.Value(0.5)) }]} />
      )}

    </View>
  );
});

// ── BagDepthShade ─────────────────────────────────────────────────────────────
interface ShadeProps {
  source: number; width: number; height: number;
  shadowOpacity: number; highlightOpacity: number; darkenOpacity: number;
}
function BagDepthShade({ source, width: w, height: h, shadowOpacity, highlightOpacity, darkenOpacity }: ShadeProps) {
  return (
    <MaskedView style={StyleSheet.absoluteFillObject}
      maskElement={<Image source={source} style={{ width: w, height: h }} resizeMode="contain" />}>
      <View style={{ width: w, height: h }}>
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: `rgba(0,0,0,${darkenOpacity})` }]} />
        <LinearGradient
          colors={[`rgba(15,10,6,${shadowOpacity})`,`rgba(15,10,6,${shadowOpacity*0.5})`,'rgba(15,10,6,0)',`rgba(15,10,6,${shadowOpacity*0.3})`,`rgba(15,10,6,${shadowOpacity})`]}
          locations={[0,0.2,0.5,0.8,1]} start={{x:0,y:0.5}} end={{x:1,y:0.5}}
          style={StyleSheet.absoluteFillObject} />
        <LinearGradient
          colors={[`rgba(255,255,255,${highlightOpacity})`,'rgba(255,255,255,0)']}
          locations={[0,0.6]} start={{x:0.15,y:0}} end={{x:0.85,y:1}}
          style={StyleSheet.absoluteFillObject} />
      </View>
    </MaskedView>
  );
}

// ── Telescoping arm ───────────────────────────────────────────────────────────
function TelescopeArm({ armH, svgW }: { armH: Animated.Value; svgW: number }) {
  const [h, setH] = useState(ARM_MIN_H);
  useEffect(() => {
    const id = armH.addListener(({ value }) => setH(value));
    return () => armH.removeListener(id);
  }, [armH]);
  const cx = svgW / 2;
  const seg1H = h * 0.54, seg2H = h * 0.46;
  const rO = 9, rI = 6.5, ringY = seg1H - 10;
  return (
    <Svg width={svgW} height={h} viewBox={`0 0 ${svgW} ${h}`}>
      <Defs>
        <SvgLinearGradient id="chrome1" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#8A8890"/><Stop offset="20%" stopColor="#D8D6E0"/>
          <Stop offset="50%" stopColor="#F0EEF6"/><Stop offset="80%" stopColor="#C8C6D0"/>
          <Stop offset="100%" stopColor="#8A8890"/>
        </SvgLinearGradient>
        <SvgLinearGradient id="chrome2" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#7A7880"/><Stop offset="25%" stopColor="#C8C6D0"/>
          <Stop offset="50%" stopColor="#E8E6F0"/><Stop offset="75%" stopColor="#B8B6C0"/>
          <Stop offset="100%" stopColor="#7A7880"/>
        </SvgLinearGradient>
        <SvgLinearGradient id="ring" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#606068"/><Stop offset="40%" stopColor="#B0AEB8"/>
          <Stop offset="60%" stopColor="#D0CED8"/><Stop offset="100%" stopColor="#606068"/>
        </SvgLinearGradient>
      </Defs>
      <Rect x={cx-rO} y={0} width={rO*2} height={seg1H} rx={rO} fill="url(#chrome1)"/>
      <Rect x={cx-rO-3} y={ringY} width={(rO+3)*2} height={20} rx={5} fill="url(#ring)"/>
      <Rect x={cx-rO-3} y={ringY+8} width={(rO+3)*2} height={4} rx={2} fill="#484850" opacity={0.5}/>
      <Rect x={cx-rI} y={seg1H+4} width={rI*2} height={seg2H} rx={rI} fill="url(#chrome2)"/>
    </Svg>
  );
}

// ── Claw blades ───────────────────────────────────────────────────────────────
type ClawLayer = 'back' | 'front' | 'all';
function ClawHead({ cageOpen, layer = 'all' }: { cageOpen: Animated.Value; layer?: ClawLayer }) {
  const [open, setOpen] = useState(0.15);
  useEffect(() => {
    const id = cageOpen.addListener(({ value }) => setOpen(value));
    return () => cageOpen.removeListener(id);
  }, [cageOpen]);
  const svgW = CLAW_RENDER_W, svgH = CLAW_SVG_H, cx = svgW / 2;
  const hubY = 12, hubH = 22, pivotY = hubY + hubH;
  const bladeLen = 80 + open * 10, xSpread = 5 + open * 28, ctrlBulge = 18 + open * 20;
  const pL = cx - 4, pR = cx + 4;
  const tipL_x = cx - xSpread, tipR_x = cx + xSpread, tipY = pivotY + bladeLen;
  const cp1Lx = pL - ctrlBulge*1.4, cp1Ly = pivotY + bladeLen*0.25;
  const cp2Lx = tipL_x - ctrlBulge*0.5, cp2Ly = pivotY + bladeLen*0.72;
  const cp1Rx = pR + ctrlBulge*1.4, cp1Ry = pivotY + bladeLen*0.25;
  const cp2Rx = tipR_x + ctrlBulge*0.5, cp2Ry = pivotY + bladeLen*0.72;
  const bi = 0.6;
  const cp1LxI = pL - ctrlBulge*bi*1.1, cp1LyI = pivotY + bladeLen*0.22;
  const cp2LxI = tipL_x*bi + cx*(1-bi) - ctrlBulge*0.3, cp2LyI = pivotY + bladeLen*0.68;
  const tipLxI = cx - xSpread*bi;
  const cp1RxI = pR + ctrlBulge*bi*1.1, cp1RyI = pivotY + bladeLen*0.22;
  const cp2RxI = tipR_x*bi + cx*(1-bi) + ctrlBulge*0.3, cp2RyI = pivotY + bladeLen*0.68;
  const tipRxI = cx + xSpread*bi, tipYI = pivotY + bladeLen*0.90;
  return (
    <Svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}
      style={{ marginTop: -2, overflow: 'visible' }} overflow="visible">
      <Defs>
        <SvgLinearGradient id="clawHub" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#707078"/><Stop offset="35%" stopColor="#C8C6D4"/>
          <Stop offset="55%" stopColor="#ECEAF4"/><Stop offset="100%" stopColor="#707078"/>
        </SvgLinearGradient>
        <SvgLinearGradient id="bladeF" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#909098"/><Stop offset="30%" stopColor="#DCDAE6"/>
          <Stop offset="55%" stopColor="#F4F2FF"/><Stop offset="80%" stopColor="#C4C2CE"/>
          <Stop offset="100%" stopColor="#888890"/>
        </SvgLinearGradient>
        <SvgLinearGradient id="bladeB" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#686870"/><Stop offset="40%" stopColor="#A8A6B4"/>
          <Stop offset="60%" stopColor="#C0BEC8"/><Stop offset="100%" stopColor="#686870"/>
        </SvgLinearGradient>
        <SvgLinearGradient id="bladeHL" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.6}/>
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.0}/>
        </SvgLinearGradient>
      </Defs>
      {(layer === 'back' || layer === 'all') && (<>
        <Path d={`M ${pL} ${pivotY} C ${cp1LxI} ${cp1LyI} ${cp2LxI} ${cp2LyI} ${tipLxI} ${tipYI}`}
          fill="none" stroke="url(#bladeB)" strokeWidth={3.8} strokeLinecap="round" opacity={0.65}/>
        <Path d={`M ${pR} ${pivotY} C ${cp1RxI} ${cp1RyI} ${cp2RxI} ${cp2RyI} ${tipRxI} ${tipYI}`}
          fill="none" stroke="url(#bladeB)" strokeWidth={3.8} strokeLinecap="round" opacity={0.65}/>
      </>)}
      {(layer === 'front' || layer === 'all') && (<>
        <Path d={`M ${pL} ${pivotY} C ${cp1Lx} ${cp1Ly} ${cp2Lx} ${cp2Ly} ${tipL_x} ${tipY}`}
          fill="none" stroke="url(#bladeF)" strokeWidth={4.5} strokeLinecap="round"/>
        <Path d={`M ${pL-1} ${pivotY+4} C ${cp1Lx+3} ${cp1Ly} ${cp2Lx+3} ${cp2Ly} ${tipL_x+2} ${tipY-4}`}
          fill="none" stroke="url(#bladeHL)" strokeWidth={1.5} strokeLinecap="round" opacity={0.55}/>
        <Path d={`M ${pR} ${pivotY} C ${cp1Rx} ${cp1Ry} ${cp2Rx} ${cp2Ry} ${tipR_x} ${tipY}`}
          fill="none" stroke="url(#bladeF)" strokeWidth={4.5} strokeLinecap="round"/>
        <Path d={`M ${pR+1} ${pivotY+4} C ${cp1Rx-3} ${cp1Ry} ${cp2Rx-3} ${cp2Ry} ${tipR_x-2} ${tipY-4}`}
          fill="none" stroke="url(#bladeHL)" strokeWidth={1.5} strokeLinecap="round" opacity={0.55}/>
        <Path
          d={`M ${cx-xSpread*0.62} ${pivotY+bladeLen*0.50} Q ${cx} ${pivotY+bladeLen*0.44} ${cx+xSpread*0.62} ${pivotY+bladeLen*0.50}`}
          fill="none" stroke="#A8A8B8" strokeWidth={1.2} opacity={0.60}/>
        <Ellipse cx={cx} cy={tipY} rx={Math.max(2,xSpread*0.28)} ry={3.5}
          fill="none" stroke="#C8C8D8" strokeWidth={1.4} opacity={0.75}/>
        <Rect x={cx-9} y={hubY} width={18} height={hubH} rx={5} fill="url(#clawHub)"/>
        <Ellipse cx={cx} cy={pivotY} rx={9} ry={4.5} fill="#404048"/>
        <Ellipse cx={cx} cy={hubY+5} rx={6} ry={2} fill="#ECEAF4" opacity={0.45}/>
      </>)}
    </Svg>
  );
}

export default ClawMachine;

const styles = StyleSheet.create({
  armRoot: {
    position: 'absolute',
    top: ARM_TOP,
    width: CLAW_RENDER_W,
    alignItems: 'center',
    overflow: 'visible',
  },
  aimGuide: {
    position: 'absolute',
    top: 100,
    bottom: 0,
    width: 1,
    backgroundColor: COLORS.gold,
    opacity: 0.14,
    zIndex: 1,
  },
});