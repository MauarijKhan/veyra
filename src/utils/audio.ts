import { Audio } from 'expo-av';
import { SFX } from '../assets';

export type SfxName = keyof typeof SFX;

type SoundCache = Map<SfxName, Audio.Sound>;

let audioReady = false;
const soundCache: SoundCache = new Map();

export async function initAudio(): Promise<void> {
  if (audioReady) return;
  await Audio.setAudioModeAsync({
    playsInSilentModeIOS: true,
    allowsRecordingIOS: false,
    staysActiveInBackground: false,
    shouldDuckAndroid: true,
  });
  audioReady = true;
}

export async function preloadSfx(): Promise<void> {
  await initAudio();

  const entries = Object.entries(SFX) as [SfxName, typeof SFX[SfxName]][];
  await Promise.all(entries.map(async ([name, source]) => {
    if (!source || soundCache.has(name)) return;
    const { sound } = await Audio.Sound.createAsync(source, {
      shouldPlay: false,
    });
    soundCache.set(name, sound);
  }));
}

export async function playSfx(name: SfxName): Promise<void> {
  const source = SFX[name];
  if (!source) return;

  if (!soundCache.has(name)) {
    await preloadSfx();
  }

  const sound = soundCache.get(name);
  if (!sound) return;

  try {
    await sound.replayAsync();
  } catch (error) {
    // Best-effort only. Avoid crashing gameplay if audio fails.
  }
}

export async function unloadSfx(): Promise<void> {
  const sounds = Array.from(soundCache.values());
  soundCache.clear();
  await Promise.all(sounds.map(async (sound) => {
    try {
      await sound.unloadAsync();
    } catch (error) {
      // Ignore unload errors.
    }
  }));
  audioReady = false;
}
