import { StyleSheet, Text } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { RtlBlock, RtlText } from '@/src/components/rtl';

interface HebrewDateHeroProps {
  greeting: string;
  /** Decorative glyph after the greeting (hidden from screen readers). */
  greetingGlyph?: string;
  subtitle: string;
  hebrewDate: string;
  gregorianDate: string;
}

export function HebrewDateHero({
  greeting,
  greetingGlyph,
  subtitle,
  hebrewDate,
  gregorianDate,
}: HebrewDateHeroProps) {
  const theme = useAppTheme();
  const { horizontalPadding } = useScreenLayout();

  return (
    <RtlBlock
      style={[
        styles.hero,
        {
          backgroundColor: theme.heroBackground,
          paddingHorizontal: horizontalPadding,
        },
      ]}>
      <RtlText variant="heading" style={[styles.greeting, { color: theme.colors.textSecondary }]}>
        {greeting}
        {greetingGlyph ? (
          <Text accessibilityElementsHidden importantForAccessibility="no">
            {` ${greetingGlyph}`}
          </Text>
        ) : null}
      </RtlText>
      <RtlText variant="heading" style={[styles.subtitle, { color: theme.colors.text }]}>
        {subtitle}
      </RtlText>
      <RtlText
        variant="heading"
        accessibilityRole="header"
        style={[styles.hebrewDate, { color: theme.colors.text }]}>
        {hebrewDate}
      </RtlText>
      {/* Hebrew phrase ("1 בינואר 2027"): RTL base direction, otherwise the bidi algorithm
          scrambles it to "בינואר 2027 1". LTR is only for pure times/emails/URLs/versions. */}
      <RtlText style={[styles.gregorianDate, { color: theme.colors.textSecondary }]}>
        {gregorianDate}
      </RtlText>
    </RtlBlock>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingTop: 8,
    paddingBottom: 24,
  },
  greeting: {
    fontSize: 22,
    lineHeight: 32,
    fontWeight: '600',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 18,
    lineHeight: 27,
    fontWeight: '600',
    marginBottom: 12,
  },
  hebrewDate: {
    fontSize: 44,
    fontWeight: '700',
    lineHeight: 52,
    marginBottom: 4,
  },
  gregorianDate: {
    fontSize: 18,
    lineHeight: 27,
    fontWeight: '500',
  },
});
