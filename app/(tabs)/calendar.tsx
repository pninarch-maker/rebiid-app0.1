import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { HDate } from '@hebcal/core';
import { useCallback, useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  UIManager,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { baseScrollContent } from '@/constants/layout';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useAppTheme } from '@/hooks/useAppTheme';
import { createCalendarStyles } from '@/src/theme/calendarScreenStyles';
import { useThemeStyles } from '@/src/theme/useTheme';
import { buildReminderDetails, type ReminderDetailsData } from '@/lib/reminderDetails';
import { CalendarCopy } from '@/lib/rebiidCopy';
import { useZmanimSettingsKey } from '@/hooks/useZmanimSettingsKey';
import {
  CALENDAR_VISUAL_COLUMN_ORDER,
  getVisualWeekdayHeadersLeftToRight,
  mapEngineWeekToVisualOrder,
} from '@/lib/calendarWeekLayout';
import { getCityFromZmanimSettingsKey, getZmanimDisplayRows, getZmanimDisplayTitle } from '@/lib/zmanimDisplay';
import { ReminderDetailsModal } from '@/src/components/ReminderDetailsModal';
import { ZmanimModal } from '@/src/components/ZmanimModal';
import { PhysicalRow, RtlCenteredText, RtlText } from '@/src/components/rtl';
import {
  formatDayOfWeek,
  formatGregorianDate,
  formatHebrewDate,
  formatHebrewMonthTitle,
} from '@/src/engine/calendar/formatters';
import { JewishEngine } from '@/src/engine/JewishEngine';
import type { AppReminder } from '@/src/engine/reminders/types';
import type { HebrewMonth, HebrewMonthDay } from '@/src/engine/types';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function shiftHebrewMonth(date: Date, deltaMonths: number): Date {
  const hdate = new HDate(date);

  if (deltaMonths > 0) {
    return hdate.add(deltaMonths, 'month').greg();
  }

  return hdate.subtract(Math.abs(deltaMonths), 'month').greg();
}

function hasRoshChodesh(holidays: string[]): boolean {
  return holidays.some((holiday) => holiday.includes('ראש חודש'));
}

function findToday(month: HebrewMonth): HebrewMonthDay | null {
  for (const week of month.weeks) {
    for (const day of week.days) {
      if (day.isToday && day.isCurrentMonth) {
        return day;
      }
    }
  }
  return null;
}

function monthTitleFor(date: Date): string {
  const hdate = new HDate(date);
  return formatHebrewMonthTitle(hdate.getMonth(), hdate.getFullYear());
}

/** One full spoken label per day: '22 בטבת תשפ״ז, 1 בינואר, שבת, ראש חודש, 2 תזכורות'. */
function describeDay(day: HebrewMonthDay): string {
  if (!day.date) {
    return '';
  }
  const hdate = new HDate(day.date);
  const parts = [
    formatHebrewDate(hdate),
    formatGregorianDate(hdate),
    formatDayOfWeek(hdate),
    ...day.holidays,
  ];
  if (day.isToday) {
    parts.push('היום');
  }
  if (day.reminders.length > 0) {
    parts.push(day.reminders.length === 1 ? 'תזכורת אחת' : `${day.reminders.length} תזכורות`);
  }
  return parts.join(', ');
}

export default function CalendarScreen() {
  const { horizontalPadding } = useScreenLayout();
  const theme = useAppTheme();
  const reduceMotion = useReduceMotion();
  const styles = useThemeStyles(createCalendarStyles);
  const zmanimSettingsKey = useZmanimSettingsKey();
  const [monthAnchorDate, setMonthAnchorDate] = useState(() => new Date());
  // Today is preselected on first open so its reminders and zmanim are visible immediately.
  const [selectedDay, setSelectedDay] = useState<HebrewMonthDay | null>(() =>
    findToday(JewishEngine.getHebrewMonth(new Date())),
  );
  const [detailsReminder, setDetailsReminder] = useState<ReminderDetailsData | null>(null);
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [zmanimVisible, setZmanimVisible] = useState(false);

  const month = useMemo(
    () => JewishEngine.getHebrewMonth(monthAnchorDate),
    [monthAnchorDate],
  );

  const selectedDayDetails = useMemo(() => {
    if (!selectedDay?.date) {
      return null;
    }

    return JewishEngine.getToday(selectedDay.date);
  }, [selectedDay, zmanimSettingsKey]);

  const selectedZmanimRows = useMemo(() => {
    if (!selectedDayDetails) {
      return [];
    }

    return getZmanimDisplayRows(selectedDayDetails.zmanim);
  }, [selectedDayDetails]);

  const zmanimTitle = useMemo(
    () => getZmanimDisplayTitle(getCityFromZmanimSettingsKey(zmanimSettingsKey)),
    [zmanimSettingsKey],
  );

  const openReminderDetails = useCallback((reminder: AppReminder, date: Date) => {
    setDetailsReminder(buildReminderDetails(reminder, date));
    setDetailsVisible(true);
  }, []);

  const closeReminderDetails = useCallback(() => {
    setDetailsVisible(false);
    setDetailsReminder(null);
  }, []);

  const nextMonthTitle = useMemo(
    () => monthTitleFor(shiftHebrewMonth(monthAnchorDate, 1)),
    [monthAnchorDate],
  );
  const prevMonthTitle = useMemo(
    () => monthTitleFor(shiftHebrewMonth(monthAnchorDate, -1)),
    [monthAnchorDate],
  );

  const changeMonth = useCallback(
    (deltaMonths: number) => {
      if (!reduceMotion) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      const nextAnchor = shiftHebrewMonth(monthAnchorDate, deltaMonths);
      setMonthAnchorDate(nextAnchor);
      // Keep today selected when navigating back to the month that contains it.
      setSelectedDay(findToday(JewishEngine.getHebrewMonth(nextAnchor)));
      setZmanimVisible(false);
    },
    [monthAnchorDate, reduceMotion],
  );

  const selectDay = useCallback((day: HebrewMonthDay) => {
    setSelectedDay(day);
    setZmanimVisible(false);
  }, []);

  return (
    <SafeAreaView style={styles.screenSafeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={[baseScrollContent, { paddingHorizontal: horizontalPadding }]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <RtlText accessibilityRole="header" style={styles.screenTitle}>
            {CalendarCopy.screenTitle}
          </RtlText>
          <RtlText
            variant="heading"
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={styles.monthTitle}>
            {month.monthTitleHebrew}
          </RtlText>
          <RtlText style={styles.gregorianRange}>{month.gregorianRangeText}</RtlText>
        </View>

        <View style={styles.navRow}>
          {/* physicalLtrRow: next on physical left (chevron pointing left), prev on physical right. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${CalendarCopy.nextMonth}, ${nextMonthTitle}`}
            style={styles.navButton}
            onPress={() => changeMonth(1)}>
            <PhysicalRow style={styles.navButtonContent}>
              <MaterialCommunityIcons
                name="chevron-left"
                size={22}
                color={theme.colors.text}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
              <RtlText inRow style={styles.navButtonText}>{CalendarCopy.nextMonth}</RtlText>
            </PhysicalRow>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${CalendarCopy.prevMonth}, ${prevMonthTitle}`}
            style={styles.navButton}
            onPress={() => changeMonth(-1)}>
            <PhysicalRow style={styles.navButtonContent}>
              <RtlText inRow style={styles.navButtonText}>{CalendarCopy.prevMonth}</RtlText>
              <MaterialCommunityIcons
                name="chevron-right"
                size={22}
                color={theme.colors.text}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
            </PhysicalRow>
          </Pressable>
        </View>

        <View style={styles.calendarCard}>
          <View style={styles.weekdayRow}>
            {getVisualWeekdayHeadersLeftToRight().map((label) => (
              <View key={label} style={styles.weekdayCell}>
                <RtlCenteredText style={styles.weekdayLabel}>{label}</RtlCenteredText>
              </View>
            ))}
          </View>

          {month.weeks.map((week, weekIndex) => (
            <View key={`week-${weekIndex}`} style={styles.weekRow}>
              {mapEngineWeekToVisualOrder(week.days).map((day, dayIndex) => {
                const engineColumnIndex = CALENDAR_VISUAL_COLUMN_ORDER[dayIndex];
                const isSelected =
                  selectedDay?.date?.getTime() === day.date?.getTime() && day.isCurrentMonth;

                if (!day.isCurrentMonth) {
                  return (
                    <View
                      key={`empty-${weekIndex}-${engineColumnIndex}`}
                      style={styles.dayCell}
                    />
                  );
                }

                return (
                  <Pressable
                    key={day.date?.toISOString() ?? `day-${weekIndex}-${engineColumnIndex}`}
                    accessibilityRole="button"
                    accessibilityLabel={describeDay(day)}
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.dayCell,
                      day.isToday && styles.dayCellToday,
                      day.isShabbat && styles.dayCellShabbat,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => selectDay(day)}>
                    <RtlCenteredText
                      maxFontSizeMultiplier={1.3}
                      style={[
                        styles.hebrewDayNumber,
                        day.isShabbat && styles.shabbatText,
                        day.isToday && styles.todayText,
                      ]}>
                      {day.hebrewDayNumber}
                    </RtlCenteredText>
                    <RtlCenteredText maxFontSizeMultiplier={1.3} style={styles.gregorianDayNumber}>
                      {day.gregorianDayNumber}
                    </RtlCenteredText>
                    {/* Marker dots are decorative: the cell label already lists them. */}
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                      style={styles.markerRow}>
                      {hasRoshChodesh(day.holidays) ? (
                        <View style={[styles.markerDot, styles.roshChodeshDot]} />
                      ) : null}
                      {day.holidays.length > 0 && !hasRoshChodesh(day.holidays) ? (
                        <View style={[styles.markerDot, styles.holidayDot]} />
                      ) : null}
                      {day.reminders.length > 0 ? (
                        <View style={[styles.markerDot, styles.reminderDot]} />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.legendRow}>
          <View style={styles.legendItem}>
            <RtlText inRow style={styles.legendText}>{CalendarCopy.legendRoshChodesh}</RtlText>
            <View style={[styles.markerDot, styles.roshChodeshDot]} />
          </View>
          <View style={styles.legendItem}>
            <RtlText inRow style={styles.legendText}>{CalendarCopy.legendHoliday}</RtlText>
            <View style={[styles.markerDot, styles.holidayDot]} />
          </View>
          <View style={styles.legendItem}>
            <RtlText inRow style={styles.legendText}>{CalendarCopy.legendReminder}</RtlText>
            <View style={[styles.markerDot, styles.reminderDot]} />
          </View>
        </View>

        {selectedDayDetails ? (
          <View style={styles.detailCard} accessibilityLiveRegion="polite">
            <RtlText variant="heading" accessibilityRole="header" style={styles.detailHebrewDate}>{selectedDayDetails.hebrewDate}</RtlText>
            <RtlText style={styles.detailGregorianDate}>{selectedDayDetails.gregorianDate}</RtlText>

            <Pressable
              accessibilityRole="button"
              style={styles.zmanimButton}
              onPress={() => setZmanimVisible(true)}>
              <RtlText style={styles.zmanimButtonText}>{zmanimTitle}</RtlText>
            </Pressable>

            {selectedDayDetails.holidays.length > 0 ? (
              <View style={styles.detailSection}>
                <RtlText variant="heading" accessibilityRole="header" style={styles.detailSectionTitle}>{CalendarCopy.holidays}</RtlText>
                {selectedDayDetails.holidays.map((holiday) => (
                  <RtlText key={holiday} style={styles.detailItem}>
                    {holiday}
                  </RtlText>
                ))}
              </View>
            ) : null}

            {selectedDayDetails.reminders.length > 0 ? (
              <View style={styles.detailSection}>
                <RtlText variant="heading" accessibilityRole="header" style={styles.detailSectionTitle}>{CalendarCopy.reminders}</RtlText>
                {selectedDayDetails.reminders.map((reminder) => (
                  <Pressable
                    key={reminder.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${reminder.title}. ${reminder.message}`}
                    style={styles.reminderBlock}
                    onPress={() => {
                      if (selectedDay?.date) {
                        openReminderDetails(reminder, selectedDay.date);
                      }
                    }}>
                    <RtlText style={styles.detailItem}>{reminder.title}</RtlText>
                    <RtlText style={styles.detailSubItem}>{reminder.message}</RtlText>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {selectedDayDetails.holidays.length === 0 &&
            selectedDayDetails.reminders.length === 0 ? (
              <RtlText style={styles.detailEmpty}>{CalendarCopy.dayEmpty}</RtlText>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <ReminderDetailsModal
        visible={detailsVisible}
        reminder={detailsReminder}
        onClose={closeReminderDetails}
      />
      <ZmanimModal
        visible={zmanimVisible}
        title={zmanimTitle}
        subtitle={selectedDayDetails?.hebrewDate}
        rows={selectedZmanimRows}
        onClose={() => setZmanimVisible(false)}
      />
    </SafeAreaView>
  );
}
