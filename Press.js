import React from 'react';
import { Pressable as RNPressable } from 'react-native';
import { useTheme } from './theme';
import { playClick } from './clickSound';

/* react-native Pressable yerine geçer; tamamlanan dokunuşta (onPress) Minecraft temasında ses çalar */
export const Pressable = React.forwardRef(function Pressable({ onPress, disabled, ...rest }, ref) {
  const { shape } = useTheme();
  const handle = onPress && !disabled
    ? (e) => {
        playClick(shape);
        return onPress(e);
      }
    : onPress;
  return <RNPressable ref={ref} disabled={disabled} onPress={handle} {...rest} />;
});
