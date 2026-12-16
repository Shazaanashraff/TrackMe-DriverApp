import React from 'react';
import { View, StyleSheet } from 'react-native';
import { theme } from '../../theme';
import AppText from '../../components/ui/AppText';
import PrimaryButton from '../../components/ui/PrimaryButton';
import { Journey, JOURNEY_HINT, JOURNEY_LABEL } from './journeys';

export type SetUpJourneyCardProps = {
  journey: Journey;
  loading: boolean;
  onSetUp: () => void;
};

// Shown when the driver picks a journey the vehicle does not have a route for yet. Setting it
// up creates the route; the next rides are then recorded for it like any custom route.
export default function SetUpJourneyCard({ journey, loading, onSetUp }: SetUpJourneyCardProps) {
  const label = JOURNEY_LABEL[journey];
  return (
    <View style={styles.card} testID="setup-journey-card">
      <AppText variant="body" weight="medium">{label} journey is not set up yet</AppText>
      <AppText variant="label" color={theme.color.text.muted}>
        {JOURNEY_HINT[journey]}. Set it up, then drive it to record its route.
      </AppText>
      <PrimaryButton
        title={`Set up ${label} journey`}
        variant="secondary"
        loading={loading}
        onPress={onSetUp}
        testID="setup-journey-button"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.color.white,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.color.primary[100],
    padding: theme.space[4],
    marginTop: theme.space[3],
    gap: theme.space[2],
  },
});
