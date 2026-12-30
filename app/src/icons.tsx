/**
 * Icon set — the same inline SVG paths the design used (handoff §1 "Icons").
 * Drawn with react-native-svg so they render on iOS, Android and web.
 */
import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

const TEXT = '#16232C';

export type IconName =
  | 'check' | 'alert' | 'phone' | 'pill' | 'heart' | 'drop' | 'pulse'
  | 'bell' | 'clock' | 'xray' | 'siren' | 'whats' | 'flask' | 'doc'
  | 'back' | 'plus' | 'down' | 'food' | 'cup' | 'msg' | 'users' | 'wifiOff'
  | 'camera' | 'oxygen' | 'scan' | 'send' | 'download';

type Shape = {
  d?: string[];
  circle?: { cx: number; cy: number; r: number; filled?: boolean }[];
  rect?: { x: number; y: number; w: number; h: number; rx: number }[];
};

const SHAPES: Record<IconName, Shape> = {
  check: { d: ['M20 6 9 17l-5-5'] },
  alert: { d: ['M12 3.2 2.6 20h18.8L12 3.2Z', 'M12 9.5v4.6', 'M12 17.3v.2'] },
  phone: { d: ['M6.6 3h-3A1.6 1.6 0 0 0 2 4.7C2 13.1 8.9 20 17.3 20A1.6 1.6 0 0 0 19 18.4v-3a1.5 1.5 0 0 0-1.2-1.5l-2.7-.5a1.5 1.5 0 0 0-1.5.6l-.9 1.2a14.4 14.4 0 0 1-5.4-5.4l1.2-.9a1.5 1.5 0 0 0 .6-1.5l-.5-2.7A1.5 1.5 0 0 0 6.6 3Z'] },
  pill: { rect: [{ x: 2, y: 7.6, w: 20, h: 8.8, rx: 4.4 }], d: ['M12 7.6v8.8'] },
  heart: { d: ['M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21l8.8-8.3a5 5 0 0 0 0-7.1Z'] },
  drop: { d: ['M12 3s6 6.6 6 10.4A6 6 0 0 1 6 13.4C6 9.6 12 3 12 3Z'] },
  pulse: { d: ['M2.5 12.5h4l2-5.5 3 10.5 2-5h8'] },
  bell: { d: ['M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8', 'M13.7 21a2 2 0 0 1-3.4 0'] },
  clock: { circle: [{ cx: 12, cy: 12, r: 9 }], d: ['M12 7v5l3.5 2'] },
  xray: { rect: [{ x: 3, y: 4, w: 18, h: 16, rx: 3 }], d: ['M12 8v8', 'M8.5 10.5h7', 'M8.5 14h7'] },
  siren: { d: ['M18 8.5a6 6 0 1 0-12 0c0 6.4-2.6 7.6-2.6 7.6h17.2S18 14.9 18 8.5Z', 'M13.7 19.6a2 2 0 0 1-3.4 0', 'M2.4 3.4 4 5', 'M21.6 3.4 20 5'] },
  whats: { d: ['M12 20.6a8.6 8.6 0 1 0-7.3-4l-1.2 4.2 4.3-1.2a8.6 8.6 0 0 0 4.2 1Z'] },
  flask: { d: ['M9.5 3h5', 'M10.5 3v5.6L6.2 17a2.4 2.4 0 0 0 2.2 3.4h7.2a2.4 2.4 0 0 0 2.2-3.4L13.5 8.6V3', 'M7.8 14.5h8.4'] },
  doc: { d: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z', 'M14 3v5h5', 'M9 13h6', 'M9 17h4'] },
  back: { d: ['M9 6l6 6-6 6'] },
  plus: { d: ['M12 5v14', 'M5 12h14'] },
  down: { d: ['M12 4v12', 'M7 11l5 5 5-5', 'M4 19h16'] },
  food: { d: ['M4 3v7a3 3 0 0 0 6 0V3', 'M7 10v11', 'M16 3c-1.4 1.6-2 3.6-2 5.4 0 1.8.9 3 2 3s2-1.2 2-3c0-1.8-.6-3.8-2-5.4Z', 'M16 11.4V21'] },
  cup: { d: ['M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8Z', 'M16 9h2.4a2.6 2.6 0 0 1 0 5.2H16', 'M4 21h14'] },
  msg: { d: ['M21 11.6a8.4 8.4 0 0 1-12.4 7.5L4 21l1.6-4.3A8.4 8.4 0 1 1 21 11.6Z'] },
  users: { circle: [{ cx: 9, cy: 8, r: 3.2 }], d: ['M3.6 20a5.4 5.4 0 0 1 10.8 0', 'M16 5.3a3.2 3.2 0 0 1 0 5.5', 'M17.6 14.5A5.4 5.4 0 0 1 20.4 19'] },
  camera: { rect: [{ x: 2.5, y: 6.5, w: 19, h: 13, rx: 3.2 }], circle: [{ cx: 12, cy: 13, r: 3.6 }], d: ['M8.5 6.5 9.8 4h4.4l1.3 2.5'] },
  oxygen: { circle: [{ cx: 12, cy: 12, r: 8.6 }], d: ['M7.6 14.4c1.6-1.2 2.4-2.6 2.4-4.2 0 1.6.8 3 2.4 4.2', 'M15.2 9.6h1.9', 'M16.15 9.6v4.6', 'M15.4 13.1c.5.8 1 .8 1.5 0'] },
  scan: { d: ['M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8', 'M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8', 'M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16', 'M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16', 'M4 12h16'] },
  send: { d: ['M21 3 10.5 13.5', 'M21 3l-6.6 18-3.9-7.5L3 9.6 21 3Z'] },
  download: { d: ['M12 3v11', 'M7.5 10 12 14.5 16.5 10', 'M4 20h16'] },
  wifiOff: { d: ['M2 8.5a15 15 0 0 1 5-3.1', 'M11 4.6a15 15 0 0 1 11 3.9', 'M5.5 12a10 10 0 0 1 4-2.4', 'M14.5 9.6a10 10 0 0 1 4 2.4', 'M9 15.4a5 5 0 0 1 6 0', 'M3 3l18 18'], circle: [{ cx: 12, cy: 19, r: 1.1, filled: true }] },
};

type Props = { name: IconName; size?: number; color?: string; sw?: number };

export function Icon({ name, size = 24, color = TEXT, sw = 2.2 }: Props) {
  const s = SHAPES[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {s.rect?.map((r, i) => (
        <Rect key={`r${i}`} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx} fill="none" stroke={color} strokeWidth={sw} />
      ))}
      {s.circle?.map((c, i) => (
        <Circle key={`c${i}`} cx={c.cx} cy={c.cy} r={c.r} fill={c.filled ? color : 'none'} stroke={c.filled ? 'none' : color} strokeWidth={sw} />
      ))}
      {s.d?.map((d, i) => (
        <Path key={`p${i}`} d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}
