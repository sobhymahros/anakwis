/** Web-preview shim: renders the same SVG paths as plain DOM elements. */
import React from 'react';

const h = React.createElement as any;

export default function Svg({ width, height, viewBox, children }: any) {
  return h('svg', { width, height, viewBox, style: { display: 'block', flex: 'none' } }, children);
}
export const Path = (p: any) => h('path', p);
export const Circle = (c: any) => h('circle', c);
export const Rect = (r: any) => h('rect', r);
export const Line = (l: any) => h('line', l);
