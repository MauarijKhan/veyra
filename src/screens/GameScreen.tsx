/**
 * VEYRA Game Screen
 * Hosts the ClawMachine. Manages intro fade, instruction text, reset.
 */

import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, Animated, Dimensions, Image, ActivityIndicator, InteractionManager,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Asset } from 'expo-asset';
import { BAG_IMAGES, GAME_BG } from '../assets';
import { COLORS, FONTS, GAME_CONFIG, pickReward } from '../utils/theme';
import { initAudio, preloadSfx, playSfx } from '../utils/audio';
import ClawMachine from '../components/ClawMachine';
import type { RewardData } from '../AppNavigator';

const { width: W } = Dimensions.get('window');

interface Props { onReward: (r: RewardData) => void }

export default function GameScreen({ onReward }: Props) {
  const [phase, setPhase]         = useState<'intro' | 'playing' | 'done'>('intro');
  const [selectedBag]             = useState(() => Math.floor(Math.random() * GAME_CONFIG.numBags));
  const [isLoading, setIsLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [layoutReady, setLayoutReady] = useState(false);
  const [interactionsReady, setInteractionsReady] = useState(false);
  const [revealReady, setRevealReady] = useState(false);
  const [sceneVisible, setSceneVisible] = useState(false);

  const fadeIn     = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isMounted = true;

    const warmAssets = async () => {
      await initAudio();
      preloadSfx();
      const assets = [GAME_BG, ...BAG_IMAGES] as number[];
      const total = assets.length;
      let done = 0;

      for (const asset of assets) {
        // Load game images before the scene starts.
        await Asset.fromModule(asset).downloadAsync();
        done += 1;
        if (isMounted) setLoadProgress(done / total);
      }

      if (isMounted) setIsLoading(false);
    };

    warmAssets();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (isLoading) return;
    setInteractionsReady(false);
    InteractionManager.runAfterInteractions(() => {
      setInteractionsReady(true);
    });
  }, [isLoading]);

  const baseReady = !isLoading && layoutReady && interactionsReady;

  useEffect(() => {
    if (!baseReady) {
      setRevealReady(false);
      return;
    }

    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setRevealReady(true));
    });

    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [baseReady]);

  useEffect(() => {
    if (!revealReady) return;
    Animated.timing(fadeIn, {
      toValue: 1, duration: 1100, useNativeDriver: true,
    }).start(() => {
      setPhase('playing');
      setSceneVisible(true);
    });
  }, [fadeIn, revealReady]);

  const showLoader = !sceneVisible;

  const handleGrab = useCallback((bagIdx: number) => {
    setPhase('done');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playSfx('grab_success');

    const reward = pickReward();
    setTimeout(() => {
      onReward({ bag: bagIdx, reward: reward.text, rewardCode: reward.code, isWin: reward.isWin });
    }, 900);
  }, [onReward]);

  return (
    <View style={styles.root}>
      <Animated.View
        style={[styles.container, { opacity: revealReady ? fadeIn : 0 }]}
        onLayout={() => setLayoutReady(true)}
      >

        {/* Background */}
        <Image source={GAME_BG} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.warmVeil} pointerEvents="none" />

        {/* Claw machine */}
        {phase !== 'done' && (
          <ClawMachine
            selectedBagIndex={selectedBag}
            onGrabComplete={handleGrab}
          />
        )}

        {/* HUD */}
        <View style={styles.hud} pointerEvents="none">
          <Text style={styles.hudBrand}>VEYRA DROP</Text>
          <View style={styles.hudDot} />
          <Text style={styles.hudSub}>Luxury Edition</Text>
        </View>

      </Animated.View>

      {showLoader && (
        <View style={styles.loadingScreen}>
          <View style={styles.loader}>
            <Text style={styles.loaderTitle}>Loading the drop</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(loadProgress * 100)}%` }]} />
            </View>
            <Text style={styles.progressText}>{Math.round(loadProgress * 100)}%</Text>
            <ActivityIndicator size="small" color={COLORS.goldDark} style={styles.spinner} />
          </View>
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgDeep },
  container: { flex: 1, backgroundColor: COLORS.bgDeep },
  loadingScreen: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.bgDeep,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  warmVeil:  { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(245,232,208,0.06)' },
  hud: {
    position: 'absolute', top: 26, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  hudBrand: {
    fontFamily: FONTS.heading, fontSize: 12,
    color: COLORS.inkDark, letterSpacing: 5, textTransform: 'uppercase',
  },
  hudDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: COLORS.gold },
  hudSub: {
    fontFamily: 'System', fontSize: 10,
    color: COLORS.inkLight, letterSpacing: 3, textTransform: 'uppercase',
  },
  loader: {
    width: '100%',
    paddingVertical: 18,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(245,240,232,0.9)',
    borderRadius: 16,
    alignItems: 'center',
  },
  loaderTitle: {
    fontFamily: FONTS.heading,
    fontSize: 16,
    color: COLORS.inkDark,
    letterSpacing: 1,
    marginBottom: 12,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 999,
    backgroundColor: COLORS.beige,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.gold,
  },
  progressText: {
    marginTop: 8,
    fontFamily: FONTS.body,
    fontSize: 12,
    color: COLORS.inkMid,
    letterSpacing: 2,
  },
  spinner: { marginTop: 6 },
});
