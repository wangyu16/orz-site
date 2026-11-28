/**
 * (0.4) The front page's colours and fonts (spec §5.1): the CSS variables of
 * the orz-markdown theme the site's pages use, mapped onto the front page's
 * own tokens. Light Neat 3 "Orchard" and Dark Elegant 1 are the approved
 * concept's values exactly (2026-11-28); the other bundled themes are mapped
 * from their stylesheets' tokens, with the derived tokens (washes, chips,
 * selection) mixed from them and every text colour lifted to WCAG AA on every
 * surface it sits on. Fonts: only the faces shipped in the package
 * (Bricolage Grotesque, Cinzel, Source Serif 4; SIL OFL) are written into the
 * site; other themes' faces fall back to their stacks' local fonts — the page
 * never makes an outside request. Pure data and arithmetic (no DOM, no Node).
 */

export interface FrontPalette {
  scheme: 'light' | 'dark';
  bg: string; surface: string; surface2: string; surface3: string; wash: string;
  border: string; borderStrong: string; borderSoft: string;
  text: string; soft: string; muted: string; heading: string;
  accent: string; accentStrong: string; onAccent: string;
  link: string; linkHover: string; chipBg: string; chipBorder: string;
  focus: string; select: string;
  fontDisplay: string; fontTitle: string; fontBody: string;
  displayWeight: number; displayTrack: string;
  /** The shipped font families this theme uses (written into the site). */
  faces: FontFace[];
}

export type FontFace = 'bricolage' | 'cinzel' | 'sourceserif';

/** A shipped face: its files and licence (assets/fonts/, src/front-fonts.ts). */
export const FACES: Record<FontFace, { family: string; licence: string; files: Array<{ file: string; style: 'normal' | 'italic'; weight: string; range: 'latin' | 'latin-ext' }> }> = {
  bricolage: {
    family: 'Bricolage Grotesque', licence: 'OFL-bricolagegrotesque.txt',
    files: [
      { file: 'BricolageGrotesque-normal-latin-ext.woff2', style: 'normal', weight: '500 700', range: 'latin-ext' },
      { file: 'BricolageGrotesque-normal-latin.woff2', style: 'normal', weight: '500 700', range: 'latin' },
    ],
  },
  cinzel: {
    family: 'Cinzel', licence: 'OFL-cinzel.txt',
    files: [
      { file: 'Cinzel-normal-latin-ext.woff2', style: 'normal', weight: '600 700', range: 'latin-ext' },
      { file: 'Cinzel-normal-latin.woff2', style: 'normal', weight: '600 700', range: 'latin' },
    ],
  },
  sourceserif: {
    family: 'Source Serif 4', licence: 'OFL-sourceserif4.txt',
    files: [
      { file: 'SourceSerif4-italic-latin-ext.woff2', style: 'italic', weight: '400', range: 'latin-ext' },
      { file: 'SourceSerif4-italic-latin.woff2', style: 'italic', weight: '400', range: 'latin' },
      { file: 'SourceSerif4-normal-latin-ext.woff2', style: 'normal', weight: '400 700', range: 'latin-ext' },
      { file: 'SourceSerif4-normal-latin.woff2', style: 'normal', weight: '400 700', range: 'latin' },
    ],
  },
};

const RANGES = {
  'latin-ext': 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
} as const;

/** The folder of the site the front page's fonts are written to. */
export const FONT_DIR = 'orz-site-fonts';

/** The `@font-face` rules of a palette's shipped faces, with URLs relative to the site root. */
export function fontFaceCss(p: FrontPalette): string {
  const out: string[] = [];
  for (const f of p.faces) {
    const face = FACES[f];
    for (const x of face.files) out.push(`@font-face{font-family:'${face.family}';font-style:${x.style};font-weight:${x.weight};font-display:swap;src:url(${FONT_DIR}/${x.file}) format('woff2');unicode-range:${RANGES[x.range]}}`);
  }
  return out.join('\n');
}

/** The files a palette's faces need in the site (woff2 and the OFL licences), sorted. */
export function fontFiles(p: FrontPalette): string[] {
  const s = new Set<string>();
  for (const f of p.faces) { for (const x of FACES[f].files) s.add(x.file); s.add(FACES[f].licence); }
  return [...s].sort();
}

// ── colour arithmetic ───────────────────────────────────────────────────────
const rgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
};
const hex = (c: [number, number, number]): string => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
/** `a` mixed into `b`: `t` of a (0–1). */
export const mix = (a: string, b: string, t: number): string => { const x = rgb(a); const y = rgb(b); return hex([0, 1, 2].map((i) => (x[i] as number) * t + (y[i] as number) * (1 - t)) as [number, number, number]); };
const lum = (c: string): number => {
  const [r, g, b] = rgb(c).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG 2 contrast ratio of two opaque colours. */
export function contrast(a: string, b: string): number { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
/** `c` moved toward black (light scheme) or white (dark) until it reaches `min` on every background. */
function lift(c: string, bgs: string[], scheme: 'light' | 'dark', min = 4.6): string {
  let out = c;
  for (let i = 0; i < 40 && bgs.some((b) => contrast(out, b) < min); i++) out = mix(scheme === 'light' ? '#000000' : '#ffffff', out, 0.06);
  return out;
}

interface Seed {
  scheme: 'light' | 'dark'; bg: string; surface: string; surface2?: string; surface3?: string; wash?: string;
  border: string; borderStrong?: string; borderSoft?: string;
  text: string; soft: string; muted: string; heading: string;
  accent: string; accentStrong?: string; link: string; linkHover: string;
  display: string; title?: string; body: string; weight?: number; track?: string; faces?: FontFace[];
}

const SANS = "ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif";
const SERIF = "Georgia,'Times New Roman',serif";

/** Seeds from each theme's stylesheet tokens (orz-markdown 2.10 `themes/<id>.css`). */
const SEEDS: Record<string, Seed> = {
  'light-neat-1': { scheme: 'light', bg: '#f7f9fb', surface: '#ffffff', surface2: '#f5f9fd', surface3: '#eef4fa', border: '#d7e3ef', borderStrong: '#bdd1e3', borderSoft: '#e6eef5', text: '#22313f', soft: '#587085', muted: '#7c92a4', heading: '#142230', accent: '#2e8bcf', accentStrong: '#255d9d', link: '#1768b5', linkHover: '#0f4d86', display: `'Figtree',${SANS}`, body: `'Source Sans 3',${SANS}` },
  'light-neat-2': { scheme: 'light', bg: '#f7f7f2', surface: '#fffdfa', surface2: '#f8f6f1', surface3: '#f1eee7', border: '#ddd8cd', borderStrong: '#c9c1b1', borderSoft: '#ece8de', text: '#2d322f', soft: '#62685f', muted: '#8a8f87', heading: '#181c1b', accent: '#167a72', accentStrong: '#175651', link: '#0f6a85', linkHover: '#0a4d60', display: `'Epilogue',${SANS}`, body: `'Literata',${SERIF}` },
  'light-academic-1': { scheme: 'light', bg: '#fffff8', surface: '#f7f4ea', surface3: '#f0ecdf', border: '#ddd7c7', borderSoft: '#e9e4d6', text: '#1f1b16', soft: '#3d362d', muted: '#5e564b', heading: '#17130f', accent: '#9b2d20', link: '#9b2d20', linkHover: '#6e1f16', display: `'Alegreya',${SERIF}`, body: `'Alegreya',${SERIF}` },
  'light-academic-2': { scheme: 'light', bg: '#fdfdfc', surface: '#f5f6f8', surface3: '#eceef2', border: '#d5d9df', borderSoft: '#e5e8ec', text: '#16191f', soft: '#343a44', muted: '#565e6a', heading: '#0f1218', accent: '#0b4a8b', link: '#0b4a8b', linkHover: '#06305c', display: `'Fira Sans',${SANS}`, body: `'Vollkorn',${SERIF}` },
  'beige-decent-1': { scheme: 'light', bg: '#f4ecdf', surface: '#efe5d4', surface3: '#e9dcc6', border: '#d3c5ae', text: '#45382e', soft: '#574a3f', muted: '#6b5d51', heading: '#231a14', accent: '#8c3b31', link: '#8c3b31', linkHover: '#6b2a22', display: `'Libre Caslon Display',${SERIF}`, body: `'Libre Caslon Text',${SERIF}`, weight: 400 },
  'beige-decent-2': { scheme: 'light', bg: '#eee6d8', surface: '#e7dece', surface3: '#dfd4bf', border: '#d1c6b4', borderSoft: '#ddd3c3', text: '#45372c', soft: '#574a3f', muted: '#67594d', heading: '#1f1a15', accent: '#2f6154', link: '#2f6154', linkHover: '#1e4037', display: `'Josefin Sans','Avenir Next',${SANS}`, body: `'Cardo',${SERIF}` },
  'light-playful-1': { scheme: 'light', bg: '#fcf9f2', surface: '#fffefa', border: '#d9d2c5', text: '#35332f', soft: '#4b4842', muted: '#67635b', heading: '#23211e', accent: '#d6336c', link: '#00649a', linkHover: '#b8195a', display: `'Indie Flower','Comic Sans MS',cursive`, body: `'Shantell Sans','Comic Sans MS',${SANS}`, weight: 400 },
  'light-playful-2': { scheme: 'light', bg: '#fdfcf9', surface: '#fffefb', border: '#d8d6d0', borderStrong: '#202020', text: '#202020', soft: '#3a3a3a', muted: '#555555', heading: '#202020', accent: '#b8321c', link: '#b8321c', linkHover: '#8f2412', display: `'Chewy','Comic Sans MS',cursive`, body: `'Patrick Hand','Comic Sans MS',cursive`, weight: 400 },
  'dark-elegant-2': { scheme: 'dark', bg: '#071018', surface: '#0c151d', surface2: '#121f29', surface3: '#172733', border: '#243744', borderStrong: '#344c5a', borderSoft: '#16252f', text: '#deebf2', soft: '#a3bac7', muted: '#6f8796', heading: '#ecf2f6', accent: '#e07c4a', link: '#e0aa8a', linkHover: '#f5cdb0', display: `'Sora',${SANS}`, body: `'Vollkorn',${SERIF}` },
  'dark-elegant-3': { scheme: 'dark', bg: '#2a2b2f', surface: '#232428', surface3: '#1d1e21', border: '#3d3f46', text: '#d6d8dc', soft: '#a9adb6', muted: '#8b8f98', heading: '#eef0f3', accent: '#7fb2ea', link: '#8dbcf0', linkHover: '#b4d3f6', display: `'Atkinson Hyperlegible Next','Atkinson Hyperlegible',${SANS}`, body: `'Charis SIL',Charter,'Bitstream Charter',${SERIF}` },
};

function derive(s: Seed): FrontPalette {
  const light = s.scheme === 'light';
  const surface2 = s.surface2 ?? mix(s.surface, s.bg, 0.5);
  const surface3 = s.surface3 ?? mix(s.text, s.surface, 0.05);
  const wash = s.wash ?? mix(s.accent, s.bg, light ? 0.08 : 0.12);
  const bgs = [s.bg, s.surface, surface2, wash];
  const link = lift(s.link, bgs, s.scheme);
  return {
    scheme: s.scheme, bg: s.bg, surface: s.surface, surface2, surface3, wash,
    border: s.border, borderStrong: s.borderStrong ?? mix(s.text, s.border, 0.18), borderSoft: s.borderSoft ?? mix(s.border, s.bg, 0.55),
    text: lift(s.text, bgs, s.scheme, 7), soft: lift(s.soft, bgs, s.scheme), muted: lift(s.muted, bgs, s.scheme), heading: lift(s.heading, bgs, s.scheme, 7),
    accent: s.accent, accentStrong: s.accentStrong ?? link, onAccent: light ? '#ffffff' : s.bg,
    link, linkHover: lift(s.linkHover, bgs, s.scheme), chipBg: wash, chipBorder: mix(s.accent, s.bg, light ? 0.3 : 0.4),
    focus: link, select: mix(s.accent, s.bg, light ? 0.25 : 0.35),
    fontDisplay: s.display, fontTitle: s.title ?? s.display, fontBody: s.body,
    displayWeight: s.weight ?? 650, displayTrack: s.track ?? (light ? '-0.015em' : '0.005em'), faces: s.faces ?? [],
  };
}

/** The concept's two themes, exactly (output/front-page-concepts-src/build.ts, 2026-11-28). */
const EXACT: Record<string, FrontPalette> = {
  'light-neat-3': {
    scheme: 'light', bg: '#fbfbf8', surface: '#ffffff', surface2: '#f7f8f3', surface3: '#f1f4ec', wash: '#f1f7ec',
    border: '#e7e7df', borderStrong: '#d6d8cb', borderSoft: '#eeeee7',
    text: '#1b1d1a', soft: '#52574d', muted: '#626659', heading: '#18211a',
    accent: '#5f9e44', accentStrong: '#356a2a', onAccent: '#ffffff',
    link: '#356a2a', linkHover: '#244c1c', chipBg: '#f1f7ec', chipBorder: '#cfe0c3', focus: '#356a2a', select: '#d9ebcd',
    fontDisplay: "'Bricolage Grotesque','Segoe UI',system-ui,sans-serif", fontTitle: "'Bricolage Grotesque','Segoe UI',system-ui,sans-serif",
    fontBody: SANS, displayWeight: 650, displayTrack: '-0.02em', faces: ['bricolage'],
  },
  'dark-elegant-1': {
    scheme: 'dark', bg: '#0d0f18', surface: '#13161f', surface2: '#171a26', surface3: '#1c1f2e', wash: '#151b30',
    border: '#2e3248', borderStrong: '#3c4260', borderSoft: '#1e2130',
    text: '#e4e8f0', soft: '#aab2c5', muted: '#9aa3b8', heading: '#f0f4fc',
    accent: '#5f8cff', accentStrong: '#a9c1f0', onAccent: '#0d0f18',
    link: '#82b4ff', linkHover: '#b5d2ff', chipBg: '#161c33', chipBorder: '#33406b', focus: '#82b4ff', select: '#2c3d70',
    fontDisplay: "'Cinzel',Georgia,serif", fontTitle: "'Source Serif 4',Georgia,serif", fontBody: "'Source Serif 4',Georgia,'Times New Roman',serif",
    displayWeight: 700, displayTrack: '0.01em', faces: ['cinzel', 'sourceserif'],
  },
};

/** The theme a page whose header names none (or an unknown one) gets: the kit's default (orz-markdown `DEFAULT_THEME`). */
export const FRONT_DEFAULT_THEME = 'light-neat-3';

/** The bundled theme ids the front page knows. */
export const FRONT_THEME_IDS: readonly string[] = [...Object.keys(EXACT), ...Object.keys(SEEDS)].sort();

/** The palette of a theme id (an unknown id: the default theme's). */
export function frontPalette(id: string | null | undefined): FrontPalette {
  if (id && EXACT[id]) return EXACT[id] as FrontPalette;
  if (id && SEEDS[id]) return derive(SEEDS[id] as Seed);
  return EXACT[FRONT_DEFAULT_THEME] as FrontPalette;
}

/** The `:root` variables of a palette (the concept's token names). */
export function paletteCss(p: FrontPalette): string {
  const shadow = p.scheme === 'light'
    ? '--shadow:0 1px 2px rgba(20,30,15,.04), 0 10px 30px -12px rgba(20,30,15,.14);\n  --shadow-soft:0 1px 2px rgba(20,30,15,.04), 0 6px 18px -10px rgba(20,30,15,.12);'
    : '--shadow:0 1px 2px rgba(0,0,0,.4), 0 12px 30px -12px rgba(0,0,0,.6);\n  --shadow-soft:0 1px 2px rgba(0,0,0,.35), 0 8px 20px -10px rgba(0,0,0,.5);';
  return `color-scheme: ${p.scheme};
  --bg:${p.bg}; --surface:${p.surface}; --surface-2:${p.surface2}; --surface-3:${p.surface3}; --wash:${p.wash};
  --border:${p.border}; --border-strong:${p.borderStrong}; --border-soft:${p.borderSoft};
  --text:${p.text}; --soft:${p.soft}; --muted:${p.muted}; --heading:${p.heading};
  --accent:${p.accent}; --accent-strong:${p.accentStrong}; --on-accent:${p.onAccent};
  --link:${p.link}; --link-hover:${p.linkHover}; --chip-bg:${p.chipBg}; --chip-border:${p.chipBorder};
  --focus:${p.focus}; --select:${p.select};
  ${shadow}
  --font-display:${p.fontDisplay};
  --font-title:${p.fontTitle};
  --font-body:${p.fontBody};
  --display-weight:${p.displayWeight}; --display-track:${p.displayTrack};`;
}
