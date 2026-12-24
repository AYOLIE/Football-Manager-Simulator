import React from 'react';
import type { Country } from '../types';

export function formatCountryOptionLabel(country: Country): string {
  return `${country.code} – ${country.name}`;
}

type FlagSpec =
  | { kind: 'h3'; c: [string, string, string] }
  | { kind: 'v3'; c: [string, string, string] }
  | { kind: 'h2'; c: [string, string] }
  | { kind: 'v2'; c: [string, string] }
  | { kind: 'cross'; bg: string; fg: string; outline?: string; offsetX?: number }
  | { kind: 'saltire'; bg: string; fg: string }
  | { kind: 'swiss' }
  | { kind: 'circle'; bg: string; fg: string }
  | { kind: 'br' }
  | { kind: 'us' }
  | { kind: 'ar' }
  | { kind: 'th' }
  | { kind: 'za' }
  | { kind: 'wa' }
  | { kind: 'tr' }
  | { kind: 'kr' }
  | { kind: 'gr' }
  | { kind: 'cz' }
  | { kind: 'cl' }
  | { kind: 'au' }
  | { kind: 'jm' }
  | { kind: 'ca' }
  | { kind: 'uy' }
  | { kind: 'ma' }
  | { kind: 'gh' }
  | { kind: 'sn' }
  | { kind: 'cm' }
  | { kind: 'cr' }
  | { kind: 'sa' }
  | { kind: 'tn' }
  | { kind: 'nz' }
  | { kind: 'dz' }
  | { kind: 'il_fallback'; label: string };

const COUNTRY_CODE_ALIASES: Record<string, string> = {
  GER: 'DE',
  DEU: 'DE',
  AUT: 'AT',
  SUI: 'CH',
  ENG: 'EN',
  GBR: 'EN',
  GB: 'EN',
  UK: 'EN',
  SCO: 'SC',
  WAL: 'WA',
  IRL: 'IE',
  ESP: 'ES',
  ITA: 'IT',
  FRA: 'FR',
  NED: 'NL',
  NLD: 'NL',
  POR: 'PT',
  PRT: 'PT',
  BEL: 'BE',
  DEN: 'DK',
  SWE: 'SE',
  NOR: 'NO',
  FIN: 'FI',
  ISL: 'IS',
  POL: 'PL',
  CZE: 'CZ',
  SVK: 'SK',
  CRO: 'HR',
  SRB: 'RS',
  SVN: 'SI',
  UKR: 'UA',
  TUR: 'TR',
  GRE: 'GR',
  HUN: 'HU',
  ROU: 'RO',
  BUL: 'BG',
  BRA: 'BR',
  ARG: 'AR',
  URU: 'UY',
  COL: 'CO',
  CHI: 'CL',
  ECU: 'EC',
  PAR: 'PY',
  PER: 'PE',
  CIV: 'CI',
  SEN: 'SN',
  NGA: 'NG',
  GHA: 'GH',
  CMR: 'CM',
  MLI: 'ML',
  GUI: 'GN',
  MAR: 'MA',
  EGY: 'EG',
  ALG: 'DZ',
  TUN: 'TN',
  RSA: 'ZA',
  JPN: 'JP',
  KOR: 'KR',
  THA: 'TH',
  AUS: 'AU',
  IRN: 'IR',
  KSA: 'SA',
  UZB: 'UZ',
  IDN: 'ID',
  USA: 'US',
  MEX: 'MX',
  CAN: 'CA',
  CRC: 'CR',
  JAM: 'JM',
  NZL: 'NZ',
};

export function normalizeCountryFlagCode(code?: string | null): string {
  const clean = String(code ?? '').trim().toUpperCase();
  if (!clean) return '';
  return COUNTRY_CODE_ALIASES[clean] ?? clean;
}

export function hasDedicatedSvgFlag(code?: string | null): boolean {
  const norm = normalizeCountryFlagCode(code);
  return Boolean(norm && FLAG_SPECS[norm]);
}

const FLAG_SPECS: Record<string, FlagSpec> = {
  DE: { kind: 'h3', c: ['#111111', '#dd0000', '#ffce00'] },
  AT: { kind: 'h3', c: ['#ed2939', '#ffffff', '#ed2939'] },
  CH: { kind: 'swiss' },
  EN: { kind: 'cross', bg: '#ffffff', fg: '#ce1124' },
  SC: { kind: 'saltire', bg: '#005eb8', fg: '#ffffff' },
  WA: { kind: 'wa' },
  IE: { kind: 'v3', c: ['#169b62', '#ffffff', '#ff883e'] },
  ES: { kind: 'h3', c: ['#aa151b', '#f1bf00', '#aa151b'] },
  IT: { kind: 'v3', c: ['#009246', '#ffffff', '#ce2b37'] },
  FR: { kind: 'v3', c: ['#0055a4', '#ffffff', '#ef4135'] },
  NL: { kind: 'h3', c: ['#ae1c28', '#ffffff', '#21468b'] },
  PT: { kind: 'v2', c: ['#006600', '#ff0000'] },
  BE: { kind: 'v3', c: ['#111111', '#fae042', '#ed2939'] },
  DK: { kind: 'cross', bg: '#c60c30', fg: '#ffffff', offsetX: 8 },
  SE: { kind: 'cross', bg: '#006aa7', fg: '#fecc00', offsetX: 8 },
  NO: { kind: 'cross', bg: '#ba0c2f', fg: '#00205b', outline: '#ffffff', offsetX: 8 },
  FI: { kind: 'cross', bg: '#ffffff', fg: '#003580', offsetX: 8 },
  IS: { kind: 'cross', bg: '#02529c', fg: '#dc1e35', outline: '#ffffff', offsetX: 8 },
  PL: { kind: 'h2', c: ['#ffffff', '#dc143c'] },
  CZ: { kind: 'cz' },
  SK: { kind: 'h3', c: ['#ffffff', '#0b4ea2', '#ee1c25'] },
  HR: { kind: 'h3', c: ['#ff0000', '#ffffff', '#171796'] },
  RS: { kind: 'h3', c: ['#c6363c', '#0c4076', '#ffffff'] },
  SI: { kind: 'h3', c: ['#ffffff', '#005da4', '#ed1c24'] },
  UA: { kind: 'h2', c: ['#0057b7', '#ffd700'] },
  TR: { kind: 'tr' },
  GR: { kind: 'gr' },
  HU: { kind: 'h3', c: ['#ce2939', '#ffffff', '#477050'] },
  RO: { kind: 'v3', c: ['#002b7f', '#fcd116', '#ce1126'] },
  BG: { kind: 'h3', c: ['#ffffff', '#00966e', '#d62612'] },

  BR: { kind: 'br' },
  AR: { kind: 'ar' },
  UY: { kind: 'uy' },
  CO: { kind: 'h3', c: ['#fcd116', '#003893', '#ce1126'] },
  CL: { kind: 'cl' },
  EC: { kind: 'h3', c: ['#ffdd00', '#034ea2', '#ed1c24'] },
  PY: { kind: 'h3', c: ['#d52b1e', '#ffffff', '#0038a8'] },
  PE: { kind: 'v3', c: ['#d91023', '#ffffff', '#d91023'] },

  CI: { kind: 'v3', c: ['#f77f00', '#ffffff', '#009e60'] },
  SN: { kind: 'sn' },
  NG: { kind: 'v3', c: ['#008751', '#ffffff', '#008751'] },
  GH: { kind: 'gh' },
  CM: { kind: 'cm' },
  ML: { kind: 'v3', c: ['#14b53a', '#fcd116', '#ce1126'] },
  GN: { kind: 'v3', c: ['#ce1126', '#fcd116', '#009460'] },
  MA: { kind: 'ma' },
  EG: { kind: 'h3', c: ['#ce1126', '#ffffff', '#111111'] },
  DZ: { kind: 'dz' },
  TN: { kind: 'tn' },
  ZA: { kind: 'za' },

  JP: { kind: 'circle', bg: '#ffffff', fg: '#bc002d' },
  KR: { kind: 'kr' },
  TH: { kind: 'th' },
  AU: { kind: 'au' },
  IR: { kind: 'h3', c: ['#239f40', '#ffffff', '#da0000'] },
  SA: { kind: 'sa' },
  UZ: { kind: 'h3', c: ['#0099b5', '#ffffff', '#1eb53a'] },
  ID: { kind: 'h2', c: ['#ce1126', '#ffffff'] },

  US: { kind: 'us' },
  MX: { kind: 'v3', c: ['#006847', '#ffffff', '#ce1126'] },
  CA: { kind: 'ca' },
  CR: { kind: 'cr' },
  JM: { kind: 'jm' },
  NZ: { kind: 'nz' },
};

function renderFlagBody(code: string): React.ReactNode {
  const norm = normalizeCountryFlagCode(code);
  const spec = FLAG_SPECS[norm];
  if (!spec) {
    const label = (norm || '--').slice(0, 3);
    const palette = ['#52525b', '#3f6212', '#1d4ed8', '#92400e', '#0f766e', '#7f1d1d'];
    const accent = palette[hashText(label) % palette.length];
    return (
      <>
        <rect width="24" height="16" fill="#18181b" />
        <rect x="0" y="0" width="3.5" height="16" fill={accent} />
        <rect x="0.5" y="0.5" width="23" height="15" fill="none" stroke="#3f3f46" strokeWidth="0.7" />
        <text
          x="13.5"
          y="10.8"
          textAnchor="middle"
          fontSize={label.length >= 3 ? '5.8' : '7'}
          fontWeight="700"
          fill="#d4d4d8"
          fontFamily="monospace"
        >
          {label}
        </text>
      </>
    );
  }

  switch (spec.kind) {
    case 'h3':
      return (
        <>
          <rect y="0" width="24" height="5.4" fill={spec.c[0]} />
          <rect y="5.3" width="24" height="5.4" fill={spec.c[1]} />
          <rect y="10.6" width="24" height="5.4" fill={spec.c[2]} />
        </>
      );
    case 'v3':
      return (
        <>
          <rect x="0" width="8.1" height="16" fill={spec.c[0]} />
          <rect x="8" width="8.1" height="16" fill={spec.c[1]} />
          <rect x="16" width="8" height="16" fill={spec.c[2]} />
        </>
      );
    case 'h2':
      return (
        <>
          <rect y="0" width="24" height="8" fill={spec.c[0]} />
          <rect y="8" width="24" height="8" fill={spec.c[1]} />
        </>
      );
    case 'v2':
      return (
        <>
          <rect x="0" width="10" height="16" fill={spec.c[0]} />
          <rect x="10" width="14" height="16" fill={spec.c[1]} />
        </>
      );
    case 'cross': {
      const cx = spec.offsetX ?? 12;
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          {spec.outline && (
            <>
              <rect x={cx - 2.6} width="5.2" height="16" fill={spec.outline} />
              <rect y="5.4" width="24" height="5.2" fill={spec.outline} />
            </>
          )}
          <rect x={cx - 1.5} width="3" height="16" fill={spec.fg} />
          <rect y="6.5" width="24" height="3" fill={spec.fg} />
        </>
      );
    }
    case 'saltire':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          <path d="M0 0 L24 16 M24 0 L0 16" stroke={spec.fg} strokeWidth="3.2" />
        </>
      );
    case 'swiss':
      return (
        <>
          <rect width="24" height="16" fill="#d52b1e" />
          <rect x="10.2" y="3.5" width="3.6" height="9" fill="#ffffff" />
          <rect x="7.5" y="6.2" width="9" height="3.6" fill="#ffffff" />
        </>
      );
    case 'circle':
      return (
        <>
          <rect width="24" height="16" fill={spec.bg} />
          <circle cx="12" cy="8" r="4.3" fill={spec.fg} />
        </>
      );
    case 'br':
      return (
        <>
          <rect width="24" height="16" fill="#009c3b" />
          <polygon points="12,2 21.5,8 12,14 2.5,8" fill="#ffdf00" />
          <circle cx="12" cy="8" r="3.4" fill="#002776" />
          <path d="M8.8 7.6 Q12 6.8 15.2 8.8" stroke="#ffffff" strokeWidth="0.7" fill="none" />
        </>
      );
    case 'ar':
      return (
        <>
          <rect y="0" width="24" height="5.4" fill="#74acdf" />
          <rect y="5.3" width="24" height="5.4" fill="#ffffff" />
          <rect y="10.6" width="24" height="5.4" fill="#74acdf" />
          <circle cx="12" cy="8" r="1.9" fill="#f6b40e" />
        </>
      );
    case 'th':
      return (
        <>
          <rect y="0" width="24" height="16" fill="#a51931" />
          <rect y="2.6" width="24" height="10.8" fill="#f4f5f8" />
          <rect y="5.2" width="24" height="5.6" fill="#2d2a4a" />
        </>
      );
    case 'us':
      return (
        <>
          <rect width="24" height="16" fill="#b22234" />
          {[2.2, 5.4, 8.6, 11.8].map((y) => (
            <rect key={y} y={y} width="24" height="1.6" fill="#ffffff" />
          ))}
          <rect width="10.5" height="8.6" fill="#3c3b6e" />
          <circle cx="3" cy="2.6" r="0.7" fill="#fff" />
          <circle cx="6.2" cy="2.6" r="0.7" fill="#fff" />
          <circle cx="4.6" cy="5.2" r="0.7" fill="#fff" />
          <circle cx="8" cy="5.2" r="0.7" fill="#fff" />
        </>
      );
    case 'wa':
      return (
        <>
          <rect y="0" width="24" height="8" fill="#ffffff" />
          <rect y="8" width="24" height="8" fill="#00ab39" />
          <path d="M7 10.5 L10 6 L13.5 7 L16.5 5.5 L15.5 9.5 L17 11.5 L11 12 Z" fill="#d30731" />
        </>
      );
    case 'tr':
      return (
        <>
          <rect width="24" height="16" fill="#e30a17" />
          <circle cx="10.5" cy="8" r="3.6" fill="#ffffff" />
          <circle cx="11.6" cy="8" r="2.9" fill="#e30a17" />
          <circle cx="15.2" cy="8" r="1.2" fill="#ffffff" />
        </>
      );
    case 'kr':
      return (
        <>
          <rect width="24" height="16" fill="#ffffff" />
          <path d="M8.5 8 A3.5 3.5 0 0 1 15.5 8 Z" fill="#cd2e3a" />
          <path d="M8.5 8 A3.5 3.5 0 0 0 15.5 8 Z" fill="#0047a0" />
          <path d="M4 3.5 L6.5 2 M17.5 2 L20 3.5 M4 12.5 L6.5 14 M17.5 14 L20 12.5" stroke="#111" strokeWidth="1" />
        </>
      );
    case 'gr':
      return (
        <>
          <rect width="24" height="16" fill="#0d5eaf" />
          {[2.2, 5.4, 8.6, 11.8].map((y) => (
            <rect key={y} y={y} width="24" height="1.7" fill="#ffffff" />
          ))}
          <rect width="9" height="8.5" fill="#0d5eaf" />
          <rect x="3.5" width="2" height="8.5" fill="#ffffff" />
          <rect y="3.3" width="9" height="2" fill="#ffffff" />
        </>
      );
    case 'cz':
      return (
        <>
          <rect y="0" width="24" height="8" fill="#ffffff" />
          <rect y="8" width="24" height="8" fill="#d7141a" />
          <polygon points="0,0 11,8 0,16" fill="#11457e" />
        </>
      );
    case 'cl':
      return (
        <>
          <rect y="0" width="24" height="8" fill="#ffffff" />
          <rect y="8" width="24" height="8" fill="#d52b1e" />
          <rect width="8" height="8" fill="#0039a6" />
          <circle cx="4" cy="4" r="1.4" fill="#ffffff" />
        </>
      );
    case 'au':
      return (
        <>
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0 L10 7 M10 0 L0 7" stroke="#ffffff" strokeWidth="1.4" />
          <rect x="4.2" width="1.6" height="7" fill="#c8102e" />
          <rect y="2.7" width="10" height="1.6" fill="#c8102e" />
          <circle cx="17.5" cy="5" r="1" fill="#ffffff" />
          <circle cx="19.5" cy="9" r="0.9" fill="#ffffff" />
          <circle cx="16.5" cy="11.5" r="1.1" fill="#ffffff" />
          <circle cx="6.5" cy="12" r="1.2" fill="#ffffff" />
        </>
      );
    case 'jm':
      return (
        <>
          <rect width="24" height="16" fill="#009b3a" />
          <polygon points="0,0 12,8 0,16" fill="#111111" />
          <polygon points="24,0 12,8 24,16" fill="#111111" />
          <path d="M0 0 L24 16 M24 0 L0 16" stroke="#fed100" strokeWidth="2.6" />
        </>
      );
    case 'ca':
      return (
        <>
          <rect x="0" width="6" height="16" fill="#ff0000" />
          <rect x="6" width="12" height="16" fill="#ffffff" />
          <rect x="18" width="6" height="16" fill="#ff0000" />
          <polygon points="12,3.5 13.5,7 15.8,6.8 14,9 14.5,11.5 12,10.2 9.5,11.5 10,9 8.2,6.8 10.5,7" fill="#ff0000" />
        </>
      );
    case 'uy':
      return (
        <>
          <rect width="24" height="16" fill="#ffffff" />
          {[2.2, 5.5, 8.8, 12.1].map((y) => (
            <rect key={y} y={y} width="24" height="1.6" fill="#0038a8" />
          ))}
          <rect width="8.5" height="8" fill="#ffffff" />
          <circle cx="4.2" cy="4" r="2.2" fill="#fcd116" />
        </>
      );
    case 'ma':
      return (
        <>
          <rect width="24" height="16" fill="#c1272d" />
          <polygon points="12,4 13.2,7.5 16.5,7.5 13.8,9.5 14.8,12.5 12,10.5 9.2,12.5 10.2,9.5 7.5,7.5 10.8,7.5" fill="none" stroke="#006233" strokeWidth="1" />
        </>
      );
    case 'gh':
      return (
        <>
          <rect y="0" width="24" height="5.4" fill="#ce1126" />
          <rect y="5.3" width="24" height="5.4" fill="#fcd116" />
          <rect y="10.6" width="24" height="5.4" fill="#006b3f" />
          <circle cx="12" cy="8" r="1.8" fill="#111111" />
        </>
      );
    case 'sn':
      return (
        <>
          <rect x="0" width="8.1" height="16" fill="#00853f" />
          <rect x="8" width="8.1" height="16" fill="#fdef42" />
          <rect x="16" width="8" height="16" fill="#e31b23" />
          <circle cx="12" cy="8" r="1.7" fill="#00853f" />
        </>
      );
    case 'cm':
      return (
        <>
          <rect x="0" width="8.1" height="16" fill="#007a5e" />
          <rect x="8" width="8.1" height="16" fill="#ce1126" />
          <rect x="16" width="8" height="16" fill="#fcd116" />
          <circle cx="12" cy="8" r="1.6" fill="#fcd116" />
        </>
      );
    case 'cr':
      return (
        <>
          <rect y="0" width="24" height="16" fill="#002b7f" />
          <rect y="2.8" width="24" height="10.4" fill="#ffffff" />
          <rect y="5.4" width="24" height="5.2" fill="#ce1126" />
        </>
      );
    case 'sa':
      return (
        <>
          <rect width="24" height="16" fill="#006c35" />
          <rect x="5" y="6.2" width="14" height="1.5" rx="0.7" fill="#ffffff" />
          <rect x="6" y="9.8" width="12" height="1" rx="0.5" fill="#ffffff" />
        </>
      );
    case 'tn':
      return (
        <>
          <rect width="24" height="16" fill="#e70013" />
          <circle cx="12" cy="8" r="4.4" fill="#ffffff" />
          <circle cx="12.2" cy="8" r="2.6" fill="#e70013" />
          <circle cx="13.0" cy="8" r="2.1" fill="#ffffff" />
          <circle cx="13.5" cy="8" r="0.95" fill="#e70013" />
        </>
      );
    case 'dz':
      return (
        <>
          <rect x="0" width="12" height="16" fill="#006233" />
          <rect x="12" width="12" height="16" fill="#ffffff" />
          <circle cx="12" cy="8" r="3.6" fill="#d21034" />
          <circle cx="13.1" cy="8" r="2.8" fill="#ffffff" />
          <circle cx="13.7" cy="8" r="0.95" fill="#d21034" />
        </>
      );
    case 'nz':
      return (
        <>
          <rect width="24" height="16" fill="#00247d" />
          <path d="M0 0 L10 7 M10 0 L0 7" stroke="#ffffff" strokeWidth="1.4" />
          <rect x="4.2" width="1.6" height="7" fill="#cc142b" />
          <rect y="2.7" width="10" height="1.6" fill="#cc142b" />
          <circle cx="18" cy="3.6" r="1.25" fill="#ffffff" />
          <circle cx="18" cy="3.6" r="0.85" fill="#cc142b" />
          <circle cx="20.6" cy="7.2" r="1.15" fill="#ffffff" />
          <circle cx="20.6" cy="7.2" r="0.75" fill="#cc142b" />
          <circle cx="15.5" cy="7.8" r="1.15" fill="#ffffff" />
          <circle cx="15.5" cy="7.8" r="0.75" fill="#cc142b" />
          <circle cx="18" cy="12.2" r="1.4" fill="#ffffff" />
          <circle cx="18" cy="12.2" r="0.95" fill="#cc142b" />
        </>
      );
    case 'za':
      return (
        <>
          <rect y="0" width="24" height="8" fill="#e03c31" />
          <rect y="8" width="24" height="8" fill="#001489" />
          <polygon points="0,0 10.5,8 0,16" fill="#111111" />
          <path d="M0 1 L9.5 8 L24 8 M0 15 L9.5 8" stroke="#007749" strokeWidth="3.2" fill="none" />
        </>
      );
    default:
      return <rect width="24" height="16" fill="#27272a" />;
  }
}

export const CountryFlag: React.FC<{
  code: string;
  size?: 'xs' | 'sm' | 'md';
  title?: string;
  className?: string;
}> = ({ code, size = 'sm', title, className = '' }) => {
  const cls =
    size === 'xs'
      ? 'w-4 h-[11px]'
      : size === 'md'
        ? 'w-6 h-4'
        : 'w-[18px] h-3';
  return (
    <svg
      viewBox="0 0 24 16"
      role="img"
      aria-label={title || code}
      className={`${cls} rounded-[2px] border border-zinc-700/90 shrink-0 inline-block align-middle ${className}`}
    >
      <title>{title || code}</title>
      {renderFlagBody(code)}
    </svg>
  );
};

function hashText(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getContrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.65 ? '#111827' : '#ffffff';
}

export const HeraldicCrestSvg: React.FC<{
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ shortName, primaryColor, secondaryColor, size = 'md' }) => {
  const cls =
    size === 'sm' ? 'w-7 h-8' : size === 'lg' ? 'w-12 h-14' : 'w-9 h-10';
  const safeSecondary =
    secondaryColor && secondaryColor.toLowerCase() !== primaryColor.toLowerCase()
      ? secondaryColor
      : '#e4e4e7';
  const pattern = hashText(shortName + primaryColor) % 4;
  const clipId = `crest-${hashText(shortName + primaryColor + secondaryColor).toString(36)}`;
  const textColor =
    pattern === 2 ? getContrastText(primaryColor) : getContrastText(primaryColor);
  const label = shortName.replace(/[^A-Za-z0-9/]/g, '').slice(0, 4).toUpperCase();

  return (
    <svg viewBox="0 0 40 46" className={`${cls} shrink-0 select-none`} aria-label={shortName}>
      <defs>
        <clipPath id={clipId}>
          <path d="M20 2 L37 7 V24 C37 35 29.5 41.8 20 44 C10.5 41.8 3 35 3 24 V7 Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="40" height="46" fill={primaryColor} />
        {pattern === 0 && <rect x="20" y="0" width="20" height="46" fill={safeSecondary} opacity="0.88" />}
        {pattern === 1 && (
          <>
            <rect x="9" y="0" width="5" height="46" fill={safeSecondary} opacity="0.85" />
            <rect x="26" y="0" width="5" height="46" fill={safeSecondary} opacity="0.85" />
          </>
        )}
        {pattern === 2 && (
          <path d="M-4 38 L38 -4 L46 4 L4 46 Z" fill={safeSecondary} opacity="0.85" />
        )}
        {pattern === 3 && <rect x="0" y="19" width="40" height="9" fill={safeSecondary} opacity="0.9" />}
        <rect x="0" y="0" width="40" height="46" fill="rgba(0,0,0,0.22)" />
      </g>
      <path
        d="M20 2 L37 7 V24 C37 35 29.5 41.8 20 44 C10.5 41.8 3 35 3 24 V7 Z"
        fill="none"
        stroke="#52525b"
        strokeWidth="1.8"
      />
      <rect x="6" y="16" width="28" height="14" rx="3" fill="rgba(11,13,16,0.72)" />
      <text
        x="20"
        y="26.3"
        textAnchor="middle"
        fontFamily="Arial, sans-serif"
        fontSize={label.length >= 4 ? '9' : '10.5'}
        fontWeight="700"
        fill="#f4f4f5"
      >
        {label || textColor.slice(0, 2)}
      </text>
    </svg>
  );
};
