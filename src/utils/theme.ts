// ─── VEYRA Design System ──────────────────────────────────────────────────────


export const COLORS = {
  bg:           '#F5F0E8',
  bgDeep:       '#EDE8DC',
  cream:        '#FAF7F0',
  beige:        '#E2D9C5',
  taupe:        '#C4B99A',
  sand:         '#D4C9A8',

  inkDark:      '#1A1714',
  inkMid:       '#3D3830',
  inkLight:     '#7A7268',
  inkFaint:     '#B8B0A0',

  gold:         '#C9A96E',
  goldLight:    '#E0C98A',
  goldDark:     '#9A7840',
  silver:       '#C8C0B0',
  silverDark:   '#8A8278',

  white:        '#FFFFFF',
  successGreen: '#6A9E72',
};

export const FONTS = {
  heading: 'Georgia',
  body: 'System',
};

export const TIMING = {
  fast:      180,
  normal:    380,
  slow:      700,
  verySlow:  1200,
  cinematic: 2000,
};

export const GAME_CONFIG = {
  numBags:            17,
  clawDropDuration:   2600,
  clawSearchDuration: 1800,
  clawRiseDuration:   2000,
  swingAmplitude:     10,
};

// ─── Rewards pool ─────────────────────────────────────────────────────────────
export const REWARDS = [
  { text: 'You Got\n10% OFF\nThis Bag',              code: 'VEYRA10',   isWin: true  },
  { text: 'You Got\n15% OFF\nThis Bag',              code: 'VEYRA15',   isWin: true  },
  { text: 'You Got\n20% OFF\nThis Bag',              code: 'VEYRA20',   isWin: true  },
  { text: 'You Got\n25% OFF\nYour Order',            code: 'VEYRA25',   isWin: true  },
  { text: 'The Bag\nWas Empty.\nAnother Turn?',      code: '----',     isWin: false },
  { text: 'Better Luck\nNext Time',code: '----',      isWin: false },
];

/** 70 % chance of a winning reward */
export function pickReward() {
  const wins   = REWARDS.filter(r => r.isWin);
  const losses = REWARDS.filter(r => !r.isWin);
  const pool   = Math.random() < 0.7 ? wins : losses;
  return pool[Math.floor(Math.random() * pool.length)];
}
