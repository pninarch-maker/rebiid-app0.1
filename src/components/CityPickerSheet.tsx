import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/layout';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { CITY_OPTIONS } from '@/lib/cities';
import { ButtonCopy, SettingsCopy } from '@/lib/rebiidCopy';
import { LtrValueText, RtlText } from '@/src/components/rtl';
import { createCityPickerSheetStyles } from '@/src/theme/cityPickerStyles';
import { useTheme, useThemeStyles } from '@/src/theme/useTheme';

interface CityPickerSheetProps {
  visible: boolean;
  selectedCity: string;
  onSelect: (cityName: string) => void;
  onClose: () => void;
}

export function CityPickerSheet({
  visible,
  selectedCity,
  onSelect,
  onClose,
}: CityPickerSheetProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useThemeStyles(createCityPickerSheetStyles);
  const [query, setQuery] = useState('');
  const reduceMotion = useReduceMotion();

  const filteredCities = useMemo(() => {
    const normalized = query.trim();
    if (!normalized) {
      return CITY_OPTIONS;
    }

    return CITY_OPTIONS.filter((city) => city.name.includes(normalized));
  }, [query]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const handleSelect = (cityName: string) => {
    setQuery('');
    onSelect(cityName);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel={ButtonCopy.close}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
          <View style={styles.handle} />
          <RtlText variant="heading" accessibilityRole="header" style={styles.title}>
            {SettingsCopy.cityPickerTitle}
          </RtlText>

          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={SettingsCopy.cityPickerSearchPlaceholder}
            placeholderTextColor={theme.colors.textMuted}
            textAlign="right"
            accessibilityLabel={SettingsCopy.cityPickerSearchLabel}
          />

          <ScrollView showsVerticalScrollIndicator={false} style={styles.list}>
            {filteredCities.length === 0 ? (
              <RtlText style={styles.emptyText}>{SettingsCopy.cityPickerEmpty}</RtlText>
            ) : (
              filteredCities.map((city, index) => {
                const selected = selectedCity === city.name;

                return (
                  <Pressable
                    key={city.name}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={city.name}
                    onPress={() => handleSelect(city.name)}
                    style={[
                      styles.optionRow,
                      index < filteredCities.length - 1 && styles.optionRowBorder,
                    ]}>
                    {selected ? (
                      <LtrValueText
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                        style={styles.checkmark}>
                        ✓
                      </LtrValueText>
                    ) : (
                      <View style={{ width: 24 }} />
                    )}
                    <RtlText
                      inRow
                      style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
                      {city.name}
                    </RtlText>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
