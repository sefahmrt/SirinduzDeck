import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { useTheme } from '../themes/theme';
import { useClock } from '../utils/clock';
import { useResponsive } from '../utils/responsive';

const pad = (n) => String(n).padStart(2, '0');
const fmtHMS = (s) => {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(t % 60)}` : `${pad(m)}:${pad(t % 60)}`;
};

const TIMER_MODES = [
  { id: 'tm_sw', label: 'Kronometre', mode: 'stopwatch', min: 0, icon: 'stopwatch-outline' },
  { id: 'tm_5', label: '5 dk', mode: 'down', min: 5, icon: 'timer-outline' },
  { id: 'tm_10', label: '10 dk', mode: 'down', min: 10, icon: 'timer-outline' },
  { id: 'tm_25', label: 'Pomodoro', mode: 'down', min: 25, icon: 'nutrition-outline' },
  { id: 'tm_45', label: '45 dk', mode: 'down', min: 45, icon: 'timer-outline' },
];

const TimerView = React.memo(function TimerView({ timer, setMode, toggleTimer, resetTimer, onAction, RoundBtn }) {
  const { C, s } = useTheme();
  const r = useResponsive();
  const running = timer.startedAt !== null;
  const now = useClock('fast', running);
  const elapsed = timer.base + (running ? Math.max(0, (now - timer.startedAt) / 1000) : 0);
  const shown = timer.mode === 'stopwatch' ? elapsed : Math.max(0, timer.target - elapsed);
  const stacked = r.isPortrait || r.width < 520;
  const timeFont = r.fs(stacked ? 56 : r.isShortLandscape ? 50 : 62, 40, 72);
  const primaryBtn = stacked ? 78 : r.isShortLandscape ? 76 : 90;
  const secondaryBtn = stacked ? 58 : r.isShortLandscape ? 54 : 62;

  return (
    <View
      style={[
        s.timer,
        {
          borderRadius: 18,
          paddingHorizontal: stacked ? 20 : 24,
          paddingVertical: stacked ? 24 : 20,
        },
        stacked && { flexDirection: 'column', justifyContent: 'center', alignItems: 'center' },
      ]}
    >
      <View style={[s.timerLeft, stacked && { flex: 0, width: '100%', alignItems: 'center' }]}>
        <Text
          style={[
            s.timerText,
            {
              fontSize: timeFont,
              fontWeight: '300',
              letterSpacing: -0.8,
              fontVariant: ['tabular-nums'],
              textAlign: stacked ? 'center' : 'left',
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {fmtHMS(shown)}
        </Text>
        <Text style={[s.timerSub, { marginTop: 6, textAlign: stacked ? 'center' : 'left' }]}>
          {timer.mode === 'stopwatch' ? 'Kronometre' : `${Math.round(timer.target / 60)} dk geri sayım`}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, marginTop: stacked ? 22 : 16, maxWidth: '100%' }}
          contentContainerStyle={{ paddingHorizontal: 2, alignItems: 'center', gap: 8 }}
        >
          {TIMER_MODES.map((m) => {
            const active = timer.mode === m.mode && (m.mode === 'stopwatch' || Math.round(timer.target / 60) === m.min);
            return (
              <Pressable
                key={m.id}
                onPress={() => setMode(m.mode, m.min)}
                style={[
                  s.modeChip,
                  {
                    height: 36,
                    borderRadius: 999,
                    paddingHorizontal: 14,
                    marginRight: 0,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  active && s.modeChipActive,
                ]}
              >
                <Ionicons name={m.icon} size={17} color={active ? C.onAccent : C.sub} />
                <Text style={[s.modeChipText, active && { color: C.onAccent }]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View
        style={[
          s.timerBtns,
          stacked && {
            flexDirection: 'row',
            marginLeft: 0,
            marginTop: 26,
            justifyContent: 'center',
            alignItems: 'center',
          },
        ]}
      >
        <RoundBtn
          item={{ id: 'tm_toggle', label: '', icon: running ? 'pause' : 'play', run: toggleTimer }}
          onAction={onAction}
          size={primaryBtn}
          primary
        />
        <RoundBtn
          item={{ id: 'tm_reset', label: '', icon: 'refresh', run: resetTimer }}
          onAction={onAction}
          size={secondaryBtn}
          style={stacked ? { marginLeft: 18 } : { marginTop: 14 }}
        />
      </View>
    </View>
  );
});

export default TimerView;
