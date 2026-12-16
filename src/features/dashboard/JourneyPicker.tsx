import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { theme } from '../../theme';
import AppText from '../../components/ui/AppText';
import { Journey, JOURNEY_HINT, JOURNEY_LABEL } from './journeys';

export type JourneyPickerProps = {
  journeys: Journey[];
  selected: Journey;
  onSelect: (journey: Journey) => void;
  // Locked while on duty: the ride in progress belongs to one journey.
  locked: boolean;
};

// "Which journey are you driving?" - Pickup (home to school) or Drop (school to home).
export default function JourneyPicker({ journeys, selected, onSelect, locked }: JourneyPickerProps) {
  return (
    <View style={styles.wrap} testID="journey-picker">
      <AppText variant="overline" color={theme.color.text.muted}>WHICH JOURNEY</AppText>
      <View style={styles.row}>
        {journeys.map((journey) => {
          const isSelected = journey === selected;
          return (
            <Pressable
              key={journey}
              testID={`journey-${journey.toLowerCase()}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled: locked }}
              onPress={() => { if (!locked) onSelect(journey); }}
              style={[styles.option, isSelected && styles.optionSelected, locked && !isSelected && styles.optionLocked]}
            >
              <AppText variant="body" weight="medium" color={isSelected ? theme.color.primary[700] : theme.color.text.primary}>
                {JOURNEY_LABEL[journey]}
              </AppText>
              <AppText variant="label" color={theme.color.text.muted}>{JOURNEY_HINT[journey]}</AppText>
            </Pressable>
          );
        })}
      </View>
      {locked ? (
        <AppText variant="label" color={theme.color.text.muted} testID="journey-locked-hint">
          End this journey to switch to the other one.
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: theme.space[4], gap: theme.space[2] },
  row: { flexDirection: 'row', gap: theme.space[2] },
  option: {
    flex: 1,
    backgroundColor: theme.color.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.color.primary[100],
    padding: theme.space[3],
    gap: 2,
  },
  optionSelected: {
    borderColor: theme.color.primary[500],
    backgroundColor: theme.color.primary[50],
  },
  optionLocked: { opacity: 0.5 },
});
