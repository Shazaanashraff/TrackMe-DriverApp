import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Vibration } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../../theme';
import AppText from '../../components/ui/AppText';
import { useReduceMotion } from '../../hooks/useReduceMotion';

export type ScanFeedbackVariant = 'success' | 'neutral' | 'warn' | 'error';

const ICON: Record<ScanFeedbackVariant, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark-circle',
  neutral: 'information-circle',
  warn: 'time-outline',
  error: 'alert-circle',
};

const BG: Record<ScanFeedbackVariant, string> = {
  success: theme.color.success.main,
  neutral: theme.color.text.secondary,
  warn: theme.color.warning.main,
  error: theme.color.danger.main,
};

/** Colour of the viewfinder frame for a scan result, so the outcome shows at a glance. */
export function viewfinderColor(variant: ScanFeedbackVariant | null | undefined): string {
  if (variant === 'success') return theme.color.success.main;
  if (variant === 'error') return theme.color.danger.main;
  return theme.color.white;
}

type Props = { variant: ScanFeedbackVariant; message: string };

/**
 * The result of a scan: the banner rises into place, its icon pops in, and the
 * phone gives a short buzz for a recorded scan (two for a refused one), so the
 * driver doesn't have to read the screen to know it worked.
 */
export default function ScanFeedbackBanner({ variant, message }: Props) {
  const reduceMotion = useReduceMotion();
  const [enter] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (variant === 'success') Vibration.vibrate(40);
    else if (variant === 'error') Vibration.vibrate([0, 40, 80, 40]);
  }, [variant, message]);

  useEffect(() => {
    if (reduceMotion) {
      enter.setValue(1);
      pop.setValue(1);
      return;
    }
    enter.setValue(0);
    pop.setValue(0);
    Animated.parallel([
      Animated.timing(enter, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(90),
        Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 12 }),
      ]),
    ]).start();
  }, [variant, message, reduceMotion, enter, pop]);

  return (
    <Animated.View
      testID="scan-feedback"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        { backgroundColor: BG[variant] },
        {
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
        },
      ]}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }} testID={`scan-feedback-icon-${variant}`}>
        <Ionicons name={ICON[variant]} size={24} color={theme.color.white} />
      </Animated.View>
      <AppText variant="body" weight="medium" color={theme.color.white} style={styles.text}>
        {message}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: theme.space[4],
    right: theme.space[4],
    bottom: theme.space[6],
    borderRadius: theme.radius.card,
    paddingVertical: theme.space[4],
    paddingHorizontal: theme.space[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  text: {
    flexShrink: 1,
  },
});
