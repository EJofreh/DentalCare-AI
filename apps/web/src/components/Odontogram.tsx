'use client';

import React, { useMemo, useState } from 'react';
import { TOOTH_CONDITIONS } from '@/lib/format';

export type ToothRecord = {
  toothNumber: number;
  dentition: 'PERMANENT' | 'PRIMARY';
  condition: string;
  surfaces?: Record<string, string> | null;
  notes?: string | null;
};

type Dentition = 'PERMANENT' | 'PRIMARY';

/** ترتیب دندان‌ها از سمت راست بیمار (سمت چپ تصویر) به سمت چپ بیمار (سمت راست تصویر) */
const SEQUENCES: Record<Dentition, { upper: number[]; lower: number[] }> = {
  PERMANENT: {
    upper: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
    lower: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
  },
  PRIMARY: {
    upper: [55, 54, 53, 52, 51, 61, 62, 63, 64, 65],
    lower: [85, 84, 83, 82, 81, 71, 72, 73, 74, 75],
  },
};

const PERMANENT_NAMES: Record<number, string> = {
  1: 'پیشین مرکزی',
  2: 'پیشین جانبی',
  3: 'نیش',
  4: 'آسیاب کوچک اول',
  5: 'آسیاب کوچک دوم',
  6: 'آسیاب اول',
  7: 'آسیاب دوم',
  8: 'آسیاب سوم',
};

const PRIMARY_NAMES: Record<number, string> = {
  1: 'پیشین مرکزی شیری',
  2: 'پیشین جانبی شیری',
  3: 'نیش شیری',
  4: 'آسیاب اول شیری',
  5: 'آسیاب دوم شیری',
};

/** نام فارسی هر دندان بر اساس شماره FDI */
export function toothName(tooth: number): string {
  const quadrant = Math.floor(tooth / 10);
  const position = tooth % 10;
  return (quadrant >= 5 ? PRIMARY_NAMES : PERMANENT_NAMES)[position] || 'دندان';
}

/** نام کوتاه دندان برای نمایش کنار نمودار */
function chartName(tooth: number): string {
  return toothName(tooth).replace(' شیری', '');
}

/** شماره‌گذاری Universal: ۱ تا ۳۲ برای دائمی و A تا T برای شیری */
export function universalNumber(tooth: number): string {
  const q = Math.floor(tooth / 10);
  const pos = tooth % 10;
  if (q <= 4) {
    if (q === 1) return String(9 - pos);
    if (q === 2) return String(8 + pos);
    if (q === 3) return String(25 - pos);
    return String(24 + pos);
  }
  let idx = 0;
  if (q === 5) idx = 5 - pos;
  else if (q === 6) idx = 4 + pos;
  else if (q === 7) idx = 15 - pos;
  else idx = 14 + pos;
  return 'ABCDEFGHIJKLMNOPQRST'[idx] || '';
}

const PRIMARY_PALMER = ['A', 'B', 'C', 'D', 'E'];

/**
 * نماد Palmer: عدد ۱–۸ (یا A–E شیری) به‌همراه براکت ربع.
 * ۱=بالا راست «8┘» · ۲=بالا چپ «└1» · ۳=پایین چپ «┌1» · ۴=پایین راست «1┐»
 */
function palmerInfo(tooth: number): { text: string; corner: 'br' | 'bl' | 'tl' | 'tr'; after: boolean } {
  const q = Math.floor(tooth / 10);
  const pos = tooth % 10;
  const text = q >= 5 ? PRIMARY_PALMER[pos - 1] || '' : String(pos);
  const base = ((q - 1) % 4) + 1;
  if (base === 1) return { text, corner: 'br', after: true };
  if (base === 2) return { text, corner: 'bl', after: false };
  if (base === 3) return { text, corner: 'tl', after: false };
  return { text, corner: 'tr', after: true };
}

const PALMER_CHAR: Record<'br' | 'bl' | 'tl' | 'tr', string> = { br: '┘', bl: '└', tl: '┌', tr: '┐' };

/** متن کامل Palmer برای نمایش متنی (مثلاً 8┘ یا └1) */
export function palmerText(tooth: number): string {
  const info = palmerInfo(tooth);
  const ch = PALMER_CHAR[info.corner];
  return info.after ? `${info.text}${ch}` : `${ch}${info.text}`;
}

/** سطوح دندان با کلید معنایی هر موقعیت */
function surfaceKeys(tooth: number): { top: string; right: string; left: string; bottom: string; center: string } {
  const quadrant = Math.floor(tooth / 10);
  const isUpper = quadrant <= 2 || (quadrant >= 5 && quadrant <= 6);
  const isRightSide = quadrant === 1 || quadrant === 4 || quadrant === 5 || quadrant === 8;
  // نمودار از روبه‌روی بیمار رسم می‌شود؛ برای ربع‌های سمت راست بیمار، مزیال لبهٔ راست و دیستال لبهٔ چپ است.
  const top = isUpper ? 'B' : 'L';
  const bottom = isUpper ? 'L' : 'B';
  const right = isRightSide ? 'M' : 'D';
  const left = isRightSide ? 'D' : 'M';
  return { top, bottom, right, left, center: 'O' };
}

/* ==================== پیکربندی و هندسهٔ نمودار ==================== */

type ArchConfig = {
  cx: number;
  upperCy: number;
  lowerCy: number;
  rx: number;
  ry: number;
  baseW: number;
  baseH: number;
  fdiOffset: number;
  uniOffset: number;
  palmerOffset: number;
  nameOffset: number;
  fdiFont: number;
  subFont: number;
  nameFont: number;
  jawFont: number;
  jawSubFont: number;
  sideFont: number;
  sideSubFont: number;
  centerFont: number;
  centerSubFont: number;
  showNames: boolean;
  viewBox: string;
};

/** نسخهٔ کامل برای وب، تبلت و چاپ */
const DESKTOP_CFG: ArchConfig = {
  cx: 500,
  upperCy: 450,
  lowerCy: 610,
  rx: 212,
  ry: 172,
  baseW: 32,
  baseH: 46,
  fdiOffset: 50,
  uniOffset: 88,
  palmerOffset: 118,
  nameOffset: 138,
  fdiFont: 27,
  subFont: 15,
  nameFont: 16,
  jawFont: 24,
  jawSubFont: 14,
  sideFont: 17,
  sideSubFont: 12,
  centerFont: 13,
  centerSubFont: 11,
  showNames: true,
  viewBox: '0 0 1000 1060',
};

/** نسخهٔ فشرده برای موبایل (بدون نام دندان؛ نام با لمس دندان در پنل جزئیات نمایش داده می‌شود) */
const MOBILE_CFG: ArchConfig = {
  cx: 350,
  upperCy: 400,
  lowerCy: 618,
  rx: 190,
  ry: 235,
  baseW: 32,
  baseH: 52,
  fdiOffset: 52,
  uniOffset: 96,
  palmerOffset: 134,
  nameOffset: 0,
  fdiFont: 30,
  subFont: 18,
  nameFont: 0,
  jawFont: 28,
  jawSubFont: 17,
  sideFont: 21,
  sideSubFont: 15,
  centerFont: 14,
  centerSubFont: 12,
  showNames: false,
  viewBox: '0 0 700 1020',
};

const f = (n: number) => Math.round(n * 100) / 100;

type Point = { x: number; y: number; angle: number };

/** نقطه‌ای روی قوس بیضوی در فاصلهٔ شعاعی offset از خط دندان‌ها */
function archPoint(cfg: ArchConfig, upper: boolean, cy: number, index: number, count: number, offset = 0): Point {
  const deg = 180 + ((index + 0.5) / count) * 180;
  const rad = (deg * Math.PI) / 180;
  const rx = cfg.rx + offset;
  const ry = cfg.ry + offset;
  return {
    x: cfg.cx + rx * Math.cos(rad),
    y: upper ? cy + ry * Math.sin(rad) : cy - ry * Math.sin(rad),
    angle: deg,
  };
}

/** زاویهٔ عمود بر قوس (به سمت بیرون دهان) برای چرخش شعاعی نام دندان */
function outwardNormalDeg(cfg: ArchConfig, upper: boolean, deg: number): number {
  const rad = (deg * Math.PI) / 180;
  const nx = Math.cos(rad) / cfg.rx;
  const ny = (upper ? Math.sin(rad) : -Math.sin(rad)) / cfg.ry;
  return (Math.atan2(ny, nx) * 180) / Math.PI;
}

/** نوار لثه پشت ریشهٔ دندان‌ها */
function GumBand({ cfg, upper, cy }: { cfg: ArchConfig; upper: boolean; cy: number }) {
  const inner = -cfg.baseH * 0.04;
  const outer = cfg.baseH * 0.58;
  const roX = cfg.rx + outer;
  const roY = cfg.ry + outer;
  const riX = cfg.rx + inner;
  const riY = cfg.ry + inner;
  const sweepOuter = upper ? 1 : 0;
  const sweepInner = upper ? 0 : 1;
  const d = [
    `M ${f(cfg.cx - roX)} ${f(cy)}`,
    `A ${f(roX)} ${f(roY)} 0 0 ${sweepOuter} ${f(cfg.cx + roX)} ${f(cy)}`,
    `L ${f(cfg.cx + riX)} ${f(cy)}`,
    `A ${f(riX)} ${f(riY)} 0 0 ${sweepInner} ${f(cfg.cx - riX)} ${f(cy)}`,
    'Z',
  ].join(' ');
  return (
    <path
      d={d}
      style={{
        fill: 'color-mix(in srgb, var(--primary) 11%, var(--surface))',
        stroke: 'color-mix(in srgb, var(--primary) 22%, transparent)',
      }}
      strokeWidth={1.2}
    />
  );
}

/* ==================== شکل آناتومیک دندان ==================== */

type ToothKind = 'incisor' | 'canine' | 'premolar' | 'molar';

function toothKind(tooth: number): ToothKind {
  const pos = tooth % 10;
  if (pos <= 2) return 'incisor';
  if (pos === 3) return 'canine';
  if (pos <= 5) return 'premolar';
  return 'molar';
}

type ToothShape = {
  kind: ToothKind;
  w: number;
  h: number;
  crown: string;
  root: string;
};

/**
 * مسیرهای SVG تاج و ریشه در مختصات محلی:
 * +y به سمت داخل دهان (سطح جونده) و −y به سمت بیرون (ریشه در لثه)
 */
function buildTooth(tooth: number, baseW: number, baseH: number): ToothShape {
  const kind = toothKind(tooth);
  const pos = tooth % 10;
  const primary = Math.floor(tooth / 10) >= 5;
  const scale = primary ? 0.9 : 1;
  const wf =
    kind === 'incisor' ? (pos === 1 ? 0.84 : 0.76) : kind === 'canine' ? 0.86 : kind === 'premolar' ? 0.92 : pos === 8 ? 0.88 : 1;
  const hf = kind === 'incisor' ? 1.02 : kind === 'canine' ? 1.06 : kind === 'premolar' ? 0.96 : 0.98;
  const w = baseW * wf * scale;
  const h = baseH * hf * scale;

  if (kind === 'incisor' || kind === 'canine') {
    const rw = w * 0.56;
    const shoulder = -h * 0.04;
    const rootTop = -h * 0.5;
    const rc = rw * 0.24;
    const root = [
      `M ${f(-rw / 2)} ${f(shoulder)}`,
      `L ${f(-rw / 2)} ${f(rootTop + rc)}`,
      `Q ${f(-rw / 2)} ${f(rootTop)} ${f(-rw / 2 + rc)} ${f(rootTop)}`,
      `L ${f(rw / 2 - rc)} ${f(rootTop)}`,
      `Q ${f(rw / 2)} ${f(rootTop)} ${f(rw / 2)} ${f(rootTop + rc)}`,
      `L ${f(rw / 2)} ${f(shoulder)}`,
      'Z',
    ].join(' ');

    let crown: string;
    if (kind === 'incisor') {
      const cr = w * 0.16;
      const edge = h * 0.5;
      crown = [
        `M ${f(-w / 2)} ${f(shoulder)}`,
        `L ${f(-w / 2)} ${f(edge - cr)}`,
        `Q ${f(-w / 2)} ${f(edge)} ${f(-w / 2 + cr)} ${f(edge)}`,
        `L ${f(w / 2 - cr)} ${f(edge)}`,
        `Q ${f(w / 2)} ${f(edge)} ${f(w / 2)} ${f(edge - cr)}`,
        `L ${f(w / 2)} ${f(shoulder)}`,
        'Z',
      ].join(' ');
    } else {
      crown = [
        `M ${f(-w / 2)} ${f(shoulder)}`,
        `L ${f(-w / 2)} ${f(h * 0.12)}`,
        `Q ${f(-w * 0.44)} ${f(h * 0.32)} 0 ${f(h * 0.52)}`,
        `Q ${f(w * 0.44)} ${f(h * 0.32)} ${f(w / 2)} ${f(h * 0.12)}`,
        `L ${f(w / 2)} ${f(shoulder)}`,
        'Z',
      ].join(' ');
    }
    return { kind, w, h, crown, root };
  }

  const cw = w;
  const top = -h * 0.16;
  const bottom = h * 0.5;
  const cr = cw * 0.3;
  const crown = [
    `M ${f(-cw / 2 + cr)} ${f(top)}`,
    `L ${f(cw / 2 - cr)} ${f(top)}`,
    `Q ${f(cw / 2)} ${f(top)} ${f(cw / 2)} ${f(top + cr)}`,
    `L ${f(cw / 2)} ${f(bottom - cr)}`,
    `Q ${f(cw / 2)} ${f(bottom)} ${f(cw / 2 - cr)} ${f(bottom)}`,
    `L ${f(-cw / 2 + cr)} ${f(bottom)}`,
    `Q ${f(-cw / 2)} ${f(bottom)} ${f(-cw / 2)} ${f(bottom - cr)}`,
    `L ${f(-cw / 2)} ${f(top + cr)}`,
    `Q ${f(-cw / 2)} ${f(top)} ${f(-cw / 2 + cr)} ${f(top)}`,
    'Z',
  ].join(' ');

  let root: string;
  if (kind === 'molar') {
    const rw = cw * 0.62;
    const rTop = -h * 0.5;
    const mid = -h * 0.33;
    root = [
      `M ${f(-rw / 2)} ${f(top + 2)}`,
      `C ${f(-rw / 2)} ${f(rTop + h * 0.13)} ${f(-rw * 0.44)} ${f(rTop)} ${f(-rw * 0.23)} ${f(rTop)}`,
      `C ${f(-rw * 0.11)} ${f(rTop)} ${f(-rw * 0.06)} ${f(mid + h * 0.05)} 0 ${f(mid)}`,
      `C ${f(rw * 0.06)} ${f(mid + h * 0.05)} ${f(rw * 0.11)} ${f(rTop)} ${f(rw * 0.23)} ${f(rTop)}`,
      `C ${f(rw * 0.44)} ${f(rTop)} ${f(rw / 2)} ${f(rTop + h * 0.13)} ${f(rw / 2)} ${f(top + 2)}`,
      'Z',
    ].join(' ');
  } else {
    const rw = cw * 0.54;
    const rTop = -h * 0.48;
    const rc = rw * 0.28;
    root = [
      `M ${f(-rw / 2)} ${f(top + 2)}`,
      `L ${f(-rw / 2)} ${f(rTop + rc)}`,
      `Q ${f(-rw / 2)} ${f(rTop)} ${f(-rw / 2 + rc)} ${f(rTop)}`,
      `L ${f(rw / 2 - rc)} ${f(rTop)}`,
      `Q ${f(rw / 2)} ${f(rTop)} ${f(rw / 2)} ${f(rTop + rc)}`,
      `L ${f(rw / 2)} ${f(top + 2)}`,
      'Z',
    ].join(' ');
  }
  return { kind, w, h, crown, root };
}

/** جزئیات سطح جونده و نشانهٔ وضعیت روی دندان */
function ToothDetails({ shape, condition }: { shape: ToothShape; condition: string }) {
  const { kind, w, h } = shape;
  const cond = TOOTH_CONDITIONS[condition] || TOOTH_CONDITIONS.HEALTHY;
  const items: React.ReactNode[] = [];

  // سطح جونده
  if (kind === 'incisor') {
    items.push(
      <line
        key="occl"
        x1={f(-w * 0.26)}
        y1={f(h * 0.36)}
        x2={f(w * 0.26)}
        y2={f(h * 0.36)}
        stroke={cond.color}
        strokeWidth={f(h * 0.07)}
        strokeLinecap="round"
        opacity={0.3}
      />,
    );
  } else if (kind === 'canine') {
    items.push(<circle key="occl" cx={0} cy={f(h * 0.26)} r={f(w * 0.13)} fill={cond.color} opacity={0.3} />);
  } else {
    const tableOpacity = condition === 'FILLED' ? 0.48 : 0.22;
    const th = h * (kind === 'molar' ? 0.34 : 0.3);
    const tw = w * (kind === 'molar' ? 0.62 : 0.5);
    const ty = h * 0.19;
    items.push(
      <rect
        key="table"
        x={f(-tw / 2)}
        y={f(ty - th / 2)}
        width={f(tw)}
        height={f(th)}
        rx={f(w * 0.13)}
        fill={cond.color}
        opacity={tableOpacity}
      />,
    );
    items.push(
      <line
        key="groove-v"
        x1={0}
        y1={f(ty - th * 0.36)}
        x2={0}
        y2={f(ty + th * 0.36)}
        stroke={cond.color}
        strokeWidth={1.2}
        opacity={0.42}
        strokeLinecap="round"
      />,
    );
    if (kind === 'molar') {
      items.push(
        <line
          key="groove-h"
          x1={f(-tw * 0.38)}
          y1={f(ty)}
          x2={f(tw * 0.38)}
          y2={f(ty)}
          stroke={cond.color}
          strokeWidth={1.1}
          opacity={0.38}
          strokeLinecap="round"
        />,
      );
    }
  }

  // نشانه‌های وضعیت
  if (condition === 'MISSING' || condition === 'EXTRACTED') {
    items.push(
      <g key="x" stroke={cond.color} strokeWidth={2.4} strokeLinecap="round" opacity={0.8}>
        <line x1={f(-w * 0.34)} y1={f(-h * 0.34)} x2={f(w * 0.34)} y2={f(h * 0.34)} />
        <line x1={f(-w * 0.34)} y1={f(h * 0.34)} x2={f(w * 0.34)} y2={f(-h * 0.34)} />
      </g>,
    );
  } else if (condition === 'ROOT_CANAL') {
    items.push(
      <line
        key="rc"
        x1={0}
        y1={f(-h * 0.4)}
        x2={0}
        y2={f(h * 0.1)}
        stroke={cond.color}
        strokeWidth={2.1}
        opacity={0.62}
        strokeLinecap="round"
      />,
    );
  } else if (condition === 'IMPLANT') {
    items.push(
      <line
        key="implant"
        x1={0}
        y1={f(-h * 0.42)}
        x2={0}
        y2={f(h * 0.04)}
        stroke={cond.color}
        strokeWidth={3}
        strokeDasharray="3 2.5"
        strokeLinecap="round"
        opacity={0.72}
      />,
    );
  } else if (condition === 'FRACTURED') {
    items.push(
      <polyline
        key="fx"
        points={`${f(-w * 0.34)},${f(h * 0.05)} ${f(-w * 0.12)},${f(h * 0.17)} ${f(w * 0.06)},${f(h * 0.03)} ${f(w * 0.3)},${f(h * 0.19)}`}
        fill="none"
        stroke={cond.color}
        strokeWidth={2}
        strokeLinejoin="round"
        opacity={0.78}
      />,
    );
  } else if (condition === 'CARIES') {
    items.push(<circle key="caries" cx={0} cy={f(h * 0.2)} r={f(w * 0.14)} fill={cond.color} opacity={0.55} />);
  } else if (condition === 'SEALANT') {
    items.push(<circle key="sealant" cx={0} cy={f(h * 0.2)} r={f(w * 0.09)} fill={cond.color} opacity={0.62} />);
  } else if (condition === 'CROWN') {
    items.push(
      <line
        key="crown-line"
        x1={f(-w * 0.36)}
        y1={f(-h * 0.06)}
        x2={f(w * 0.36)}
        y2={f(-h * 0.06)}
        stroke={cond.color}
        strokeWidth={2.2}
        opacity={0.6}
        strokeLinecap="round"
      />,
    );
  }

  return <>{items}</>;
}

/* ==================== نماد Palmer ==================== */

function PalmerGlyph({
  x,
  y,
  fontSize,
  color,
  tooth,
}: {
  x: number;
  y: number;
  fontSize: number;
  color: string;
  tooth: number;
}) {
  const info = palmerInfo(tooth);
  const s = fontSize * 0.56;
  const numW = fontSize * 0.6;
  const gap = fontSize * 0.14;
  const total = numW + gap + s;
  const left = x - total / 2;
  const x0 = info.after ? left + numW + gap : left;
  const y0 = y - s / 2;
  const numX = info.after ? left + numW / 2 : left + s + gap + numW / 2;

  let d = '';
  if (info.corner === 'br') {
    // ┘ گوشهٔ پایین-راست
    d = `M ${f(x0)} ${f(y0 + s)} L ${f(x0 + s)} ${f(y0 + s)} L ${f(x0 + s)} ${f(y0)}`;
  } else if (info.corner === 'bl') {
    // └ گوشهٔ پایین-چپ
    d = `M ${f(x0 + s)} ${f(y0 + s)} L ${f(x0)} ${f(y0 + s)} L ${f(x0)} ${f(y0)}`;
  } else if (info.corner === 'tl') {
    // ┌ گوشهٔ بالا-چپ
    d = `M ${f(x0 + s)} ${f(y0)} L ${f(x0)} ${f(y0)} L ${f(x0)} ${f(y0 + s)}`;
  } else {
    // ┐ گوشهٔ بالا-راست
    d = `M ${f(x0)} ${f(y0)} L ${f(x0 + s)} ${f(y0)} L ${f(x0 + s)} ${f(y0 + s)}`;
  }

  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={f(Math.max(1.2, fontSize * 0.1))}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x={f(numX)}
        y={f(y)}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={fontSize}
        fontWeight={600}
        fill={color}
        style={{ direction: 'ltr' }}
      >
        {info.text}
      </text>
    </g>
  );
}

/* ==================== دندان و قوس ==================== */

function ToothNode({
  cfg,
  cy,
  upper,
  index,
  count,
  tooth,
  record,
  selected,
  onSelect,
}: {
  cfg: ArchConfig;
  cy: number;
  upper: boolean;
  index: number;
  count: number;
  tooth: number;
  record?: ToothRecord;
  selected: boolean;
  onSelect: (t: number) => void;
}) {
  const center = archPoint(cfg, upper, cy, index, count);
  const fdiPoint = archPoint(cfg, upper, cy, index, count, cfg.fdiOffset);
  const uniPoint = archPoint(cfg, upper, cy, index, count, cfg.uniOffset);
  const palmerPoint = archPoint(cfg, upper, cy, index, count, cfg.palmerOffset);
  const namePoint = archPoint(cfg, upper, cy, index, count, cfg.nameOffset);

  // چرخش دندان: +y محلی همیشه به سمت مرکز دهان (سطح جونده) است
  const rot = upper ? center.angle - 270 : 90 - center.angle;

  const isLeftHalf = index < count / 2;
  let nameRot = outwardNormalDeg(cfg, upper, center.angle) + (isLeftHalf ? 180 : 0);
  nameRot = ((((nameRot + 180) % 360) + 360) % 360) - 180;

  const condition = record?.condition || 'HEALTHY';
  const cond = TOOTH_CONDITIONS[condition] || TOOTH_CONDITIONS.HEALTHY;
  const isHealthy = condition === 'HEALTHY';
  const dimmed = condition === 'MISSING' || condition === 'EXTRACTED';
  const shape = buildTooth(tooth, cfg.baseW, cfg.baseH);
  const { w, h } = shape;
  const name = toothName(tooth);

  return (
    <g>
      <g
        transform={`translate(${f(center.x)} ${f(center.y)}) rotate(${f(rot)})`}
        className="cursor-pointer"
        role="button"
        aria-label={`دندان ${tooth} — ${name}`}
        onClick={() => onSelect(tooth)}
        opacity={dimmed ? 0.72 : 1}
      >
        <title>{`دندان ${tooth} — ${name} (FDI ${tooth} · Universal ${universalNumber(tooth)} · Palmer ${palmerText(tooth)})`}</title>

        {/* ناحیهٔ لمس بزرگ‌تر */}
        <rect x={f(-w / 2 - 5)} y={f(-h / 2 - 4)} width={f(w + 10)} height={f(h + 8)} fill="transparent" />

        {selected && (
          <ellipse
            cx={0}
            cy={0}
            rx={f(w * 0.8)}
            ry={f(h * 0.64)}
            fill="color-mix(in srgb, var(--primary) 15%, transparent)"
            stroke="var(--primary)"
            strokeWidth={1.6}
            strokeDasharray="4 3"
          />
        )}

        {/* ریشه */}
        <path
          d={shape.root}
          fill={`color-mix(in srgb, ${cond.color} 16%, var(--surface))`}
          stroke={cond.color}
          strokeOpacity={0.65}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
        {/* تاج */}
        <path
          d={shape.crown}
          fill={cond.bg}
          stroke={selected ? 'var(--primary)' : cond.color}
          strokeWidth={selected ? 3.2 : 1.6}
          strokeLinejoin="round"
        />
        <ToothDetails shape={shape} condition={condition} />
      </g>

      {/* شمارهٔ FDI */}
      <text
        x={f(fdiPoint.x)}
        y={f(fdiPoint.y)}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={cfg.fdiFont}
        fontWeight={800}
        fill={isHealthy ? 'var(--text)' : cond.color}
        style={{ direction: 'ltr', pointerEvents: 'none' }}
      >
        {tooth}
      </text>

      {/* شمارهٔ Universal */}
      <text
        x={f(uniPoint.x)}
        y={f(uniPoint.y)}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={cfg.subFont}
        fontWeight={600}
        fill="var(--muted)"
        style={{ direction: 'ltr', pointerEvents: 'none' }}
      >
        {`U${universalNumber(tooth)}`}
      </text>

      {/* نماد Palmer */}
      <g style={{ pointerEvents: 'none' }}>
        <PalmerGlyph x={palmerPoint.x} y={palmerPoint.y} fontSize={cfg.subFont} color="var(--muted)" tooth={tooth} />
      </g>

      {/* نام دندان (فقط نسخهٔ کامل) */}
      {cfg.showNames && (
        <text
          x={f(namePoint.x)}
          y={f(namePoint.y)}
          transform={`rotate(${f(nameRot)} ${f(namePoint.x)} ${f(namePoint.y)})`}
          textAnchor={isLeftHalf ? 'end' : 'start'}
          dominantBaseline="central"
          fontSize={cfg.nameFont}
          fontWeight={500}
          fill="var(--muted)"
          style={{ direction: 'ltr', pointerEvents: 'none' }}
        >
          {chartName(tooth)}
        </text>
      )}
    </g>
  );
}

function ArchChart({
  variant,
  dentition,
  records,
  selected,
  onSelect,
}: {
  variant: 'desktop' | 'mobile';
  dentition: Dentition;
  records: Record<number, ToothRecord>;
  selected: number | null;
  onSelect: (t: number) => void;
}) {
  const cfg = variant === 'desktop' ? DESKTOP_CFG : MOBILE_CFG;
  const seq = SEQUENCES[dentition];
  const gapY = (cfg.upperCy + cfg.lowerCy) / 2;
  const sideX = cfg.rx * 0.72;

  const renderArch = (upper: boolean) => {
    const list = upper ? seq.upper : seq.lower;
    const cy = upper ? cfg.upperCy : cfg.lowerCy;
    return (
      <g>
        <GumBand cfg={cfg} upper={upper} cy={cy} />
        {list.map((tooth, i) => (
          <ToothNode
            key={tooth}
            cfg={cfg}
            cy={cy}
            upper={upper}
            index={i}
            count={list.length}
            tooth={tooth}
            record={records[tooth]}
            selected={selected === tooth}
            onSelect={onSelect}
          />
        ))}
      </g>
    );
  };

  return (
    <svg
      viewBox={cfg.viewBox}
      className="odontogram-svg w-full select-none"
      role="img"
      aria-label={`نمودار دندان‌های ${dentition === 'PERMANENT' ? 'دائمی' : 'شیری'}`}
    >
      {renderArch(true)}

      {/* برچسب فک بالا */}
      <text
        x={cfg.cx}
        y={f(cfg.upperCy - cfg.ry * 0.45)}
        textAnchor="middle"
        fontSize={cfg.jawFont}
        fontWeight={800}
        fill="var(--primary)"
      >
        فک بالا
      </text>
      <text
        x={cfg.cx}
        y={f(cfg.upperCy - cfg.ry * 0.45 + cfg.jawFont * 1.08)}
        textAnchor="middle"
        fontSize={cfg.jawSubFont}
        fill="var(--muted)"
        style={{ direction: 'ltr' }}
      >
        Upper Jaw
      </text>

      {/* سمت راست و چپ بیمار */}
      <text x={f(cfg.cx - sideX)} y={f(gapY - 4)} textAnchor="middle" fontSize={cfg.sideFont} fontWeight={700} fill="var(--muted)">
        راست بیمار
      </text>
      <text
        x={f(cfg.cx - sideX)}
        y={f(gapY + cfg.sideSubFont + 5)}
        textAnchor="middle"
        fontSize={cfg.sideSubFont}
        fill="var(--muted)"
        style={{ direction: 'ltr' }}
      >
        Right
      </text>
      <text x={f(cfg.cx + sideX)} y={f(gapY - 4)} textAnchor="middle" fontSize={cfg.sideFont} fontWeight={700} fill="var(--muted)">
        چپ بیمار
      </text>
      <text
        x={f(cfg.cx + sideX)}
        y={f(gapY + cfg.sideSubFont + 5)}
        textAnchor="middle"
        fontSize={cfg.sideSubFont}
        fill="var(--muted)"
        style={{ direction: 'ltr' }}
      >
        Left
      </text>

      {/* مرکز: نوع شماره‌گذاری */}
      <text
        x={cfg.cx}
        y={f(gapY - 4)}
        textAnchor="middle"
        fontSize={cfg.centerFont}
        fontWeight={700}
        fill="var(--muted)"
        style={{ direction: 'ltr' }}
      >
        FDI · Universal · Palmer
      </text>
      <text x={cfg.cx} y={f(gapY + cfg.centerSubFont + 6)} textAnchor="middle" fontSize={cfg.centerSubFont} fill="var(--muted)">
        نمای روبه‌روی بیمار
      </text>

      {renderArch(false)}

      {/* برچسب فک پایین */}
      <text
        x={cfg.cx}
        y={f(cfg.lowerCy + cfg.ry * 0.45)}
        textAnchor="middle"
        fontSize={cfg.jawFont}
        fontWeight={800}
        fill="var(--primary)"
      >
        فک پایین
      </text>
      <text
        x={cfg.cx}
        y={f(cfg.lowerCy + cfg.ry * 0.45 + cfg.jawFont * 1.08)}
        textAnchor="middle"
        fontSize={cfg.jawSubFont}
        fill="var(--muted)"
        style={{ direction: 'ltr' }}
      >
        Lower Jaw
      </text>
    </svg>
  );
}

/* ==================== کامپوننت اصلی ==================== */

export function Odontogram({
  teeth,
  selected,
  onSelect,
}: {
  teeth: ToothRecord[];
  selected: number | null;
  onSelect: (t: number) => void;
}) {
  const [dentition, setDentition] = useState<Dentition>('PERMANENT');
  const records = useMemo(() => {
    const map: Record<number, ToothRecord> = {};
    teeth.forEach((t) => (map[t.toothNumber] = t));
    return map;
  }, [teeth]);

  const legend = Object.entries(TOOTH_CONDITIONS);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="no-print flex w-full gap-1 rounded-lg p-1 sm:w-auto"
          style={{ background: 'color-mix(in srgb, var(--border) 45%, transparent)' }}
        >
          {(
            [
              ['PERMANENT', 'دائمی'],
              ['PRIMARY', 'شیری'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setDentition(id)}
              className="flex-1 rounded-md px-3 py-1.5 text-[11px] font-bold transition sm:flex-none"
              style={
                dentition === id
                  ? { background: 'var(--surface)', color: 'var(--primary)', boxShadow: '0 1px 2px rgba(0,0,0,.06)' }
                  : { color: 'var(--muted)' }
              }
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
          FDI · Universal · Palmer — {dentition === 'PERMANENT' ? '۳۲ دندان دائمی' : '۲۰ دندان شیری'}
        </span>
      </div>

      {/* نسخهٔ کامل (وب، تبلت و چاپ) */}
      <div className="hidden sm:block">
        <ArchChart variant="desktop" dentition={dentition} records={records} selected={selected} onSelect={onSelect} />
      </div>

      {/* نسخهٔ فشردهٔ موبایل */}
      <div className="sm:hidden">
        <ArchChart variant="mobile" dentition={dentition} records={records} selected={selected} onSelect={onSelect} />
      </div>

      <div className="text-center text-[10px]" style={{ color: 'var(--muted)' }}>
        سمت راست تصویر، سمت راست بیمار است · برای ثبت وضعیت، روی دندان بزنید
      </div>

      {/* راهنمای شماره‌گذاری */}
      <div
        className="grid grid-cols-1 gap-1 rounded-xl px-2.5 py-2 text-[10.5px] leading-5 sm:grid-cols-3"
        style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)', color: 'var(--muted)' }}
      >
        <div>
          <b style={{ color: 'var(--text)' }}>FDI</b> — شمارهٔ دو رقمی استاندارد (ربع + موقعیت)
        </div>
        <div>
          <b style={{ color: 'var(--text)' }}>Universal (U)</b> — ۱ تا ۳۲ دائمی، A تا T شیری
        </div>
        <div>
          <b style={{ color: 'var(--text)' }}>Palmer</b> — ۱ تا ۸ (یا A تا E) در هر ربع با نماد ربع
        </div>
      </div>

      {/* راهنمای وضعیت */}
      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
        {legend.map(([key, v]) => (
          <span key={key} className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
            <span className="inline-block h-3 w-3 rounded" style={{ background: v.bg, border: `1px solid ${v.color}55` }} />
            {v.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ==================== پنل جزئیات دندان ==================== */

export function ToothDetailPanel({
  tooth,
  record,
  canEdit,
  onSave,
  saving,
}: {
  tooth: number;
  record?: ToothRecord;
  canEdit: boolean;
  onSave: (condition: string, surfaces: Record<string, string>) => void;
  saving: boolean;
}) {
  const keys = surfaceKeys(tooth);
  const [condition, setCondition] = useState(record?.condition || 'HEALTHY');
  const [surfaces, setSurfaces] = useState<Record<string, string>>(() => ({
    ...(record?.surfaces || {}),
  }));
  const [scope, setScope] = useState<'tooth' | 'surfaces'>('tooth');

  React.useEffect(() => {
    setCondition(record?.condition || 'HEALTHY');
    setSurfaces({ ...(record?.surfaces || {}) });
    setScope('tooth');
  }, [tooth, record]);

  const surfaceList = [
    ['O', 'جویدنی (Occlusal)'],
    ['M', 'میانی (Mesial)'],
    ['D', 'دوری (Distal)'],
    ['B', 'گونه‌ای (Buccal)'],
    ['L', 'زبانی/کامی (Lingual)'],
  ] as const;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-extrabold">
            دندان {faNumber(tooth)} — {toothName(tooth)}
          </div>
          <div className="text-[11px] leading-5" style={{ color: 'var(--muted)' }}>
            {Math.floor(tooth / 10) >= 5 ? 'دندان شیری' : 'دندان دائمی'} · FDI {tooth} · Universal {universalNumber(tooth)} · Palmer{' '}
            {palmerText(tooth)}
            <br />
            وضعیت فعلی: {TOOTH_CONDITIONS[record?.condition || 'HEALTHY']?.label}
          </div>
        </div>
        {!canEdit && (
          <span className="shrink-0 text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
            فقط مشاهده
          </span>
        )}
      </div>

      {canEdit && (
        <>
          <div className="flex gap-1 rounded-lg p-1" style={{ background: 'color-mix(in srgb, var(--border) 45%, transparent)' }}>
            {(
              [
                ['tooth', 'کل دندان'],
                ['surfaces', 'سطوح پنج‌گانه'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setScope(id)}
                className="flex-1 rounded-md py-1.5 text-[11px] font-bold"
                style={scope === id ? { background: 'var(--surface)', color: 'var(--primary)' } : { color: 'var(--muted)' }}
              >
                {label}
              </button>
            ))}
          </div>

          {scope === 'tooth' ? (
            <div className="grid grid-cols-3 gap-1.5">
              {Object.entries(TOOTH_CONDITIONS).map(([key, v]) => (
                <button
                  key={key}
                  onClick={() => setCondition(key)}
                  className="rounded-lg border px-2 py-1.5 text-[11px] font-bold transition"
                  style={
                    condition === key
                      ? { borderColor: v.color, background: v.bg, color: v.color, boxShadow: '0 0 0 2px var(--ring)' }
                      : { borderColor: 'var(--border)', color: 'var(--muted)' }
                  }
                >
                  {v.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {surfaceList.map(([k, label]) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 text-[10px] font-bold sm:w-32 sm:text-[11px]" style={{ color: 'var(--muted)' }}>
                    {label}
                  </span>
                  <select
                    className="input !py-1.5 !text-xs"
                    value={surfaces[k] || 'HEALTHY'}
                    onChange={(e) => setSurfaces({ ...surfaces, [k]: e.target.value })}
                  >
                    {Object.entries(TOOTH_CONDITIONS)
                      .filter(([ck]) => ['HEALTHY', 'CARIES', 'FILLED', 'CROWN', 'MISSING', 'IMPLANT', 'SEALANT'].includes(ck))
                      .map(([ck, cv]) => (
                        <option key={ck} value={ck}>
                          {cv.label}
                        </option>
                      ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          <button className="btn btn-primary w-full" disabled={saving} onClick={() => onSave(condition, surfaces)}>
            {saving ? 'در حال ذخیره…' : 'ثبت وضعیت دندان'}
          </button>
        </>
      )}
    </div>
  );
}

function faNumber(n: number) {
  return n.toLocaleString('fa-IR');
}
