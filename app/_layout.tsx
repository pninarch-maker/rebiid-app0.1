import { DefaultTheme, DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef } from 'react';
import { AppState, View } from 'react-native';

import { initializeNotifications, syncNotificationsIfEnabled } from '@/lib/notifications';
import { AppThemeProvider, useAppTheme } from '@/src/components/theme/AppThemeProvider';

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootNavigation() {
  const theme = useAppTheme();

  const navigationTheme = useMemo(
    () => ({
      ...(theme.mode === 'dark' ? DarkTheme : DefaultTheme),
      colors: {
        ...(theme.mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
        background: theme.colors.background,
        card: theme.colors.card,
        text: theme.colors.text,
        border: theme.colors.cardBorder,
        primary: theme.colors.primary,
      },
    }),
    [theme],
  );

  return (
    <>
      <ThemeProvider value={navigationTheme}>
        <View style={{ flex: 1, width: '100%', alignSelf: 'stretch' }}>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="about" options={{ headerShown: false }} />
          </Stack>
        </View>
      </ThemeProvider>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
    </>
  );
}

const FOREGROUND_RESYNC_MIN_INTERVAL_MS = 6 * 60 * 60 * 1000;

export default function RootLayout() {
  const lastSyncAt = useRef(Date.now());

  useEffect(() => {
    initializeNotifications();
  }, []);

  // Keep the rolling notification window fresh: re-sync when the app returns to the
  // foreground (throttled), so reminders never run out if the app is not relaunched.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        return;
      }
      const now = Date.now();
      if (now - lastSyncAt.current < FOREGROUND_RESYNC_MIN_INTERVAL_MS) {
        return;
      }
      lastSyncAt.current = now;
      void syncNotificationsIfEnabled();
    });
    return () => subscription.remove();
  }, []);

  return (
    <AppThemeProvider>
      <RootNavigation />
    </AppThemeProvider>
  );
}
