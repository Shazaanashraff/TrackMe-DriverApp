import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True when the phone's Reduce Motion setting is on. Follows changes live. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((value) => { if (mounted) setReduce(Boolean(value)); })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (value: boolean) => setReduce(Boolean(value)));
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);
  return reduce;
}
