import { Audio } from 'expo-av';
import { SFX } from '../assets';

export type SfxName = keyof typeof SFX;

type SoundCache = Map<SfxName, Audio.Sound>;
type LoadPromiseCache = Map<SfxName, Promise<Audio.Sound | null>>;
type LoopState = {
  active: boolean;
  replaying: boolean;
};

let audioReady = false;
const soundCache: SoundCache = new Map();
const loadPromises: LoadPromiseCache = new Map();
const loopState: Map<SfxName, LoopState> = new Map();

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

  const entries = Object.keys(SFX) as SfxName[];
  await Promise.all(entries.map(async (name) => {
    await loadSound(name);
  }));
}

async function loadSound(name: SfxName): Promise<Audio.Sound | null> {
  const source = SFX[name];
  if (!source) return null;

  const existing = soundCache.get(name);
  if (existing) return existing;

  const pending = loadPromises.get(name);
  if (pending) return pending;

  const promise = (async () => {
    await initAudio();
    const current = soundCache.get(name);
    if (current) return current;

    const { sound } = await Audio.Sound.createAsync(source, { shouldPlay: false });
    soundCache.set(name, sound);
    return sound;
  })().finally(() => {
    loadPromises.delete(name);
  });

  loadPromises.set(name, promise);
  return promise;
}

export async function playSfx(name: SfxName): Promise<void> {
  const sound = await loadSound(name);
  if (!sound) return;

  try {
    await sound.setIsLoopingAsync(false);
    await sound.replayAsync();
  } catch (error) {
    // Best-effort only. Avoid crashing gameplay if audio fails.
  }
}

export async function playLoopSfx(name: SfxName): Promise<void> {
  const sound = await loadSound(name);
  if (!sound) return;

  try {
    const state = loopState.get(name) ?? { active: false, replaying: false };
    if (state.active) return;

    state.active = true;
    state.replaying = false;
    loopState.set(name, state);

    await sound.setIsLoopingAsync(false);
    sound.setOnPlaybackStatusUpdate(async status => {
      if (!status.isLoaded || !state.active) return;
      if (!status.didJustFinish || state.replaying) return;
      state.replaying = true;
      try {
        await sound.setPositionAsync(0);
        await sound.playAsync();
      } catch (error) {
        // Ignore replay errors.
      } finally {
        state.replaying = false;
      }
    });

    await sound.setPositionAsync(0);
    await sound.playAsync();
  } catch (error) {
    // Best-effort only. Avoid crashing gameplay if audio fails.
  }
}

export async function stopSfx(name: SfxName): Promise<void> {
  const sound = soundCache.get(name);
  if (!sound) return;

  const state = loopState.get(name);
  if (state) {
    state.active = false;
    state.replaying = false;
    loopState.delete(name);
  }

  try {
    sound.setOnPlaybackStatusUpdate(null);
    await sound.stopAsync();
    await sound.setPositionAsync(0);
    await sound.setIsLoopingAsync(false);
  } catch (error) {
    // Ignore stop errors.
  }
}

export async function unloadSfx(): Promise<void> {
  const sounds = Array.from(soundCache.values());
  soundCache.clear();
  loadPromises.clear();
  loopState.clear();
  await Promise.all(sounds.map(async (sound) => {
    try {
      await sound.unloadAsync();
    } catch (error) {
      // Ignore unload errors.
    }
  }));
  audioReady = false;
}
