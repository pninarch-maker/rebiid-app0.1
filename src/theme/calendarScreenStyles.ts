import { StyleSheet } from 'react-native';

import { createElevation } from '@/constants/tokens';
import {
  buttonText,
  physicalLtrRow,
  Layout,
  rtlCardText,
  rtlContentBlock,
  rtlHeadingText,
  Typography,
} from '@/constants/layout';
import type { AppTheme } from '@/src/components/theme/AppThemeProvider';
import type { ThemedSurfaces } from '@/src/theme/themedSurfaces';

const MARKER_ROSH_CHODESH_LIGHT = '#7C3AED';
const MARKER_ROSH_CHODESH_DARK = '#C4B5FD';

export function createCalendarStyles(theme: AppTheme, surfaces: ThemedSurfaces) {
  const { colors } = theme;
  const markerRoshChodesh =
    theme.mode === 'dark' ? MARKER_ROSH_CHODESH_DARK : MARKER_ROSH_CHODESH_LIGHT;

  return StyleSheet.create({
    header: {
      marginBottom: 20,
      ...rtlContentBlock,
    },
    screenTitle: {
      fontSize: Typography.body,
      fontWeight: '500',
      color: colors.textSecondary,
      marginBottom: 8,
      ...rtlHeadingText,
    },
    monthTitle: {
      fontSize: Typography.screenTitle,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 4,
      ...rtlHeadingText,
    },
    gregorianRange: {
      fontSize: Typography.caption,
      color: colors.textMuted,
      ...rtlHeadingText,
    },
    navRow: {
      // physicalLtrRow: first child = physical left. Render [next, prev] in calendar.tsx.
      ...physicalLtrRow,
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 16,
    },
    navButton: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: Layout.navButtonRadius,
      borderWidth: Layout.cardBorderWidth,
      borderColor: colors.cardBorder,
      paddingVertical: 12,
      paddingHorizontal: 12,
      alignItems: 'stretch',
      justifyContent: 'center',
      minHeight: Layout.minTouchTarget,
    },
    navButtonContent: {
      alignItems: 'center',
      gap: 4,
    },
    navButtonText: {
      fontSize: Typography.bodySmall,
      fontWeight: '600',
      color: colors.text,
      ...rtlCardText,
    },
    calendarCard: {
      backgroundColor: colors.card,
      borderRadius: Layout.cardRadius,
      borderWidth: Layout.cardBorderWidth,
      borderColor: colors.cardBorder,
      padding: Layout.cardPaddingCompact,
      marginBottom: Layout.cardMarginBottom,
      overflow: 'hidden',
      alignSelf: 'stretch',
      ...createElevation(colors.shadow),
    },
    weekdayRow: {
      // Visual left-to-right: ש׳ … א׳ via mapEngineWeekToVisualOrder + physicalLtrRow.
      ...physicalLtrRow,
      marginBottom: 8,
    },
    weekdayCell: {
      flex: 1,
      flexBasis: 0,
      minWidth: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekdayLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    weekRow: {
      ...physicalLtrRow,
      marginBottom: 4,
    },
    dayCell: {
      flex: 1,
      flexBasis: 0,
      minWidth: 0,
      // minHeight (not a fixed aspect) so larger system fonts do not clip the numerals.
      aspectRatio: 1,
      minHeight: 56,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 8,
      paddingTop: 2,
    },
    dayCellToday: {
      backgroundColor: surfaces.calendarTodayBg,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    dayCellShabbat: {
      backgroundColor: surfaces.calendarShabbatBg,
    },
    dayCellSelected: {
      borderWidth: 2,
      borderColor: colors.primary,
    },
    hebrewDayNumber: {
      fontSize: 16,
      lineHeight: 22,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    gregorianDayNumber: {
      fontSize: 12,
      lineHeight: 16,
      color: colors.textMuted,
      marginTop: 1,
      textAlign: 'center',
    },
    shabbatText: {
      color: surfaces.calendarShabbatText,
    },
    todayText: {
      color: colors.primary,
    },
    markerRow: {
      ...physicalLtrRow,
      justifyContent: 'flex-end',
      gap: 3,
      marginTop: 4,
      minHeight: 6,
    },
    markerDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    // Distinct shapes as well as colours: diamond = Rosh Chodesh, circle = holiday, square = reminder.
    roshChodeshDot: {
      backgroundColor: markerRoshChodesh,
      borderRadius: 1,
      transform: [{ rotate: '45deg' }],
    },
    holidayDot: {
      backgroundColor: colors.primary,
    },
    reminderDot: {
      backgroundColor: colors.accentText,
      borderRadius: 1,
    },
    legendRow: {
      ...physicalLtrRow,
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 16,
      paddingHorizontal: 4,
    },
    legendItem: {
      ...physicalLtrRow,
      width: undefined,
      alignSelf: 'auto',
      flexShrink: 1,
      alignItems: 'center',
      gap: 6,
    },
    legendText: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSecondary,
      ...rtlCardText,
    },
    detailCard: {
      ...surfaces.baseCard,
      ...rtlContentBlock,
      gap: 8,
    },
    detailHebrewDate: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.text,
      ...rtlHeadingText,
    },
    detailGregorianDate: {
      fontSize: 15,
      color: colors.textMuted,
      ...rtlHeadingText,
      marginBottom: 8,
    },
    // Secondary action: outlined, compact, start-aligned — not the strongest element on screen.
    zmanimButton: {
      alignSelf: 'flex-end',
      minHeight: Layout.minTouchTarget,
      paddingHorizontal: 16,
      borderRadius: Layout.buttonRadius,
      borderWidth: 1,
      borderColor: colors.controlBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    zmanimButtonText: {
      fontSize: Typography.bodySmall,
      fontWeight: '600',
      color: colors.primary,
      ...buttonText,
    },
    detailSection: {
      ...rtlContentBlock,
      marginTop: 8,
      gap: 6,
    },
    detailSectionTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
      ...rtlHeadingText,
    },
    detailItem: {
      fontSize: 15,
      color: colors.text,
      ...rtlHeadingText,
    },
    detailSubItem: {
      fontSize: 14,
      color: colors.textSecondary,
      ...rtlHeadingText,
    },
    reminderBlock: {
      gap: 2,
      paddingVertical: 8,
      ...rtlContentBlock,
    },
    detailEmpty: {
      fontSize: 14,
      color: colors.textSecondary,
      ...rtlHeadingText,
    },
    screenSafeArea: surfaces.screenSafeArea,
  });
}
