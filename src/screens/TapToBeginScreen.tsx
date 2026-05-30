/**
 * VEYRA — Tap To Begin
 * Logo fades + slides in, gold divider draws, "Tap To Begin" pulses.
 */

import React, { useEffect, useRef } from 'react';
import {
  View, Text, Image, StyleSheet, TouchableWithoutFeedback,
  Animated, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { VEYRA_LOGO } from '../assets';
import { COLORS, FONTS, TIMING } from '../utils/theme';

const { width: W, height: H } = Dimensions.get('window');

interface Props { onTap: () => void }

export default function TapToBeginScreen({ onTap }: Props) {
  const fade      = useRef(new Animated.Value(0)).current;
  const logoY     = useRef(new Animated.Value(28)).current;
  const dividerW  = useRef(new Animated.Value(0)).current;
  const pulse     = useRef(new Animated.Value(0.45)).current;
  const exitFade  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fade,   { toValue: 1, duration: TIMING.verySlow,  useNativeDriver: true }),
        Animated.timing(logoY,  { toValue: 0, duration: TIMING.verySlow,  useNativeDriver: true }),
      ]),
      Animated.timing(dividerW, { toValue: 1, duration: 900, useNativeDriver: false }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1,    duration: 2000, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 0.45, duration: 2000, useNativeDriver: true }),
        ])
      ),
    ]).start();
  }, []);

  const handleTap = () => {
    Animated.timing(exitFade, {
      toValue: 0, duration: TIMING.slow, useNativeDriver: true,
    }).start(onTap);
  };

  const dividerInterp = dividerW.interpolate({
    inputRange: [0, 1], outputRange: ['0%', '38%'],
  });

  return (
    <TouchableWithoutFeedback onPress={handleTap}>
      <Animated.View style={[styles.container, { opacity: exitFade }]}>

        {/* Subtle warm radial background */}
        <View style={styles.radialBg} />

        {/* Grain texture overlay dots */}
        {Array.from({ length: 20 }).map((_, i) => (
          <View key={i} style={[styles.grainDot, {
            top:  `${4 + i * 4.8}%` as any,
            left: `${(i * 17 + 5) % 92}%` as any,
            opacity: 0.03 + (i % 4) * 0.01,
            width:  60 + (i % 3) * 40,
            height: 60 + (i % 3) * 40,
          }]} />
        ))}

        <Animated.View style={[styles.content, { opacity: fade, transform: [{ translateY: logoY }] }]}>

          {/* Logo */}
          <Image source={VEYRA_LOGO} style={styles.logo} resizeMode="contain" />

          {/* Gold rule */}
          <Animated.View style={[styles.rule, { width: dividerInterp }]} />

          {/* Subtitle */}
          <Text style={styles.subtitle}>Digital Drop Experience</Text>

          <View style={{ height: H * 0.1 }} />

          {/* CTA */}
          <Animated.Text style={[styles.cta, { opacity: pulse }]}>
            Tap To Begin
          </Animated.Text>

          <Text style={styles.ctaHint}>Touch anywhere to continue</Text>
        </Animated.View>

        {/* Bottom copyright */}
        <Animated.Text style={[styles.copyright, { opacity: fade }]}>
          © VEYRA — Luxury Edition
        </Animated.Text>

      </Animated.View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: COLORS.bg,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  radialBg: {
    position: 'absolute', width: W * 1.4, height: W * 1.4,
    borderRadius: W * 0.7, top: '10%', alignSelf: 'center',
    backgroundColor: COLORS.goldLight, opacity: 0.07,
  },
  grainDot: {
    position: 'absolute', borderRadius: 999,
    backgroundColor: COLORS.gold,
  },
  content: { alignItems: 'center', paddingHorizontal: 40 },
  logo: {
    width: W * 0.58, height: 88,
    tintColor: COLORS.inkDark, marginBottom: 22,
  },
  rule: { height: 1, backgroundColor: COLORS.gold, marginBottom: 14 },
  subtitle: {
    fontFamily: FONTS.heading, fontSize: 10,
    color: COLORS.inkLight, letterSpacing: 5,
    textTransform: 'uppercase',
  },
  cta: {
    fontFamily: FONTS.heading, fontSize: 30,
    color: COLORS.inkDark, letterSpacing: 2, marginBottom: 12,
  },
  ctaHint: {
    fontFamily: 'System', fontSize: 10,
    color: COLORS.inkFaint, letterSpacing: 3, textTransform: 'uppercase',
  },
  copyright: {
    position: 'absolute', bottom: 28, alignSelf: 'center',
    fontFamily: 'System', fontSize: 9,
    color: COLORS.inkFaint, letterSpacing: 2, textTransform: 'uppercase',
  },
});
