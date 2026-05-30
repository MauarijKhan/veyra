/**
 * VEYRA QR Screen
 * Shows a branded redemption card with QR code + reward code.
 * Gold timer bar counts down to auto-reset.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Animated, Dimensions,
  TouchableOpacity, Image, ScrollView,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { VEYRA_LOGO } from '../assets';
import { COLORS, FONTS, TIMING } from '../utils/theme';
import type { RewardData } from '../AppNavigator';

const { width: W } = Dimensions.get('window');
const AUTO_RESET = 30;
const QR_BASE    = 'https://www.instagram.com/veyraofficial._';

interface Props {
  reward: RewardData;
  userName: string;
  onDone: () => void;
}

export default function QRScreen({ reward, userName, onDone }: Props) {
  const [countdown, setCountdown] = useState(AUTO_RESET);

  const fade      = useRef(new Animated.Value(0)).current;
  const cardY     = useRef(new Animated.Value(44)).current;
  const cardSc    = useRef(new Animated.Value(0.93)).current;
  const qrOpac    = useRef(new Animated.Value(0)).current;
  const sentOpac  = useRef(new Animated.Value(0)).current;
  const timerW    = useRef(new Animated.Value(1)).current;

  const qrValue = QR_BASE;
  const firstName = userName.split(' ')[0] || 'Guest';

  useEffect(() => {
    Animated.sequence([
      Animated.timing(fade,  { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(cardY,  { toValue: 0, tension: 50, friction: 9, useNativeDriver: true }),
        Animated.spring(cardSc, { toValue: 1, tension: 50, friction: 9, useNativeDriver: true }),
      ]),
      Animated.timing(qrOpac,   { toValue: 1, duration: 550, useNativeDriver: true }),
      Animated.delay(280),
      Animated.timing(sentOpac, { toValue: 1, duration: 480, useNativeDriver: true }),
    ]).start();

    // Auto-reset timer bar
    Animated.timing(timerW, {
      toValue: 0, duration: AUTO_RESET * 1000, useNativeDriver: false,
    }).start(() => onDone());

    const iv = setInterval(() => setCountdown(c => {
      if (c <= 1) { clearInterval(iv); return 0; }
      return c - 1;
    }), 1000);
    return () => clearInterval(iv);
  }, []);

  const timerBarW = timerW.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Animated.View style={[styles.container, { opacity: fade }]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Logo header */}
        <View style={styles.header}>
          <Image source={VEYRA_LOGO} style={styles.logo} resizeMode="contain" />
          <View style={styles.headerDivider} />
          <Text style={styles.headerSub}>Your Reward</Text>
        </View>

        {/* Card */}
        <Animated.View style={[styles.card, {
          transform: [{ translateY: cardY }, { scale: cardSc }],
        }]}>

          {/* Card top strip */}
          <View style={styles.topStrip}>
            <Text style={styles.topStripTxt}>VEYRA — EXCLUSIVE OFFER</Text>
          </View>

          {/* Greeting + reward */}
          <Text style={styles.greeting}>
            {reward.isWin
              ? `You've unlocked something special, ${firstName}.`
              : `Thank you for playing, ${firstName}.`}
          </Text>
          <Text style={styles.rewardSummary}>{reward.reward}</Text>

          <View style={styles.cardRule} />

          {/* QR Code */}
          <Animated.View style={[styles.qrBox, { opacity: qrOpac }]}>
            <QRCode
              value={qrValue}
              size={W * 0.44}
              color={COLORS.inkDark}
              backgroundColor={COLORS.cream}
            />
          </Animated.View>

          {/* Code row */}
          <View style={styles.codeRow}>
            <Text style={styles.codeLabel}>Code</Text>
            <Text style={styles.codeVal}>{reward.rewardCode}</Text>
          </View>

          {/* Sent confirmation */}
          <Animated.View style={[styles.sentRow, { opacity: sentOpac }]}>
            <View style={styles.sentDot} />
            <Text style={styles.sentTxt}>Saved to your session</Text>
          </Animated.View>

          {/* Card bottom */}
          <View style={styles.bottomStrip}>
            <Text style={styles.bottomTxt}>Scan within 48 hours · veyra.com</Text>
          </View>
        </Animated.View>

        {/* Hint */}
        <Text style={styles.hint}>
          Scan the QR code at checkout to redeem your reward.
        </Text>

        {/* Done */}
        <TouchableOpacity style={styles.doneBtn} onPress={onDone} activeOpacity={0.85}>
          <Text style={styles.doneTxt}>Done</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Auto-reset bar */}
      <View style={styles.timerTrack}>
        <Animated.View style={[styles.timerBar, { width: timerBarW }]} />
      </View>
      <Text style={styles.timerTxt}>Returning in {countdown}s</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll:    { alignItems: 'center', paddingBottom: 24 },
  header:    { alignItems: 'center', paddingTop: 48, paddingBottom: 18, gap: 8 },
  logo:      { width: W * 0.36, height: 30, tintColor: COLORS.inkDark },
  headerDivider: { width: 1, height: 14, backgroundColor: COLORS.taupe },
  headerSub: {
    fontFamily: 'System', fontSize: 10,
    color: COLORS.inkLight, letterSpacing: 4, textTransform: 'uppercase',
  },
  card: {
    width: W * 0.86,
    backgroundColor: COLORS.cream,
    borderRadius: 16,
    borderWidth: 1, borderColor: COLORS.beige,
    overflow: 'hidden',
    shadowColor: COLORS.inkDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07, shadowRadius: 22, elevation: 6,
  },
  topStrip: {
    backgroundColor: COLORS.inkDark,
    paddingVertical: 9, alignItems: 'center',
  },
  topStripTxt: {
    fontFamily: 'System', fontSize: 9,
    color: COLORS.cream, letterSpacing: 5, textTransform: 'uppercase',
  },
  greeting: {
    fontFamily: FONTS.heading, fontSize: 14,
    color: COLORS.inkDark, textAlign: 'center',
    paddingHorizontal: 24, paddingTop: 20, lineHeight: 22,
  },
  rewardSummary: {
    fontFamily: FONTS.heading, fontSize: 19,
    color: COLORS.inkDark, textAlign: 'center',
    paddingHorizontal: 24, paddingTop: 8, paddingBottom: 18, lineHeight: 28,
  },
  cardRule: { height: 1, backgroundColor: COLORS.beige, marginHorizontal: 24, marginBottom: 18 },
  qrBox: {
    alignSelf: 'center',
    padding: 16, borderRadius: 8,
    backgroundColor: COLORS.cream,
    borderWidth: 1, borderColor: COLORS.beige,
    marginBottom: 14,
  },
  codeRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 12, marginBottom: 10,
  },
  codeLabel: {
    fontFamily: 'System', fontSize: 10,
    color: COLORS.inkFaint, letterSpacing: 3, textTransform: 'uppercase',
  },
  codeVal: {
    fontFamily: FONTS.heading, fontSize: 20, color: COLORS.inkDark, letterSpacing: 4,
  },
  sentRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6, marginBottom: 14,
  },
  sentDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.successGreen },
  sentTxt: {
    fontFamily: 'System', fontSize: 11,
    color: COLORS.successGreen, letterSpacing: 0.5,
  },
  bottomStrip: { backgroundColor: COLORS.bgDeep, paddingVertical: 10, alignItems: 'center' },
  bottomTxt: {
    fontFamily: 'System', fontSize: 9,
    color: COLORS.inkFaint, letterSpacing: 2, textTransform: 'uppercase',
  },
  hint: {
    fontFamily: 'System', fontSize: 11,
    color: COLORS.inkLight, textAlign: 'center',
    paddingHorizontal: 40, marginTop: 20, lineHeight: 18,
  },
  doneBtn: {
    marginTop: 18, paddingHorizontal: 52, paddingVertical: 14,
    borderWidth: 1, borderColor: COLORS.taupe, borderRadius: 8,
  },
  doneTxt: {
    fontFamily: FONTS.heading, fontSize: 12,
    color: COLORS.inkDark, letterSpacing: 4, textTransform: 'uppercase',
  },
  timerTrack: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: 3,
    backgroundColor: COLORS.beige,
  },
  timerBar: { height: 3, backgroundColor: COLORS.gold },
  timerTxt: {
    position: 'absolute', bottom: 8, right: 18,
    fontFamily: 'System', fontSize: 9,
    color: COLORS.inkFaint, letterSpacing: 2,
  },
});
