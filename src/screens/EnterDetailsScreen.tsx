/**
 * VEYRA — Enter Details
 * Name + phone, gold-border focus states, disabled BEGIN until valid.
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Animated, Dimensions, KeyboardAvoidingView, Platform, Image, Keyboard, Easing,
} from 'react-native';
import { VEYRA_LOGO } from '../assets';
import { COLORS, FONTS, TIMING } from '../utils/theme';
import type { UserData } from '../AppNavigator';
import CustomKeyboard, { KeyPress, KeyboardMode } from '../components/CustomKeyboard';

const { width: W } = Dimensions.get('window');

interface Props { onBegin: (d: UserData) => void }
type ActiveField = 'name' | 'phone';

const MAX_NAME_LEN = 32;
const MAX_PHONE_LEN = 15;

export default function EnterDetailsScreen({ onBegin }: Props) {
  const [name,       setName]       = useState('');
  const [phone,      setPhone]      = useState('');
  const [phoneErr,   setPhoneErr]   = useState('');
  const [activeField, setActiveField] = useState<ActiveField>('name');
  const [keyboardMode, setKeyboardMode] = useState<KeyboardMode>('letters');
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const fade  = useRef(new Animated.Value(0)).current;
  const slideY= useRef(new Animated.Value(32)).current;
  const btnSc = useRef(new Animated.Value(1)).current;
  const keyboardAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade,   { toValue: 1, duration: TIMING.slow, useNativeDriver: true }),
      Animated.timing(slideY, { toValue: 0, duration: TIMING.slow, useNativeDriver: true }),
    ]).start();
  }, []);

  const validatePhone = (p: string) =>
    p.replace(/\D/g, '').length < 7 ? 'Please enter a valid phone number.' : '';

  const openKeyboard = () => {
    if (!keyboardVisible) {
      setKeyboardVisible(true);
      keyboardAnim.setValue(0);
    }
    Animated.timing(keyboardAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const closeKeyboard = () => {
    if (!keyboardVisible) return;
    Animated.timing(keyboardAnim, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setKeyboardVisible(false);
    });
  };

  const activateField = (field: ActiveField) => {
    setActiveField(field);
    setKeyboardMode(field === 'name' ? 'letters' : 'numbers');
    openKeyboard();
    Keyboard.dismiss();
  };

  const hideKeyboard = () => {
    closeKeyboard();
    Keyboard.dismiss();
  };

  const sanitizeName = (text: string) => {
    const cleaned = text.replace(/[^a-zA-Z\s'-]/g, '');
    return cleaned.slice(0, MAX_NAME_LEN);
  };

  const sanitizePhone = (text: string) =>
    text.replace(/\D/g, '').slice(0, MAX_PHONE_LEN);

  const handleNameChange = (text: string) => {
    setName(sanitizeName(text));
  };

  const handlePhoneChange = (text: string) => {
    setPhone(sanitizePhone(text));
    if (phoneErr) setPhoneErr('');
  };

  const appendNameChar = (char: string) => {
    setName(prev => {
      if (prev.length >= MAX_NAME_LEN) return prev;
      return prev + char;
    });
  };

  const appendPhoneChar = (digit: string) => {
    setPhone(prev => {
      if (prev.length >= MAX_PHONE_LEN) return prev;
      return prev + digit;
    });
    if (phoneErr) setPhoneErr('');
  };

  const handleBackspace = () => {
    if (activeField === 'name') {
      setName(prev => prev.slice(0, -1));
      return;
    }
    setPhone(prev => prev.slice(0, -1));
  };

  const handleKeyPress = (key: KeyPress) => {
    switch (key.type) {
      case 'char':
        if (activeField === 'name') {
          if (!/^[A-Z]$/i.test(key.value)) return;
          appendNameChar(key.value);
          return;
        }
        if (!/^\d$/.test(key.value)) return;
        appendPhoneChar(key.value);
        return;
      case 'space':
        if (activeField !== 'name') return;
        setName(prev => {
          if (!prev || prev.endsWith(' ') || prev.length >= MAX_NAME_LEN) return prev;
          return prev + ' ';
        });
        return;
      case 'backspace':
        handleBackspace();
        return;
      case 'mode':
        setKeyboardMode(key.mode);
        return;
      case 'next':
        if (activeField === 'name') {
          activateField('phone');
          return;
        }
        setPhoneErr(validatePhone(phone));
        hideKeyboard();
        return;
      case 'done':
        handleBegin();
        return;
      case 'hide':
        setPhoneErr(validatePhone(phone));
        hideKeyboard();
        return;
    }
  };

  const handleBegin = () => {
    const err = validatePhone(phone);
    if (err) { setPhoneErr(err); return; }

    Animated.sequence([
      Animated.timing(btnSc, { toValue: 0.96, duration: 90, useNativeDriver: true }),
      Animated.timing(btnSc, { toValue: 1,    duration: 90, useNativeDriver: true }),
    ]).start(() => onBegin({ name: name.trim(), phone: phone.replace(/\D/g,'') }));
  };

  const ready = name.trim().length > 1 && phone.replace(/\D/g,'').length >= 7;
  const nameActive = activeField === 'name';
  const phoneActive = activeField === 'phone';
  const keyboardTranslateY = keyboardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [36, 0],
  });
  const keyboardOpacity = keyboardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

      {/* Top logo */}
      <View style={styles.topBar}>
        <Image source={VEYRA_LOGO} style={styles.logo} resizeMode="contain" />
      </View>

      <Animated.View style={[styles.form, { opacity: fade, transform: [{ translateY: slideY }] }]}>

        <Text style={styles.heading}>Your Details</Text>
        <Text style={styles.sub}>
          Enter your name and number to begin your drop experience.
        </Text>

        <View style={styles.rule} />

        {/* Name */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={[styles.input, nameActive && styles.inputFocused]}
            placeholder="Your name"
            placeholderTextColor={COLORS.inkFaint}
            value={name}
            onChangeText={handleNameChange}
            onFocus={() => activateField('name')}
            autoCapitalize="words"
            showSoftInputOnFocus={false}
            caretHidden
          />
        </View>

        {/* Phone */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Phone Number</Text>
          <TextInput
            style={[styles.input, phoneActive && styles.inputFocused, !!phoneErr && styles.inputErr]}
            placeholder="+92 300 0000000"
            placeholderTextColor={COLORS.inkFaint}
            value={phone}
            onChangeText={handlePhoneChange}
            onFocus={() => activateField('phone')}
            onBlur ={() => { setPhoneErr(validatePhone(phone)); }}
            showSoftInputOnFocus={false}
            caretHidden
          />
          {!!phoneErr && <Text style={styles.errText}>{phoneErr}</Text>}
        </View>

        <Text style={styles.privacy}>
          Your details are used only for this session and reward delivery.
        </Text>

        {/* BEGIN */}
        <Animated.View style={{ transform: [{ scale: btnSc }] }}>
          <TouchableOpacity
            style={[styles.btn, !ready && styles.btnDisabled]}
            onPress={handleBegin}
            disabled={!ready}
            activeOpacity={0.88}>
            <Text style={[styles.btnText, !ready && styles.btnTextDisabled]}>
              BEGIN
            </Text>
          </TouchableOpacity>
        </Animated.View>

      </Animated.View>

      {keyboardVisible && (
        <Animated.View style={{ opacity: keyboardOpacity, transform: [{ translateY: keyboardTranslateY }] }}>
          <CustomKeyboard
            mode={keyboardMode}
            onKeyPress={handleKeyPress}
          />
        </Animated.View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    alignItems: 'center', paddingTop: 37, paddingBottom: 16,
    borderBottomWidth: 1, borderBottomColor: COLORS.beige,
  },
  logo: { width: W * 0.38, height: 74, tintColor: COLORS.inkDark },
  form: { flex: 1, paddingHorizontal: 32, paddingTop: 44, paddingBottom: 18 },
  heading: {
    fontFamily: FONTS.heading, fontSize: 30,
    color: COLORS.inkDark, marginBottom: 10,
  },
  sub: {
    fontFamily: 'System', fontSize: 13,
    color: COLORS.inkLight, lineHeight: 20,
  },
  rule: { height: 1, backgroundColor: COLORS.beige, marginVertical: 28 },
  fieldGroup: { marginBottom: 22 },
  label: {
    fontFamily: 'System', fontSize: 10,
    color: COLORS.inkLight, letterSpacing: 3,
    textTransform: 'uppercase', marginBottom: 10,
  },
  input: {
    height: 52, borderWidth: 1, borderColor: COLORS.beige,
    borderRadius: 10, paddingHorizontal: 18,
    fontFamily: 'System', fontSize: 16,
    color: COLORS.inkDark, backgroundColor: COLORS.cream,
  },
  inputFocused: { borderColor: COLORS.gold, backgroundColor: COLORS.white },
  inputErr:     { borderColor: '#C07060' },
  errText: {
    fontFamily: 'System', fontSize: 11,
    color: '#C07060', marginTop: 6,
  },
  privacy: {
    fontFamily: 'System', fontSize: 10,
    color: COLORS.inkFaint, letterSpacing: 0.5,
    lineHeight: 16, marginBottom: 32, textAlign: 'center',
  },
  btn: {
    height: 56, backgroundColor: COLORS.inkDark,
    borderRadius: 10, alignItems: 'center', justifyContent: 'center',
  },
  btnDisabled: { backgroundColor: COLORS.beige },
  btnText: {
    fontFamily: FONTS.heading, fontSize: 13,
    color: COLORS.cream, letterSpacing: 6, textTransform: 'uppercase',
  },
  btnTextDisabled: { color: COLORS.inkFaint },
});
