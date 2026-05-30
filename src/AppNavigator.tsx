import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS } from './utils/theme';
import { initAudio, playLoopSfx, stopSfx } from './utils/audio';

import IdleScreen        from './screens/IdleScreen';
import TapToBeginScreen  from './screens/TapToBeginScreen';
import EnterDetailsScreen from './screens/EnterDetailsScreen';
import GameScreen        from './screens/GameScreen';
import RewardScreen      from './screens/RewardScreen';
import QRScreen          from './screens/QRScreen';

export type Screen = 'idle' | 'tapToBegin' | 'enterDetails' | 'game' | 'reward' | 'qr';

export interface UserData   { name: string; phone: string }
export interface RewardData { bag: number; reward: string; rewardCode: string; isWin: boolean }

export default function AppNavigator() {
  const [screen,     setScreen]     = useState<Screen>('idle');
  const [userData,   setUserData]   = useState<UserData>({ name: '', phone: '' });
  const [rewardData, setRewardData] = useState<RewardData | null>(null);

  const go = useCallback((s: Screen) => setScreen(s), []);

  useEffect(() => {
    let cancelled = false;

    const syncAudio = async () => {
      await initAudio();
      if (cancelled) return;

      if (screen === 'idle') {
        await stopSfx('bg_music');
        return;
      }

      await playLoopSfx('bg_music');
    };

    void syncAudio();

    return () => {
      cancelled = true;
    };
  }, [screen]);

  return (
    <View style={styles.root}>
      {screen === 'idle' && (
        <IdleScreen onInteract={() => go('tapToBegin')} />
      )}
      {screen === 'tapToBegin' && (
        <TapToBeginScreen onTap={() => go('enterDetails')} />
      )}
      {screen === 'enterDetails' && (
        <EnterDetailsScreen
          onBegin={(d: UserData) => { setUserData(d); go('game'); }}
        />
      )}
      {screen === 'game' && (
        <GameScreen
          onReward={(r: RewardData) => { setRewardData(r); go('reward'); }}
        />
      )}
      {screen === 'reward' && rewardData && (
        <RewardScreen reward={rewardData} userName={userData.name} onContinue={() => go('qr')} />
      )}
      {screen === 'qr' && rewardData && (
        <QRScreen
          reward={rewardData}
          userName={userData.name}
          onDone={() => { setRewardData(null); setUserData({ name: '', phone: '' }); go('idle'); }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
});
