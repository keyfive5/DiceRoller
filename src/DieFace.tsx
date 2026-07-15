import React from 'react';
import Svg, { Circle, ClipPath, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

// pip positions on a 0..1 grid for each face value
const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.29, 0.29],
    [0.71, 0.71],
  ],
  3: [
    [0.27, 0.27],
    [0.5, 0.5],
    [0.73, 0.73],
  ],
  4: [
    [0.29, 0.29],
    [0.71, 0.29],
    [0.29, 0.71],
    [0.71, 0.71],
  ],
  5: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  6: [
    [0.3, 0.25],
    [0.7, 0.25],
    [0.3, 0.5],
    [0.7, 0.5],
    [0.3, 0.75],
    [0.7, 0.75],
  ],
};

type Props = { value: number; size: number };

export function DieFace({ value, size }: Props) {
  const pips = PIPS[value] ?? PIPS[1];
  const pipR = 8.6;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="ivory" cx="34%" cy="26%" r="95%">
          <Stop offset="0%" stopColor="#FFFDF2" />
          <Stop offset="55%" stopColor="#F3ECD8" />
          <Stop offset="85%" stopColor="#DDD2B4" />
          <Stop offset="100%" stopColor="#C4B692" />
        </RadialGradient>
        <LinearGradient id="edge" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <Stop offset="100%" stopColor="#9E9070" stopOpacity="0.9" />
        </LinearGradient>
        <RadialGradient id="pip" cx="38%" cy="32%" r="80%">
          <Stop offset="0%" stopColor="#3A3C46" />
          <Stop offset="100%" stopColor="#16171D" />
        </RadialGradient>
        <ClipPath id="faceClip">
          <Rect x="5.5" y="5.5" width="89" height="89" rx="19" />
        </ClipPath>
      </Defs>
      <Rect x="3" y="3" width="94" height="94" rx="21" fill="url(#edge)" />
      <Rect x="5.5" y="5.5" width="89" height="89" rx="19" fill="url(#ivory)" />
      {/* soft top-left sheen, clipped to the face */}
      <Circle cx="30" cy="22" r="38" fill="rgba(255,255,255,0.28)" clipPath="url(#faceClip)" />
      {pips.map(([x, y], i) => (
        <React.Fragment key={i}>
          <Circle cx={x * 100} cy={y * 100} r={pipR} fill="url(#pip)" />
          <Circle cx={x * 100 - 2.4} cy={y * 100 - 2.6} r={pipR * 0.32} fill="rgba(255,255,255,0.22)" />
        </React.Fragment>
      ))}
    </Svg>
  );
}
