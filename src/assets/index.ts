/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║           VEYRA  —  ASSET REGISTRY                          ║
 * ║   Drop your files in, update the require() paths below.     ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * VIDEOS  →  src/assets/videos/campaign_01.mp4  (& _02, _03)
 * BAGS    →  src/assets/bags/bag_01.png  …  bag_18.png
 * BG      →  src/assets/images/game_bg.png
 * LOGO    →  src/assets/images/veyra_logo.png
 */

// ── Campaign videos (idle loop) ──────────────────────────────────────────────
type AssetSource = number | { uri: string };

export const CAMPAIGN_VIDEOS: AssetSource[] = [
  require('./videos/campaign_01.mp4'),
  require('./videos/campaign_02.mp4'),
  require('./videos/campaign_03.mp4'),
];

// ── Handbag PNGs ─────────────────────────────────────────────────────────────
// Transparent-background PNGs, approx 400 x 500 px each.
export const BAG_IMAGES: AssetSource[] = [
  require('./bags/bag_01.png'),
  require('./bags/bag_02.png'),
  require('./bags/bag_03.png'),
  require('./bags/bag_04.png'),
  require('./bags/bag_06.png'),
  require('./bags/bag_07.png'),
  require('./bags/bag_08.png'),
  require('./bags/bag_09.png'),
  require('./bags/bag_10.png'),
  require('./bags/bag_11.png'),
  require('./bags/bag_12.png'),
  require('./bags/bag_13.png'),
  require('./bags/bag_14.png'),
  require('./bags/bag_15.png'),
  require('./bags/bag_16.png'),
  require('./bags/bag_17.png'),
  require('./bags/bag_18.png'),
];

// ── Static images ─────────────────────────────────────────────────────────────
export const GAME_BG: AssetSource = require('./images/game_bg.png');
export const VEYRA_LOGO: AssetSource = require('./images/veyra_logo.png');

// ── Sound effects (add files under src/assets/sounds/) ───────────────────────
// Tip: replace null with require('./sounds/<file>.mp3') once you add files.
export const SFX: Record<string, AssetSource | null> = {
  bg_music: require('./sounds/bg-music.mp3'),
  claw_down: require('./sounds/clawDown.mp3'),
  claw_open: require('./sounds/ClawOpen.mp3'),
  win: require('./sounds/win.mp3'),

  claw_drop: null,
  claw_flutter: null,
  claw_rise: null,
  grab_success: null,
  capsule_pop: null,
  paper_unfurl: null,
  win_confetti: null,
};
