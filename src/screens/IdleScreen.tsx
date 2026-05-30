/**
 * VEYRA Idle Screen
 * Three stacked campaign videos — center = color, top/bottom = desaturated.
 * When center ends the stack scrolls up and the next video becomes center.
 * Tap anywhere → TapToBegin.
 */

import React, { useRef, useState, useEffect, useCallback, useLayoutEffect } from 'react';
import {
  View, StyleSheet, TouchableWithoutFeedback,
  Animated, Dimensions, Image, Easing,
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import { LinearGradient } from 'expo-linear-gradient';
import { CAMPAIGN_VIDEOS, VEYRA_LOGO } from '../assets';
import { FONTS, TIMING } from '../utils/theme';

const { width: W, height: H } = Dimensions.get('window');

const CENTER_W = W;
const CENTER_H = (CENTER_W * 9) / 16;
const SIDE_SCALE = 0.86;
const GAP = 18;
const STRIP_H = 72;
const STACK_H = CENTER_H * 3 + GAP * 2;
const STACK_TOP = Math.max(0, (H - STRIP_H - STACK_H) / 2);
const STACK_SHIFT = CENTER_H + GAP;

interface Props { onInteract: () => void }

export default function IdleScreen({ onInteract }: Props) {
  const n = CAMPAIGN_VIDEOS.length;
  const [order, setOrder] = useState<number[]>(() => {
    if (n <= 0) return [];
    const last = (n - 1 + n) % n;
    const next = (0 + 1) % n;
    return [last, 0, next];
  });

  const scrollAnim = useRef(new Animated.Value(0)).current; // 0→1 during transition
  const tapFade    = useRef(new Animated.Value(1)).current;
  const pulse      = useRef(new Animated.Value(0.5)).current;
  const sideFade   = useRef(new Animated.Value(1)).current;
  const exitFade   = useRef(new Animated.Value(0)).current;
  const isTransitioning = useRef(false);
  const pendingReset = useRef(false);
  const videoRefs = useRef<(Video | null)[]>([]);
  const hasStarted = useRef(false);
  const isExiting = useRef(false);
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1,   duration: 2000, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 2000, useNativeDriver: true }),
      ])
    );
    pulseLoop.current = loop;
    loop.start();
    return () => loop.stop();
  }, []);

  const handleVideoEnd = useCallback(() => {
    if (isTransitioning.current || isExiting.current) return;
    isTransitioning.current = true;
    Animated.timing(scrollAnim, {
      toValue: 1,
      duration: TIMING.cinematic,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      pendingReset.current = true;
      setOrder(([top, center, bottom]) => [center, bottom, top]);
      isTransitioning.current = false;
    });
  }, [scrollAnim]);

  const handleTap = useCallback(() => {
    if (isExiting.current) return;
    isExiting.current = true;
    pulseLoop.current?.stop();
    scrollAnim.stopAnimation();
    sideFade.stopAnimation();
    tapFade.stopAnimation();
    tapFade.setValue(1);
    exitFade.stopAnimation();
    videoRefs.current.forEach(ref => {
      ref?.setStatusAsync({ volume: 0 }).catch(() => {});
    });
    Animated.timing(exitFade, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      videoRefs.current.forEach(ref => {
        ref?.setStatusAsync({ shouldPlay: false }).catch(() => {});
      });
      onInteract();
    });
  }, [tapFade, onInteract, scrollAnim, sideFade, exitFade]);

  const topIdx = order[0];
  const centerIdx = order[1];
  const bottomIdx = order[2];

  const resetSideVideo = useCallback((idx?: number) => {
    if (idx == null || idx === centerIdx) return;
    const ref = videoRefs.current[idx];
    ref?.setStatusAsync({ positionMillis: 0, shouldPlay: false }).catch(() => {});
  }, [centerIdx]);

  useLayoutEffect(() => {
    if (!pendingReset.current) return;
    scrollAnim.setValue(0);
    pendingReset.current = false;
  }, [order, scrollAnim]);

  useEffect(() => {
    if (centerIdx == null) return;
    hasStarted.current = false;
    const centerVideo = videoRefs.current[centerIdx];
    centerVideo?.setStatusAsync({ positionMillis: 0, shouldPlay: true }).catch(() => {});
  }, [centerIdx]);

  useEffect(() => {
    resetSideVideo(topIdx);
    resetSideVideo(bottomIdx);
  }, [topIdx, bottomIdx, resetSideVideo]);

  useEffect(() => {
    if (isExiting.current) return;
    sideFade.stopAnimation();
    sideFade.setValue(0);
    Animated.timing(sideFade, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [topIdx, bottomIdx, sideFade]);

  // Stack shifts upward so the bottom video lands in center.
  const stackTY = scrollAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -STACK_SHIFT],
  });

  const centerOpacity = scrollAnim.interpolate({
    inputRange: [0, 0.6, 1], outputRange: [1, 0.35, 0],
  });
  const nextOpacity = scrollAnim.interpolate({
    inputRange: [0, 0.5, 1], outputRange: [0.3, 0.7, 1],
  });
  const nextBwOpacity = scrollAnim.interpolate({
    inputRange: [0, 1], outputRange: [1, 0],
  });
  const centerScale = scrollAnim.interpolate({
    inputRange: [0, 1], outputRange: [1, SIDE_SCALE],
  });
  const bottomScale = scrollAnim.interpolate({
    inputRange: [0, 1], outputRange: [SIDE_SCALE, 1],
  });
  const topScale = scrollAnim.interpolate({
    inputRange: [0, 1], outputRange: [SIDE_SCALE, SIDE_SCALE],
  });

  return (
    <TouchableWithoutFeedback onPress={handleTap}>
      <Animated.View style={[styles.container, { opacity: tapFade }]}>

        <Animated.View style={[styles.stack, { top: STACK_TOP, transform: [{ translateY: stackTY }] }]}> 

          {[topIdx, centerIdx, bottomIdx].map((videoIndex, slotIdx) => {
            if (videoIndex == null) return null;

            const isCenter = slotIdx === 1;
            const slotOpacity = isCenter
              ? centerOpacity
              : slotIdx === 2
                ? Animated.multiply(nextOpacity, sideFade)
                : Animated.multiply(sideFade, 0.3);
            const slotScale = isCenter
              ? centerScale
              : slotIdx === 2
                ? bottomScale
                : topScale;

            return (
              <Animated.View
                key={videoIndex}
                style={[
                  styles.slot,
                  slotIdx < 2 ? styles.slotGap : null,
                  { opacity: slotOpacity, transform: [{ scale: slotScale }] },
                ]}
              >
                <Video
                  ref={ref => { videoRefs.current[videoIndex] = ref; }}
                  source={CAMPAIGN_VIDEOS[videoIndex]}
                  style={StyleSheet.absoluteFill}
                  resizeMode={ResizeMode.COVER}
                  isMuted={!isCenter}
                  isLooping={false}
                  shouldPlay={isCenter}
                  onPlaybackStatusUpdate={isCenter ? status => {
                    if (!status.isLoaded) return;
                    if (isExiting.current) return;
                    if (!hasStarted.current) {
                      const started = (status.isPlaying || (status.positionMillis ?? 0) > 200);
                      if (!started) return;
                      hasStarted.current = true;
                    }
                    if (status.didJustFinish) {
                      handleVideoEnd();
                      return;
                    }
                    if (
                      !isTransitioning.current &&
                      status.durationMillis != null &&
                      status.positionMillis != null &&
                      status.durationMillis > 1000 &&
                      status.positionMillis >= status.durationMillis - 120
                    ) {
                      handleVideoEnd();
                    }
                  } : undefined}
                />
                {!isCenter && (
                  slotIdx === 2
                    ? <Animated.View style={[styles.bwOverlay, { opacity: nextBwOpacity }]} />
                    : <View style={styles.bwOverlay} />
                )}
              </Animated.View>
            );
          })}

        </Animated.View>

        {/* Bottom gradient */}
        <LinearGradient
          colors={['transparent', 'rgba(10,8,6,0.7)']}
          style={styles.bottomGrad}
          pointerEvents="none"
        />

        {/* Tap hint */}
        <Animated.Text style={[styles.hint, { opacity: pulse }]} pointerEvents="none">
          TOUCH TO ENTER
        </Animated.Text>

        {/* Bottom logo strip */}
        {/* <View style={styles.logoStrip} pointerEvents="none">
          <Image source={VEYRA_LOGO} style={styles.logo} resizeMode="contain" />
        </View> */}

        {/* <Animated.View style={[styles.exitOverlay, { opacity: exitFade }]} pointerEvents="none" /> */}

      </Animated.View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0806', overflow: 'hidden' },
  stack:     { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  slot:      { width: CENTER_W, height: CENTER_H, overflow: 'hidden', borderRadius: 6 },
  slotGap:   { marginBottom: GAP },
  bwOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,8,6,0.6)' },
  bottomGrad:{ position: 'absolute', bottom: STRIP_H, left: 0, right: 0, height: STRIP_H + 110 },
  hint: {
    position: 'absolute', bottom: STRIP_H + 16, alignSelf: 'center',
    color: 'rgba(255,255,255,0.72)',
    fontFamily: FONTS.heading, fontSize: 11, letterSpacing: 5,
  },
  logoStrip: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: STRIP_H,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F5F0E8',
  },
  logo: { height: 96},
  exitOverlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: '#0A0806',
  },
});
