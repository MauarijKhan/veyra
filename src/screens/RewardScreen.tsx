/**
 * VEYRA Reward Screen
 * 1. Screen fades in
 * 2. Bag drops to center (spring)
 * 3. Glow flash (bag "opens")
 * 4. Paper slides up from behind bag
 * 5. Reward text fades in on paper
 * 6. Confetti dots scatter (win only)
 * 7. CTA button appears
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Animated, Dimensions,
  TouchableOpacity, Image,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import ConfettiCannon from 'react-native-confetti-cannon';
import { BAG_IMAGES } from '../assets';
import { COLORS, FONTS, TIMING } from '../utils/theme';
import { playSfx } from '../utils/audio';
import type { RewardData } from '../AppNavigator';

const { width: W, height: H } = Dimensions.get('window');
const BAG_W = W * 0.52;
const BAG_H = BAG_W * 1.28;
const PAPER_FULL_H = H * 0.42;
const PAPER_PEEK_RATIO = 0.38;
const BALL_SIZE = 22;
const BAG_LOWER_Y = H * 0.18;
const PAPER_FROM_PILL_Y = H * 0.18;

interface Props {
  reward: RewardData;
  userName: string;
  onContinue: () => void;
}

export default function RewardScreen({ reward, userName, onContinue }: Props) {
  const [burstKey, setBurstKey] = useState(0);
  const fade       = useRef(new Animated.Value(0)).current;
  const bagY       = useRef(new Animated.Value(-H * 0.28)).current;
  const bagScale   = useRef(new Animated.Value(0.82)).current;
  const ballOpac   = useRef(new Animated.Value(0)).current;
  const ballScale  = useRef(new Animated.Value(0)).current;
  const ballY      = useRef(new Animated.Value(0)).current;
  const paperY     = useRef(new Animated.Value(PAPER_FROM_PILL_Y)).current;
  const paperOpac  = useRef(new Animated.Value(0)).current;
  const paperRot   = useRef(new Animated.Value(-6)).current;
  const paperScale = useRef(new Animated.Value(0)).current;
  const txtOpac    = useRef(new Animated.Value(0)).current;
  const txtScale   = useRef(new Animated.Value(0.86)).current;
  const confetti   = useRef(new Animated.Value(0)).current;
  const ctaOpac    = useRef(new Animated.Value(0)).current;
  const ctaY       = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    const FADE = 600;
    const BAG_SPRING = 520;
    const DELAY_1 = 350;
    const CAPSULE = 140;
    const RETURN = 180;
    const BAG_LOWER = 320;
    const PAPER_PEEK = 420;

    const capsuleAt = FADE + BAG_SPRING + DELAY_1;
    const paperUnfurlAt = capsuleAt + CAPSULE + RETURN + BAG_LOWER + PAPER_PEEK;
    const confettiAt = paperUnfurlAt + TIMING.slow + TIMING.normal;

    const timeouts: ReturnType<typeof setTimeout>[] = [];
    timeouts.push(setTimeout(() => playSfx('capsule_pop'), capsuleAt));
    timeouts.push(setTimeout(() => setBurstKey(key => key + 1), capsuleAt + 40));
    timeouts.push(setTimeout(() => playSfx('paper_unfurl'), paperUnfurlAt));
    if (reward.isWin) {
      timeouts.push(setTimeout(() => playSfx('win_confetti'), confettiAt));
    }

    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(bagY,    { toValue: 0, tension: 48, friction: 9, useNativeDriver: true }),
        Animated.spring(bagScale,{ toValue: 1, tension: 48, friction: 9, useNativeDriver: true }),
      ]),
      Animated.delay(350),
      // Capsule pops out as bag dips
      Animated.parallel([
        Animated.timing(bagY,      { toValue: 12, duration: 140, useNativeDriver: true }),
        Animated.timing(ballOpac,  { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.spring(ballScale, { toValue: 1, tension: 90, friction: 8, useNativeDriver: true }),
        Animated.spring(ballY,     { toValue: -BAG_H * 0.36, tension: 80, friction: 7, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(bagY,          { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(ballOpac,      { toValue: 0, duration: 160, useNativeDriver: true }),
        Animated.timing(ballScale,     { toValue: 0.1, duration: 160, useNativeDriver: true }),
      ]),
      // Bag settles lower so the paper can open fully
      Animated.timing(bagY, { toValue: BAG_LOWER_Y, duration: 320, useNativeDriver: true }),
      // Scroll peeks out of bag
      Animated.parallel([
        Animated.timing(paperScale,{ toValue: PAPER_PEEK_RATIO, duration: 420, useNativeDriver: true }),
        Animated.timing(paperY,    { toValue: 24, duration: 420, useNativeDriver: true }),
        Animated.timing(paperOpac, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]),
      // Scroll opens
      Animated.parallel([
        Animated.timing(paperScale,{ toValue: 1, duration: TIMING.slow, useNativeDriver: true }),
        Animated.timing(paperY,    { toValue: 0, duration: TIMING.slow, useNativeDriver: true }),
        Animated.timing(paperRot,  { toValue: 0, duration: TIMING.slow, useNativeDriver: true }),
      ]),
      // Text reveals
      Animated.parallel([
        Animated.timing(txtOpac,  { toValue: 1, duration: TIMING.normal, useNativeDriver: true }),
        Animated.spring(txtScale, { toValue: 1, tension: 60, friction: 10, useNativeDriver: true }),
      ]),
      // Confetti for wins
      ...(reward.isWin
        ? [Animated.timing(confetti, { toValue: 1, duration: 400, useNativeDriver: true })]
        : []),
      Animated.delay(250),
      // CTA
      Animated.parallel([
        Animated.timing(ctaOpac, { toValue: 1, duration: TIMING.normal, useNativeDriver: true }),
        Animated.timing(ctaY,    { toValue: 0, duration: TIMING.normal, useNativeDriver: true }),
      ]),
    ]).start();

    if (reward.isWin) {
      setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), 1800);
    }
    return () => {
      timeouts.forEach(timeoutId => clearTimeout(timeoutId));
    };
  }, []);

  const rotStr = paperRot.interpolate({ inputRange: [-10, 0], outputRange: ['-10deg', '0deg'] });
  const paperAnchor = paperScale.interpolate({
    inputRange: [0, 1],
    outputRange: [PAPER_FULL_H / 2, 0],
  });
  const paperYAnchored = Animated.add(paperY, paperAnchor);
  const firstName = userName.split(' ')[0] || 'Dear Guest';

  return (
    <Animated.View style={[styles.container, { opacity: fade }]}>
      {burstKey > 0 && (
        <ConfettiCannon
          key={`capsule-burst-${burstKey}`}
          count={22}
          origin={{ x: W / 2, y: 0 }}
          fadeOut
          autoStart
        />
      )}

      {/* Confetti (win only) */}
      {reward.isWin && (
        <Animated.View style={[styles.confettiLayer, { opacity: confetti }]} pointerEvents="none">
          {Array.from({ length: 22 }).map((_, i) => (
            <View key={i} style={[styles.confDot, {
              top:  `${6 + (i * 4.3) % 44}%` as any,
              left: `${(i * 4.7 + 3) % 94}%` as any,
              backgroundColor: i % 3 === 0 ? COLORS.gold : i % 3 === 1 ? COLORS.taupe : COLORS.inkFaint,
              width:  3 + (i % 3), height: 3 + (i % 3),
              transform: [{ rotate: `${i * 19}deg` }],
            }]} />
          ))}
        </Animated.View>
      )}

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTxt}>
          {reward.isWin ? `Congratulations, ${firstName}` : `For You, ${firstName}`}
        </Text>
      </View>

      {/* Stage */}
      <View style={styles.stage}>

        {/* Paper (behind bag visually, but shown above in z after reveal) */}
        <Animated.View style={[styles.paperShell, {
          opacity: paperOpac,
          transform: [
            { translateY: paperYAnchored },
            { rotate: rotStr },
            { scaleY: paperScale },
          ],
        }]}>
          <View style={styles.paper}>
          <View style={styles.paperHead}>
            <View style={styles.paperRule} />
            <Text style={styles.paperLabel}>VEYRA</Text>
            <View style={styles.paperRule} />
          </View>

          <Animated.Text style={[styles.rewardTxt, { opacity: txtOpac, transform: [{ scale: txtScale }] }]}>
            {reward.reward}
          </Animated.Text>

          {reward.isWin && (
            <Animated.View style={[styles.codeBox, { opacity: txtOpac }]}>
              <Text style={styles.codeLabel}>Reward Code</Text>
              <Text style={styles.codeVal}>{reward.rewardCode}</Text>
            </Animated.View>
          )}

            <View style={styles.paperFold} />
          </View>
        </Animated.View>

        {/* Bag */}
        <Animated.View style={[styles.bagWrap, {
          transform: [{ translateY: bagY }, { scale: bagScale }],
        }]}>
          <Image source={BAG_IMAGES[reward.bag]} style={styles.bagImg} resizeMode="contain" />
          <Animated.View style={[styles.ball, {
            opacity: ballOpac,
            transform: [{ translateY: ballY }, { scale: ballScale }],
          }]} />
        </Animated.View>

      </View>

      {/* CTA */}
      <Animated.View style={[styles.ctaWrap, { opacity: ctaOpac, transform: [{ translateY: ctaY }] }]}>
        <TouchableOpacity style={styles.ctaBtn} onPress={onContinue} activeOpacity={0.86}>
          <Text style={styles.ctaTxt}>
            {reward.isWin ? 'Claim Your Reward  →' : 'View Details  →'}
          </Text>
        </TouchableOpacity>
      </Animated.View>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  confettiLayer: { ...StyleSheet.absoluteFillObject },
  confDot: { position: 'absolute', borderRadius: 2 },
  header: {
    paddingTop: 52, paddingBottom: 16,
    alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: COLORS.beige,
    marginHorizontal: 32,
  },
  headerTxt: {
    fontFamily: FONTS.heading, fontSize: 13,
    color: COLORS.inkLight, letterSpacing: 3, textTransform: 'uppercase',
  },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  paperShell: {
    position: 'absolute',
    top: H * 0.04,
    left: W * 0.06, right: W * 0.06,
    height: PAPER_FULL_H,
    overflow: 'hidden',
    zIndex: 10,
  },
  paper: {
    height: PAPER_FULL_H,
    backgroundColor: COLORS.cream,
    borderRadius: 8, padding: 28,
    borderWidth: 1, borderColor: COLORS.beige,
    shadowColor: COLORS.inkDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07, shadowRadius: 14,
    elevation: 5,
  },
  paperHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, gap: 10 },
  paperRule: { flex: 1, height: 1, backgroundColor: COLORS.gold, opacity: 0.5 },
  paperLabel: {
    fontFamily: FONTS.heading, fontSize: 10,
    color: COLORS.gold, letterSpacing: 6, textTransform: 'uppercase',
  },
  rewardTxt: {
    fontFamily: FONTS.heading, fontSize: 24,
    color: COLORS.inkDark, textAlign: 'center',
    lineHeight: 34, marginBottom: 18,
  },
  codeBox: {
    borderTopWidth: 1, borderTopColor: COLORS.beige,
    paddingTop: 14, alignItems: 'center', gap: 5,
  },
  codeLabel: {
    fontFamily: 'System', fontSize: 9,
    color: COLORS.inkFaint, letterSpacing: 4, textTransform: 'uppercase',
  },
  codeVal: {
    fontFamily: FONTS.heading, fontSize: 21,
    color: COLORS.inkDark, letterSpacing: 5,
  },
  paperFold: { marginTop: 14, height: 2, backgroundColor: COLORS.beige, borderRadius: 1, opacity: 0.5 },
  bagWrap: { width: BAG_W, height: BAG_H, alignItems: 'center', justifyContent: 'center' },
  bagImg:  { width: BAG_W, height: BAG_H },
  ball: {
    position: 'absolute',
    width: BALL_SIZE, height: BALL_SIZE,
    borderRadius: BALL_SIZE / 2,
    backgroundColor: COLORS.goldLight,
    top: BAG_H * 0.28,
    left: (BAG_W - BALL_SIZE) / 2,
    shadowColor: COLORS.goldDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25, shadowRadius: 8,
    elevation: 6,
  },
  ctaWrap: { paddingHorizontal: 32, paddingBottom: 52 },
  ctaBtn: {
    height: 56, backgroundColor: COLORS.inkDark,
    borderRadius: 10, alignItems: 'center', justifyContent: 'center',
  },
  ctaTxt: {
    fontFamily: FONTS.heading, fontSize: 13,
    color: COLORS.cream, letterSpacing: 3, textTransform: 'uppercase',
  },
});
