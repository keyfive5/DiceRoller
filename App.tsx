import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { DieFace } from './src/DieFace';

const MAX_DICE = 6;
const ROLL_MS = 950;
const STATS_KEY = 'diceroller.stats';
const COUNT_KEY = 'diceroller.count';

const isWeb = Platform.OS === 'web';

type Stats = { rolls: number; sum: number; dice: number };

// rejection sampling keeps the roll perfectly uniform (252 = 6 * 42 is the
// largest multiple of 6 that fits in a byte; byte % 6 alone would bias 1-4)
function fairDie(): number {
  for (;;) {
    const b = Crypto.getRandomBytes(1)[0];
    if (b < 252) return (b % 6) + 1;
  }
}

function diceLayout(n: number): { size: number; rowMax: number } {
  if (n === 1) return { size: 210, rowMax: 1 };
  if (n === 2) return { size: 148, rowMax: 2 };
  if (n <= 4) return { size: 134, rowMax: 2 };
  return { size: 104, rowMax: 3 };
}

export default function App() {
  const [count, setCount] = useState(2);
  const [values, setValues] = useState<number[]>([3, 5]);
  const [rolling, setRolling] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [stats, setStats] = useState<Stats>({ rolls: 0, sum: 0, dice: 0 });
  const [hasRolled, setHasRolled] = useState(false);

  // per-die animated values; cumulative rotation like the coin app
  const spins = useRef(Array.from({ length: MAX_DICE }, () => new Animated.Value(0))).current;
  const lifts = useRef(Array.from({ length: MAX_DICE }, () => new Animated.Value(0))).current;
  const rotationRef = useRef<number[]>(Array(MAX_DICE).fill(0));
  const tiltRef = useRef<number[]>(Array(MAX_DICE).fill(0));
  const label = useRef(new Animated.Value(0)).current;
  const hint = useRef(new Animated.Value(1)).current;
  const cycleTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const rollSound = useRef<AudioPlayer | null>(null);
  const landSound = useRef<AudioPlayer | null>(null);

  useEffect(() => {
    rollSound.current = createAudioPlayer(require('./assets/sounds/roll.wav'));
    landSound.current = createAudioPlayer(require('./assets/sounds/land.wav'));
    return () => {
      rollSound.current?.remove();
      landSound.current?.remove();
      if (cycleTimer.current) clearInterval(cycleTimer.current);
    };
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STATS_KEY).then((raw) => {
      if (raw) {
        try {
          const s = JSON.parse(raw);
          if (typeof s.rolls === 'number' && typeof s.sum === 'number' && typeof s.dice === 'number')
            setStats(s);
        } catch {}
      }
    });
    AsyncStorage.getItem(COUNT_KEY).then((raw) => {
      const n = Number(raw);
      if (n >= 1 && n <= MAX_DICE) {
        setCount(n);
        setValues((v) => Array.from({ length: n }, (_, i) => v[i] ?? fairDie()));
      }
    });
  }, []);

  const play = useCallback(async (p: AudioPlayer | null) => {
    if (!p) return;
    try {
      // expo-audio: replays are silent no-ops on iOS without a rewind first
      await p.seekTo(0);
      p.play();
    } catch {}
  }, []);

  const haptic = useCallback((fn: () => Promise<void>) => {
    if (!isWeb) fn().catch(() => {});
  }, []);

  const pickCount = useCallback(
    (n: number) => {
      if (rolling || n === count) return;
      haptic(() => Haptics.selectionAsync());
      setCount(n);
      setTotal(null);
      label.setValue(0);
      setValues((v) => Array.from({ length: n }, (_, i) => v[i] ?? fairDie()));
      AsyncStorage.setItem(COUNT_KEY, String(n)).catch(() => {});
    },
    [rolling, count, haptic, label],
  );

  const roll = useCallback(() => {
    if (rolling) return;
    setRolling(true);
    setTotal(null);
    label.setValue(0);

    if (!hasRolled) {
      setHasRolled(true);
      Animated.timing(hint, { toValue: 0, duration: 250, useNativeDriver: true }).start();
    }

    const outcome = Array.from({ length: count }, () => fairDie());

    haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    play(rollSound.current);

    // tumbling face flicker while the dice are in the air
    cycleTimer.current = setInterval(() => {
      setValues(Array.from({ length: count }, () => fairDie()));
    }, 90);

    // mid-air haptic ticks
    [140, 320, 520, 720].forEach((ms) =>
      setTimeout(() => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)), ms),
    );

    const anims: Animated.CompositeAnimation[] = [];
    for (let i = 0; i < count; i++) {
      // each die spins a random 2-3 full turns and settles at a small tilt
      const turns = 2 + Math.floor(Math.random() * 2);
      const tilt = Math.random() * 14 - 7;
      const target = rotationRef.current[i] - tiltRef.current[i] + turns * 360 + tilt;
      rotationRef.current[i] = target;
      tiltRef.current[i] = tilt;

      const up = 60 + Math.random() * 55;
      anims.push(
        Animated.parallel([
          Animated.timing(spins[i], {
            toValue: target,
            duration: ROLL_MS - 120 + Math.random() * 120,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.delay(i * 35),
            Animated.timing(lifts[i], {
              toValue: -up,
              duration: 340,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(lifts[i], {
              toValue: 0,
              duration: 300,
              easing: Easing.in(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(lifts[i], {
              toValue: -12 - Math.random() * 8,
              duration: 110,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(lifts[i], {
              toValue: 0,
              duration: 130,
              easing: Easing.in(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
        ]),
      );
    }

    Animated.parallel(anims).start(() => {
      if (cycleTimer.current) {
        clearInterval(cycleTimer.current);
        cycleTimer.current = null;
      }
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
      play(landSound.current);

      setValues(outcome);
      const sum = outcome.reduce((a, b) => a + b, 0);
      setTotal(sum);
      Animated.timing(label, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();

      setStats((s) => {
        const next = { rolls: s.rolls + 1, sum: s.sum + sum, dice: s.dice + count };
        AsyncStorage.setItem(STATS_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
      setRolling(false);
    });
  }, [rolling, hasRolled, count, haptic, play, spins, lifts, label, hint]);

  const resetStats = useCallback(() => {
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    const zero = { rolls: 0, sum: 0, dice: 0 };
    setStats(zero);
    AsyncStorage.setItem(STATS_KEY, JSON.stringify(zero)).catch(() => {});
  }, [haptic]);

  const { size, rowMax } = diceLayout(count);
  const avg = stats.dice > 0 ? (stats.sum / stats.dice).toFixed(1) : null;

  return (
    <Pressable style={styles.root} onPress={roll}>
      <StatusBar style="light" />

      {/* ambient glow behind the dice */}
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="44%" r="46%">
            <Stop offset="0%" stopColor="#2b2a24" stopOpacity="0.9" />
            <Stop offset="60%" stopColor="#1a1a20" stopOpacity="0.4" />
            <Stop offset="100%" stopColor="#0d0e12" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="44" r="50" fill="url(#glow)" />
      </Svg>

      {/* dice count picker */}
      <View style={styles.picker}>
        {Array.from({ length: MAX_DICE }, (_, i) => i + 1).map((n) => (
          <Pressable
            key={n}
            onPress={() => pickCount(n)}
            style={[styles.pickBtn, n === count && styles.pickBtnActive]}
            hitSlop={6}
          >
            <Text style={[styles.pickText, n === count && styles.pickTextActive]}>{n}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.stage, { maxWidth: rowMax * (size + 18) }]}>
        {values.slice(0, count).map((v, i) => {
          const rotate = spins[i].interpolate({
            inputRange: [0, 360],
            outputRange: ['0deg', '360deg'],
          });
          return (
            <Animated.View
              key={i}
              style={{
                width: size,
                height: size,
                margin: 9,
                transform: [{ translateY: lifts[i] }, { rotate }],
              }}
            >
              <DieFace value={v} size={size} />
            </Animated.View>
          );
        })}
      </View>

      <View style={styles.below} pointerEvents="none">
        <Animated.Text style={[styles.result, { opacity: label }]}>
          {total !== null ? total : ' '}
        </Animated.Text>
        {!hasRolled && (
          <Animated.Text style={[styles.hintText, { opacity: hint }]}>TAP TO ROLL</Animated.Text>
        )}
      </View>

      <Pressable style={styles.tally} onLongPress={resetStats} delayLongPress={600}>
        <Text style={styles.tallyText}>
          {stats.rolls > 0 && avg ? (
            <>
              ROLLS {stats.rolls}
              <Text style={styles.tallyDot}> · </Text>
              AVG {avg}
            </>
          ) : (
            ' '
          )}
        </Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0d0e12',
    alignItems: 'center',
    justifyContent: 'center',
  },
  picker: {
    position: 'absolute',
    top: 76,
    flexDirection: 'row',
    gap: 10,
  },
  pickBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  pickBtnActive: {
    borderColor: '#EFC75E',
    backgroundColor: 'rgba(239,199,94,0.10)',
  },
  pickText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 15,
    fontWeight: '600',
  },
  pickTextActive: {
    color: '#EFC75E',
  },
  stage: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 320,
  },
  below: {
    height: 110,
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: 30,
  },
  result: {
    color: '#EFC75E',
    fontSize: 44,
    fontWeight: '600',
    letterSpacing: 6,
    marginLeft: 6, // visually recenter letterspaced text
  },
  hintText: {
    position: 'absolute',
    top: 12,
    width: 320,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.35)',
    fontSize: 14,
    fontWeight: '400',
    letterSpacing: 5,
    marginLeft: 5,
  },
  tally: {
    position: 'absolute',
    bottom: 54,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  tallyText: {
    color: 'rgba(255,255,255,0.38)',
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 2.5,
    minWidth: 10,
  },
  tallyDot: {
    color: 'rgba(255,255,255,0.2)',
  },
});
