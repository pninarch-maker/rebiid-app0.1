import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { createElevation } from '@/constants/tokens';
import { rtlContent } from '@/constants/layout';
import { useAppTheme } from '@/hooks/useAppTheme';
import { RtlCardHeader } from '@/src/components/RtlCardHeader';

interface BentoCardProps {
  title: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Compact empty state: no minimum height and tighter header spacing. */
  compact?: boolean;
}

export function BentoCard({ title, icon, children, style, compact = false }: BentoCardProps) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.cardBorder,
          borderRadius: theme.radius.card,
          padding: theme.layout.cardPadding,
          minHeight: compact ? undefined : theme.layout.bentoMinHeight,
          ...createElevation(theme.colors.shadow),
        },
        style,
      ]}>
      <RtlCardHeader title={title} icon={icon} style={compact ? styles.compactHeader : undefined} />
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    alignSelf: 'stretch',
    width: '100%',
    alignItems: 'stretch',
  },
  compactHeader: {
    marginBottom: 4,
  },
  body: {
    ...rtlContent,
  },
});
