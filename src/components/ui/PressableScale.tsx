import React, { useState } from 'react';
import { Animated, Pressable, PressableProps, PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  // How far the control shrinks while pressed (1 = not at all).
  pressedScale?: number;
  style?: StyleProp<ViewStyle> | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>);
};

/**
 * A Pressable that dips slightly while held, so a tap feels like it landed.
 * Drop-in for Pressable (same style function and children), no extra wrapper
 * view, native driver, and still when Reduce Motion is on.
 */
export default function PressableScale({
  pressedScale = 0.97,
  style,
  children,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: Props) {
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  const reduceMotion = useReduceMotion();

  const to = (value: number) => {
    if (reduceMotion) return;
    Animated.spring(scale, {
      toValue: value,
      useNativeDriver: true,
      speed: 40,
      bounciness: value === 1 ? 6 : 0,
    }).start();
  };

  const state = { pressed, hovered: false } as PressableStateCallbackType;
  const resolvedStyle = typeof style === 'function' ? style(state) : style;
  const resolvedChildren = typeof children === 'function' ? children(state) : children;

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      style={[resolvedStyle, { transform: [{ scale }] }]}
      onPressIn={(event) => {
        setPressed(true);
        if (!disabled) to(pressedScale);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        to(1);
        onPressOut?.(event);
      }}
    >
      {resolvedChildren}
    </AnimatedPressable>
  );
}
