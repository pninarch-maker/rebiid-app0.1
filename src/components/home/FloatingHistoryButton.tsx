<<<<<<< HEAD
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet } from 'react-native';
=======
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';
>>>>>>> fix/ui-a11y

import { createElevation } from '@/constants/tokens';
import { useAppTheme } from '@/hooks/useAppTheme';

interface FloatingHistoryButtonProps {
  accessibilityLabel: string;
  /** Visible text shown next to the icon. */
  label: string;
  bottom: number;
  /** Physical left inset — keeps the FAB bottom-start for thumb reach across platforms. */
  left: number;
  onPress: () => void;
}

export function FloatingHistoryButton({
  accessibilityLabel,
  label,
  bottom,
  left,
  onPress,
}: FloatingHistoryButtonProps) {
  const theme = useAppTheme();

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          left,
          bottom,
          minHeight: theme.layout.floatingButtonSize,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.floatingButton,
          ...(pressed ? { transform: [{ scale: theme.motion.pressScale }] } : {}),
          opacity: pressed ? 0.92 : 1,
          ...createElevation(theme.colors.accent, 'fab'),
        },
      ]}>
      <MaterialCommunityIcons
        name="book-open-variant"
        size={24}
        color={theme.colors.floatingButtonIcon}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <Text
        maxFontSizeMultiplier={1.3}
        numberOfLines={1}
        style={[styles.label, { color: theme.colors.floatingButtonIcon }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    zIndex: 100,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    writingDirection: 'rtl',
  },
});
