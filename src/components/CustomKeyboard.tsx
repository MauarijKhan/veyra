import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../utils/theme';

export type KeyboardMode = 'letters' | 'numbers';

export type KeyPress =
  | { type: 'char'; value: string }
  | { type: 'space' }
  | { type: 'backspace' }
  | { type: 'hide' }
  | { type: 'mode'; mode: KeyboardMode }
  | { type: 'next' }
  | { type: 'done' };

type KeyDef = {
  label: string;
  iconName?: string;
  press?: KeyPress;
  onPress?: () => void;
  flex?: number;
  kind?: 'action' | 'accent';
};

interface Props {
  mode: KeyboardMode;
  onKeyPress: (key: KeyPress) => void;
}

const buildLetterRow = (letters: string[], caps: boolean): KeyDef[] =>
  letters.map(letter => {
    const label = caps ? letter.toUpperCase() : letter.toLowerCase();
    return {
      label,
      press: { type: 'char', value: label },
    };
  });

const buildNumberRow = (digits: string[]): KeyDef[] =>
  digits.map(digit => ({
    label: digit,
    press: { type: 'char', value: digit },
  }));

const LETTER_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const NUMBER_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export default function CustomKeyboard({ mode, onKeyPress }: Props) {
  const [caps, setCaps] = useState(true);

  const letterRowTop = buildLetterRow(LETTER_ROWS[0], caps);
  const letterRowMid = buildLetterRow(LETTER_ROWS[1], caps);
  const letterRowLow = [
    {
      label: caps ? 'CAPS' : 'caps',
      iconName: 'keyboard-capslock',
      onPress: () => setCaps(prev => !prev),
      flex: 1.2,
      kind: caps ? 'accent' : 'action',
    },
    ...buildLetterRow(LETTER_ROWS[2], caps),
    {
      label: 'DEL',
      iconName: 'backspace',
      press: { type: 'backspace' },
      flex: 1.2,
      kind: 'action',
    },
  ];

  const rows: KeyDef[][] = mode === 'numbers'
    ? [
      ...NUMBER_ROWS.map(buildNumberRow),
      [
        {
          label: 'DEL',
          iconName: 'backspace',
          press: { type: 'backspace' },
          flex: 1.2,
          kind: 'action',
        },
        { label: '0', press: { type: 'char', value: '0' } },
        { label: 'NEXT', press: { type: 'next' }, flex: 1.2, kind: 'accent' },
      ],
    ]
    : [
      letterRowTop,
      letterRowMid,
      letterRowLow,
      [
        { label: 'DOWN', press: { type: 'hide' }, flex: 1.2, kind: 'action' },
        { label: 'SPACE', press: { type: 'space' }, flex: 3.6 },
        { label: 'NEXT', press: { type: 'next' }, flex: 1.4, kind: 'action' },
      ],
    ];

  const handlePress = (key: KeyDef) => {
    if (key.onPress) {
      key.onPress();
      return;
    }
    if (key.press) {
      onKeyPress(key.press);
    }
  };

  const iconSize = Math.round(KEY_FONT * 1.5);
  const iconColor = (kind?: KeyDef['kind']) => {
    if (kind === 'action') return COLORS.cream;
    if (kind === 'accent') return COLORS.inkDark;
    return COLORS.inkDark;
  };

  return (
    <View style={styles.container}>
      {rows.map((row, rowIndex) => (
        <View key={`row-${rowIndex}`} style={styles.row}>
          {row.map((key, keyIndex) => (
            <Pressable
              key={`${rowIndex}-${keyIndex}-${key.label}`}
              style={({ pressed }) => [
                styles.key,
                key.flex != null ? { flex: key.flex } : null,
                key.kind === 'action' ? styles.keyAction : null,
                key.kind === 'accent' ? styles.keyAccent : null,
                pressed ? styles.keyPressed : null,
                pressed && key.kind === 'action' ? styles.keyActionPressed : null,
                pressed && key.kind === 'accent' ? styles.keyAccentPressed : null,
              ]}
              onPress={() => handlePress(key)}
              accessibilityRole="button"
              accessibilityLabel={key.label}
            >
              {({ pressed }) => (
                key.iconName ? (
                  <MaterialIcons
                    name={key.iconName as keyof typeof MaterialIcons.glyphMap}
                    size={iconSize}
                    color={iconColor(key.kind)}
                  />
                ) : (
                  <Text
                    style={[
                      styles.keyText,
                      key.kind === 'action' ? styles.keyActionText : null,
                      key.kind === 'accent' ? styles.keyAccentText : null,
                      pressed ? styles.keyTextPressed : null,
                    ]}
                  >
                    {key.label}
                  </Text>
                )
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const SCALE = 1.38;
const PAD_H = Math.round(14 * SCALE);
const PAD_TOP = Math.round(12 * SCALE);
const PAD_BOTTOM = Math.round(18 * SCALE);
const KEY_HEIGHT = Math.round(42 * SCALE);
const KEY_RADIUS = Math.round(8 * SCALE);
const KEY_MARGIN_H = Math.round(3 * SCALE);
const KEY_MARGIN_BOTTOM = Math.round(8 * SCALE);
const KEY_FONT = Math.round(12 * SCALE);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: PAD_H,
    paddingTop: PAD_TOP,
    paddingBottom: PAD_BOTTOM,
    backgroundColor: COLORS.bgDeep,
    borderTopWidth: 1,
    borderTopColor: COLORS.beige,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  key: {
    flex: 1,
    height: KEY_HEIGHT,
    marginHorizontal: KEY_MARGIN_H,
    marginBottom: KEY_MARGIN_BOTTOM,
    borderRadius: KEY_RADIUS,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.beige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontFamily: FONTS.heading,
    fontSize: KEY_FONT,
    color: COLORS.inkDark,
    letterSpacing: 1.2,
  },
  keyAction: {
    backgroundColor: COLORS.inkDark,
    borderColor: COLORS.inkDark,
  },
  keyActionPressed: {
    backgroundColor: COLORS.inkLight,
    borderColor: COLORS.inkLight,
  },
  keyActionText: {
    color: COLORS.cream,
    letterSpacing: 1.6,
  },
  keyAccent: {
    backgroundColor: COLORS.gold,
    borderColor: COLORS.goldDark,
  },
  keyAccentPressed: {
    backgroundColor: COLORS.goldDark,
    borderColor: COLORS.goldDark,
  },
  keyAccentText: {
    color: COLORS.inkDark,
    letterSpacing: 1.6,
  },
  keyPressed: {
    backgroundColor: COLORS.white,
  },
  keyTextPressed: {
    color: COLORS.inkLight,
  },
});
