# VEYRA Digital Drop Experience
### Expo SDK 51 — React Native

---

## Quick Start

```bash
npm install
npx expo start
```
Press `a` for Android, `i` for iOS, or scan the QR with Expo Go.

---

## Drop In Your Assets

All assets live in `src/assets/`. There are placeholder `require()` calls
already wired up in `src/assets/index.ts` — just drop your files in with
the correct names and everything connects automatically.

### 1. Campaign Videos (for idle screen loop)

```
src/assets/videos/campaign_01.mp4
src/assets/videos/campaign_02.mp4
src/assets/videos/campaign_03.mp4
```
- Format: MP4, H.264
- Orientation: portrait (vertical)
- To add more: append to the `CAMPAIGN_VIDEOS` array in `src/assets/index.ts`

### 2. Bag PNGs (18 bags for the claw machine)

```
src/assets/bags/bag_01.png  →  bag_18.png
```
- Transparent background PNG
- Recommended size: 400 × 500 px
- The claw machine scatters them automatically at the bottom

### 3. Game Background

```
src/assets/images/game_bg.png
```
- Recommended: 1080 × 1920 px, portrait
- Soft beige/cream editorial tone works best

### 4. VEYRA Logo

```
src/assets/images/veyra_logo.png
```
- Transparent PNG
- Used in: header bars, QR card, splash
- Tinted to `inkDark` on light screens automatically

---

## Key Customisation

### Brand Colors → `src/utils/theme.ts`

```ts
export const COLORS = {
  bg:      '#F5F0E8',  // main background
  gold:    '#C9A96E',  // accent gold — update to your exact brand gold
  inkDark: '#1A1714',  // primary text
  // ...
};
```

### Reward Texts & Codes → `src/utils/theme.ts`

```ts
export const REWARDS = [
  { text: 'You Got\n10% OFF\nThis Bag', code: 'VEYRA10', isWin: true },
  // add / remove freely
];
```

Win probability is 70% by default:
```ts
const isWin = Math.random() < 0.7;
```

### QR Destination → `src/screens/QRScreen.tsx`

```ts
const QR_BASE = 'https://veyra.com/drop-reward';
```

### Auto-Reset Timer → `src/screens/QRScreen.tsx`

```ts
const AUTO_RESET = 30; // seconds
```

### Custom Fonts

1. Add your font `.ttf` / `.otf` files to `src/assets/fonts/`
2. Load them in `App.tsx` via `expo-font`:

```tsx
const [loaded] = useFonts({
  'YourFont-Regular': require('./src/assets/fonts/YourFont-Regular.ttf'),
});
```

3. Update `FONTS` in `src/utils/theme.ts`:

```ts
export const FONTS = {
  heading: 'YourFont-Regular',
  body:    'YourFont-Light',
};
```

---

## Screen Flow

```
Idle (video loop)
  └─ tap anywhere
      └─ Tap To Begin
          └─ tap
              └─ Enter Details (name + phone)
                  └─ BEGIN
                      └─ Claw Machine (swipe to aim, release to drop)
                          └─ grab complete
                              └─ Reward Reveal (bag opens, paper unfurls)
                                  └─ Claim / View Details
                                      └─ QR Card (30s auto-reset)
                                          └─ Done / timeout
                                              └─ Idle (loop restarts)
```

---

## Project Structure

```
veyra-expo/
├── App.tsx                         ← root entry
├── app.json                        ← Expo config
├── babel.config.js                 ← Reanimated plugin
├── package.json                    ← all deps
├── src/
│   ├── AppNavigator.tsx            ← screen state machine
│   ├── screens/
│   │   ├── IdleScreen.tsx          ← 3-video loop
│   │   ├── TapToBeginScreen.tsx    ← logo + CTA
│   │   ├── EnterDetailsScreen.tsx  ← name + phone
│   │   ├── GameScreen.tsx          ← claw orchestrator
│   │   ├── RewardScreen.tsx        ← bag open + paper
│   │   └── QRScreen.tsx            ← QR card + timer
│   ├── components/
│   │   └── ClawMachine.tsx         ← animated SVG claw + gesture
│   ├── utils/
│   │   └── theme.ts                ← colors, rewards, timing
│   └── assets/
│       ├── index.ts                ← asset registry
│       ├── videos/                 ← campaign_01-03.mp4
│       ├── bags/                   ← bag_01-18.png
│       ├── images/                 ← game_bg.png, veyra_logo.png
│       └── sounds/                 ← (optional) MP3 files
```

---

## Dependencies (all in package.json)

| Package | Purpose |
|---|---|
| `expo-av` | Video playback (idle loop) |
| `expo-linear-gradient` | Gradient overlays |
| `expo-haptics` | Tactile feedback on grab + reward |
| `react-native-svg` | SVG claw drawing |
| `react-native-qrcode-svg` | QR code generation |
| `react-native-gesture-handler` | Swipe/pan for claw aim |
| `react-native-reanimated` | Smooth animations |

---

*VEYRA Digital Drop Experience*
