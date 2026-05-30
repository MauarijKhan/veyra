import 'react-native-gesture-handler';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import AppNavigator from './src/AppNavigator';

export default function App() {
  const [fontsLoaded] = useFonts({
    Georgia: require('./src/assets/fonts/georgia.ttf'),
    'Georgia-Bold': require('./src/assets/fonts/georgiab.ttf'),
    'Georgia-Italic': require('./src/assets/fonts/georgiai.ttf'),
    'Georgia-BoldItalic': require('./src/assets/fonts/georgiaz.ttf'),
  });

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar hidden />
        <AppNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
