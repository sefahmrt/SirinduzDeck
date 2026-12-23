import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';

export const MarqueeText = React.memo(function MarqueeText({ text, style, speed = 42, gap = 36, pauseMs = 150, align = 'left' }) {
  const [boxW, setBoxW] = useState(0);
  const [textW, setTextW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const value = text || ' ';
  const shouldScroll = boxW > 0 && textW > boxW + 2;

  useEffect(() => {
    x.stopAnimation();
    x.setValue(0);
    if (!shouldScroll) return undefined;
    let alive = true;
    let pauseTimer;
    const dist = textW + gap;
    const dur = Math.max(1000, (dist / speed) * 1000);

    const runCycle = () => {
      if (!alive) return;
      x.setValue(0);
      Animated.timing(x, {
        toValue: -dist,
        duration: dur,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!alive || !finished) return;
        x.setValue(0);
        pauseTimer = setTimeout(runCycle, pauseMs);
      });
    };

    runCycle();
    return () => {
      alive = false;
      clearTimeout(pauseTimer);
      x.stopAnimation();
    };
  }, [value, boxW, textW, shouldScroll, speed, gap, pauseMs, x]);

  return (
    <View
      style={{ width: '100%', overflow: 'hidden' }}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - boxW) > 1) setBoxW(w);
      }}
    >
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 9999, opacity: 0, flexDirection: 'row' }}>
        <Text
          style={[style, { flexShrink: 0 }]}
          numberOfLines={1}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.abs(w - textW) > 1) setTextW(w);
          }}
        >
          {value}
        </Text>
      </View>

      {shouldScroll ? (
        <Animated.View style={{ flexDirection: 'row', alignItems: 'center', width: textW * 2 + gap + 20, transform: [{ translateX: x }] }}>
          <Text style={[style, { flexShrink: 0 }]} numberOfLines={1}>{value}</Text>
          <Text style={[style, { flexShrink: 0, marginLeft: gap }]} numberOfLines={1}>{value}</Text>
        </Animated.View>
      ) : (
        <View style={{ alignItems: align === 'center' ? 'center' : 'flex-start' }}>
          <Text style={style} numberOfLines={1}>{value}</Text>
        </View>
      )}
    </View>
  );
});

export default MarqueeText;
