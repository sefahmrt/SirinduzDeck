import React, { useCallback } from 'react';
import { Pressable as RNPressable } from 'react-native';
import { useTheme } from '../themes/theme';
import { playClick } from '../utils/clickSound';

export const Pressable = React.memo(
  React.forwardRef(function Pressable({ onPress, disabled, ...rest }, ref) {
    const { shape, soundShape } = useTheme();
    const audioShape = soundShape || shape;
    const handle = useCallback(
      (e) => {
        playClick(audioShape);
        return onPress(e);
      },
      [onPress, audioShape]
    );
    return <RNPressable ref={ref} disabled={disabled} onPress={onPress && !disabled ? handle : onPress} {...rest} />;
  })
);
