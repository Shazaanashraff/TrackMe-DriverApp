import React, { useEffect, useState } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';

type Props = {
  // Position in the list; the first few rows arrive a moment apart.
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

const STAGGER_MS = 40;
const MAX_STAGGERED = 8;

/** A list row that fades and rises 6 px into place the first time it shows. */
export default function FadeInItem({ index = 0, style, children }: Props) {
  const reduceMotion = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      delay: Math.min(index, MAX_STAGGERED) * STAGGER_MS,
      useNativeDriver: true,
    }).start();
  }, [progress, index, reduceMotion]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
