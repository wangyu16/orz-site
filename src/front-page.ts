/**
 * (0.4) The front page (spec §5.1; owner decisions 2026-11-28): plain static
 * HTML and CSS — no script, no outside request — from blocks and one of four
 * templates (Classic, Cards, Sidebar, Compact), reproducing the approved
 * concept (family `output/front-page-concepts/`). Pure: the build resolves
 * every href and fact into a {@link FrontModel}; this module only escapes and
 * lays out. Chapters and This semester come first in every template, right
 * after a short header (the first phone screen).
 */
import type { CreditConfig, FrontTemplate } from './types.js';
import { fontFaceCss, paletteCss, type FrontPalette } from './front-theme.js';

/** A resolved link (href already relative to the front page, or https). */
export interface FrontHref { label: string; href: string; note?: string }
export interface FrontChapter { n: number; title: string; href: string; links: Array<{ kind: string; label: string; href: string }> }

/** Everything the page shows, resolved (the build's job). */
export interface FrontModel {
  template: FrontTemplate;
  lang: string;
  title: string;
  subtitle?: string;
  level?: string;
  term?: string;
  /** The site's address, printed under the title on paper. */
  printUrl?: string;
  /** The drawn blocks in order (known ids, switched on, with their data present). */
  order: string[];
  headings: Record<string, string | undefined>;
  semester: FrontHref[];
  announcement?: { text: string; href?: string };
  chapters: FrontChapter[];
  /** (0.5) The site's own pages ("Course pages"), resolved; absent when none is drawn. */
  pages?: Array<{ title: string; href: string }>;
  /** The listed page kinds, in order (the first: what a chapter's title opens). */
  kinds: Array<{ name: string; label: string }>;
  about?: { paragraphs: string[]; href?: string };
  instructor?: { name: string; title?: string; affiliation?: string; bio?: string[] };
  licence?: { id?: string; label: string; href?: string };
  citation?: string;
  adapt?: { href: string; label: string };
  updated?: string;
  credit?: CreditConfig;
  palette: FrontPalette;
  /** The page's meta description (plain text). */
  description?: string;
}

// ── escaping ────────────────────────────────────────────────────────────────
/** Text as HTML text or a double-quoted attribute value. */
export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const vh = (s: string): string => `<span class="vh">${esc(s)}</span>`;
const ic = (name: string): string => `<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
/** Plain text with its https URLs as links (the text escaped, the link text without the scheme). */
function linkify(s: string): string {
  const out: string[] = [];
  let last = 0;
  for (const m of s.matchAll(/https:\/\/[^\s<>"]+/g)) {
    let url = m[0];
    while (/[.,;:!?)\]]$/.test(url)) url = url.slice(0, -1);
    const at = m.index as number;
    out.push(esc(s.slice(last, at)), `<a class="tap" href="${esc(url)}">${esc(url.replace(/^https:\/\//, ''))}</a>`);
    last = at + url.length;
  }
  out.push(esc(s.slice(last)));
  return out.join('');
}
/** A label as the middle of a sentence ("Study guide" → "study guide"; "PDF notes" kept). */
const inSentence = (s: string): string => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** An ISO date as the page shows it: "26 November 2026" in English, else the ISO date. */
function dateText(iso: string, lang: string): string {
  if (!/^en\b/i.test(lang)) return iso;
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// ── icons and the orz mark ──────────────────────────────────────────────────
const ICONS: Record<string, string> = {
  book: '<path d="M2 4.5h6a4 4 0 0 1 4 4V21a3 3 0 0 0-3-3H2z"/><path d="M22 4.5h-6a4 4 0 0 0-4 4V21a3 3 0 0 1 3-3h7z"/>',
  slides: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
  practice: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  syllabus: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  schedule: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  announce: '<path d="m3 11 18-5v12L3 14z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  exams: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
};
const sprite = (names: Set<string>): string => `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${Object.keys(ICONS).filter((k) => names.has(k)).map((k) => `<symbol id="i-${k}" viewBox="0 0 24 24">${ICONS[k]}</symbol>`).join('')}</defs></svg>`;

/** A page kind's icon: the first kind a book; slides, practice by their names; else a page. */
export function kindIcon(name: string, label: string, first: boolean): string {
  const s = `${name} ${label}`.toLowerCase();
  if (/slide|deck/.test(s)) return 'slides';
  if (/practice|question|quiz|exercise|problem|homework|worksheet/.test(s)) return 'practice';
  return first ? 'book' : 'syllabus';
}
/** A semester link's icon, by its words. */
export function semesterIcon(label: string): string {
  const s = label.toLowerCase();
  if (/announce|news/.test(s)) return 'announce';
  if (/exam|test|quiz|midterm|final/.test(s)) return 'exams';
  if (/office|hour|contact/.test(s)) return 'clock';
  if (/schedul|calendar|week|timetable/.test(s)) return 'schedule';
  return 'syllabus';
}

/** The orz family mark (orz-markdown/docs/orz.svg: the seal and its cut-out letters), decorative. */
export const ORZ_LOGO = '<svg class="orz-logo" viewBox="0 3 170 90" aria-hidden="true" focusable="false"><defs><mask id="orz-cut"><path d="M 20,23 C 33,16 57,17 84,13 C 111,8 137,4 153,6 C 165,7 170,13 169,25 L 167,66 C 166,79 159,87 146,89 C 121,93 92,92 60,91 C 41,90 27,92 16,89 C 6,86 1,79 1,67 L 1,50 C 1,35 7,25 20,23 Z" fill="#fff"/><path d="M37.81 80.31Q30.44 80.31 24.50 77Q18.56 73.69 15.25 67.75Q11.94 61.81 11.94 54.19L11.94 54.19Q11.94 41.69 21.13 35.56Q30.31 29.44 43.69 29.44L43.69 29.44Q49.81 29.44 55.13 32.44Q60.44 35.44 63.69 41.06Q66.94 46.69 66.94 54.06L66.94 54.06Q66.94 62.06 62.81 68Q58.69 73.94 52 77.13Q45.31 80.31 37.81 80.31L37.81 80.31ZM36.44 73.19Q48.06 73.19 54.06 67.94Q60.06 62.69 60.06 52.56L60.06 52.56Q60.06 45.69 55.38 40.69Q50.69 35.69 42.31 35.69L42.31 35.69Q36.69 35.69 30.94 37.81Q25.19 39.94 21.44 44.19Q17.69 48.44 17.69 54.44L17.69 54.44Q17.69 59.44 20.19 63.75Q22.69 68.06 27 70.63Q31.31 73.19 36.44 73.19L36.44 73.19ZM87.94 80.19Q82.81 70.19 79.88 56.69Q76.94 43.19 76.94 33.31L76.94 33.31Q76.94 29.44 78.69 28.31L78.69 28.31Q79.69 27.69 80.19 27.69L80.19 27.69Q81.06 27.69 81.50 29.06Q81.94 30.44 82.44 34.06L82.44 34.06L83.06 38.56Q84.44 31.81 88.38 27.88Q92.31 23.94 98.06 23.94L98.06 23.94Q104.44 23.94 107.56 26.38Q110.69 28.81 110.69 34.44L110.69 34.44Q104.44 31.44 99.31 31.44L99.31 31.44Q94.44 31.44 90.94 34.06Q87.44 36.69 86.06 41.81L86.06 41.81Q84.94 45.31 84.94 48.44L84.94 48.44Q84.94 51.81 85.88 54.75Q86.81 57.69 88.81 61.94L88.81 61.94Q90.69 66.31 91.75 69.44Q92.81 72.56 92.94 76.19L92.94 76.19Q92.94 78.31 91.44 79.25Q89.94 80.19 87.94 80.19L87.94 80.19ZM160.56 66.19Q163.06 68.06 163.06 70.19L163.06 70.19Q163.06 73.56 157.31 75.81Q151.56 78.06 144.31 79.13Q137.06 80.19 132.81 80.19L132.81 80.19Q128.06 80.19 123.75 78.63Q119.44 77.06 119.44 73.19L119.44 73.19Q119.44 69.44 123.63 63.44Q127.81 57.44 133.69 51.19L133.69 51.19L117.56 51.19Q116.31 51.19 116.31 48.94L116.31 48.94Q116.31 47.19 116.69 46.50Q117.06 45.81 117.69 45.69Q118.31 45.56 120.06 45.56L120.06 45.56L139.31 45.56Q143.94 39.69 146.38 35.50Q148.81 31.31 148.81 27.69L148.81 27.69Q148.81 24.06 146.31 21.19L146.31 21.19Q142.44 20.44 138.81 20.44L138.81 20.44Q131.94 20.44 127.19 22.75Q122.44 25.06 121.94 28.81L121.94 28.81Q119.06 28.81 118.13 27.81Q117.19 26.81 117.19 24.44L117.19 24.44Q117.19 21.94 119.75 19.63Q122.31 17.31 126.94 15.88Q131.56 14.44 137.31 14.44L137.31 14.44Q142.06 14.44 147.31 15.56L147.31 15.56Q150.56 16.19 152.81 19.69Q155.06 23.19 155.06 27.44L155.06 27.44Q155.06 31.19 152.75 35.31Q150.44 39.44 145.94 45.56L145.94 45.56L152.06 45.56Q156.81 45.56 158.38 46.06Q159.94 46.56 159.94 48.06L159.94 48.06Q159.94 49.31 159.13 50.19Q158.31 51.06 157.44 51.06L157.44 51.06L140.19 51.06Q134.06 57.94 130.81 63.25Q127.56 68.56 128.19 70.81L128.19 70.81Q128.69 73.19 135.94 74.06L135.94 74.06Q144.06 74.06 149.69 72.13Q155.31 70.19 160.56 66.19L160.56 66.19Z" fill="#000" stroke="#000" stroke-width="3" stroke-linejoin="round"/></mask></defs><path d="M 20,23 C 33,16 57,17 84,13 C 111,8 137,4 153,6 C 165,7 170,13 169,25 L 167,66 C 166,79 159,87 146,89 C 121,93 92,92 60,91 C 41,90 27,92 16,89 C 6,86 1,79 1,67 L 1,50 C 1,35 7,25 20,23 Z" fill="#96d969" stroke="#5f8f44" stroke-width="2.5" stroke-opacity=".55" mask="url(#orz-cut)"/></svg>';

/** The credit line: the link's words are its accessible name; the mark is decorative. */
export function creditHtml(c: CreditConfig): string {
  return `<p class="credit"><a class="tap" href="${esc(c.href)}">${c.logo === 'orz' ? ORZ_LOGO : ''}<span>${esc(c.text)}</span></a></p>`;
}

// ── the shared CSS (the concept's BASE, without its sample/option markers) ──
const BASE = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;scrollbar-color:var(--border-strong) var(--bg)}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:1rem;line-height:1.6;
  font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;overflow-wrap:break-word}
::selection{background:var(--select);color:var(--text)}
h1,h2,h3{color:var(--heading);margin:0;text-wrap:balance}
p{margin:0}
ul,ol{margin:0;padding:0;list-style:none}
a{color:var(--link);text-decoration-line:underline;text-decoration-thickness:1px;text-underline-offset:.2em;
  text-decoration-color:color-mix(in srgb,currentColor 45%,transparent)}
a:hover{color:var(--link-hover);text-decoration-color:currentColor}
:focus-visible{outline:2px solid var(--focus);outline-offset:2px;border-radius:4px}
.vh{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.skip{position:absolute;left:.75rem;top:.75rem;transform:translateY(-300%);z-index:20;background:var(--surface);color:var(--link);padding:.6rem .9rem;border:2px solid var(--focus);border-radius:8px}
.skip:focus{transform:none}
.tap{display:inline-block;padding-block:.25rem}
.ic{width:1.05em;height:1.05em;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.15em}
.badge{display:inline-flex;align-items:center;gap:.4em;padding:.2em .6em;border:1px solid var(--border-strong);border-radius:6px;
  font:600 .8rem/1.4 var(--font-body);color:var(--text);text-decoration:none;background:var(--surface)}
.badge b{font-weight:700;letter-spacing:.03em}
a.badge:hover{border-color:var(--accent);color:var(--text)}
.cite{font-size:.875rem;color:var(--soft);line-height:1.55}
.print-url{display:none}
.latest{margin-top:1rem;padding:.85rem 1rem;border-radius:10px;background:var(--wash);border:1px solid var(--chip-border)}
.latest h3{font:600 .9rem/1.4 var(--font-body);color:var(--soft)}
.latest p{margin-top:.25rem}
a.tl{color:var(--heading);text-decoration-color:var(--border-strong)}
a.tl:hover{color:var(--link-hover);text-decoration-color:currentColor}
.credit{font-size:.84rem;color:var(--muted)}
.credit a{display:inline-flex;align-items:center;gap:.45em;color:var(--muted);text-decoration-color:color-mix(in srgb,currentColor 40%,transparent)}
.credit a:hover{color:var(--link-hover)}
.credit .orz-logo{height:.95em;width:auto;aspect-ratio:170/90;flex:none}
.credit a span{text-decoration:inherit}
@media print{
  @page{margin:14mm 14mm 16mm}
  :root{--bg:#fff;--surface:#fff;--surface-2:#fff;--surface-3:#fff;--wash:#fff;--text:#000;--soft:#333;--muted:#444;--heading:#000;
    --link:#000;--link-hover:#000;--border:#bbb;--border-strong:#888;--border-soft:#ccc;--chip-bg:#fff;--chip-border:#999;
    --shadow:none;--shadow-soft:none;color-scheme:light}
  body{font-size:10.5pt;line-height:1.45}
  a{text-decoration:none}
  .skip,.jumpbar,.no-print{display:none!important}
  .print-url{display:block;font-size:9pt;color:#333}
  h2,h3{break-after:avoid}
  li,tr,.card{break-inside:avoid}
}
`;

// ── shared pieces ───────────────────────────────────────────────────────────
interface Ctx { m: FrontModel; on: (id: string) => boolean; h: (id: string, d: string) => string; icons: Set<string> }

const metaLine = (c: Ctx, withName: boolean): string => {
  const parts = [c.m.subtitle, c.m.level, withName && c.on('instructor') ? c.m.instructor?.name : undefined].filter((x): x is string => !!x);
  return parts.length ? `<p class="meta">${parts.map((p) => `<span>${esc(p)}</span>`).join('')}</p>` : '';
};
const printUrl = (c: Ctx, extra = ''): string => (c.m.printUrl ? `<p class="print-url">Online: ${esc(c.m.printUrl)}${extra}</p>` : '');
const countHint = (c: Ctx): string => {
  const n = c.m.chapters.length;
  const first = c.m.kinds[0];
  return `${n} chapter${n === 1 ? '' : 's'}${first ? ` · a title opens its ${esc(inSentence(first.label))}` : ''}`;
};
const firstSuffix = (c: Ctx): string => (c.m.kinds[0] ? vh(`: ${inSentence(c.m.kinds[0].label)}`) : '');
/** A chapter's title, linking its first listed page kind. */
const titleLink = (c: Ctx, ch: FrontChapter): string => `<a class="tl" href="${esc(ch.href)}">${esc(ch.title)}${ch.links.length >= 0 ? firstSuffix(c) : ''}</a>`;
const kindLinks = (ch: FrontChapter, cls = '', withIcon = false, c?: Ctx): string => ch.links.map((l) => {
  if (withIcon && c) c.icons.add(kindIcon(l.kind, l.label, false));
  return `<li><a${cls ? ` class="${cls}"` : ''} href="${esc(l.href)}">${withIcon ? ic(kindIcon(l.kind, l.label, false)) : ''}<span>${esc(l.label)}</span>${vh(`: ${ch.title}`)}</a></li>`;
}).join('');
const announcementBox = (c: Ctx): string => {
  const a = c.m.announcement;
  if (!a || !c.on('announcement')) return '';
  return `<div class="latest"><h3>${esc(c.h('announcement', 'Latest announcement'))}</h3><p>${esc(a.text)}${a.href ? ` <a class="tap" href="${esc(a.href)}">Read more${vh(`: ${c.h('announcement', 'Latest announcement')}`)}</a>` : ''}</p></div>`;
};
const aboutHeading = (c: Ctx): string => c.m.headings['description'] ?? c.m.headings['about'] ?? 'About this course';
const aboutMore = (c: Ctx, words = 'Read the full page'): string => {
  if (!c.m.about?.href) return '';
  c.icons.add('arrow');
  return `<a class="more no-print" href="${esc(c.m.about.href)}">${esc(words)}${vh(`: ${aboutHeading(c)}`)} ${ic('arrow')}</a>`;
};
const paras = (list: string[], cls = ''): string => list.map((p) => `<p${cls ? ` class="${cls}"` : ''}>${esc(p)}</p>`).join('');
const roleLine = (i: NonNullable<FrontModel['instructor']>): string => [i.title, i.affiliation].filter((x): x is string => !!x).map(esc).join(' · ');
const licenceBadge = (c: Ctx): string => {
  const l = c.m.licence;
  if (!l) return '';
  const inner = `<b>${esc(l.label)}</b><span>Licence</span>`;
  return l.href ? `<a class="badge" href="${esc(l.href)}" rel="license"${l.id ? ` data-licence="${esc(l.id)}"` : ''}>${inner}</a>` : `<span class="badge"${l.id ? ` data-licence="${esc(l.id)}"` : ''}>${inner}</span>`;
};
const adaptLink = (c: Ctx): string => (c.m.adapt ? `<a class="tap" href="${esc(c.m.adapt.href)}">${esc(c.m.adapt.label)}</a>` : '');
const updatedText = (c: Ctx): string => (c.m.updated && c.on('updated') ? `Updated <time datetime="${c.m.updated}">${esc(dateText(c.m.updated, c.m.lang))}</time>` : '');
const credit = (c: Ctx): string => (c.m.credit ? creditHtml(c.m.credit) : '');
/** The rest of the drawn blocks in order: the about section (description wins), the instructor and (0.5) the course pages. */
const restIds = (c: Ctx): string[] => {
  const out: string[] = [];
  for (const id of c.m.order) {
    if ((id === 'about' || id === 'description') && !out.includes('about')) { if (c.m.about) out.push('about'); } else if (id === 'instructor' && c.m.instructor) out.push('instructor');
    else if (id === 'pages' && c.m.pages?.length) out.push('pages');
  }
  return out;
};
/** (0.5) The course pages' heading and list (each title escaped; the href already resolved). */
const pagesHeading = (c: Ctx): string => c.h('pages', 'Course pages');
const pagesList = (c: Ctx, cls = ''): string => `<ul class="cpages">${(c.m.pages ?? []).map((p) => `<li><a${cls ? ` class="${cls}"` : ''} href="${esc(p.href)}">${esc(p.title)}</a></li>`).join('')}</ul>`;
/** (0.5) A template's CSS for the course pages, only when they are drawn (a page without them keeps 0.4's bytes). */
const withPages = (c: Ctx, css: string, extra: string): string => (c.m.pages?.length && c.m.order.includes('pages') ? css + extra : css);
/** Whether semester comes before chapters in the block order. */
const semFirst = (c: Ctx): boolean => { const s = c.m.order.indexOf('semester'); const ch = c.m.order.indexOf('chapters'); return s >= 0 && (ch < 0 || s < ch); };
const hasSem = (c: Ctx): boolean => c.on('semester') && (c.m.semester.length > 0 || !!c.m.term || (c.on('announcement') && !!c.m.announcement));
const hasChapters = (c: Ctx): boolean => c.on('chapters') && c.m.chapters.length > 0;
/** The announcement alone, when the semester block is off. */
const loneAnnouncement = (c: Ctx, cls = ''): string => (!hasSem(c) && c.on('announcement') && c.m.announcement ? `<section class="${cls}" aria-label="${esc(c.h('announcement', 'Latest announcement'))}">${announcementBox(c)}</section>` : '');

function page(m: FrontModel, css: string, body: string, ctx: Ctx): string {
  const skip = hasChapters(ctx) ? '<a class="skip" href="#chapters">Skip to chapters</a>' : '<a class="skip" href="#main">Skip to content</a>';
  return `<!doctype html>
<html lang="${esc(m.lang)}" data-template="${m.template}" data-theme="${m.palette.scheme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="${m.palette.scheme}">
<meta name="generator" content="orz-site front page">
<title>${esc(m.title)}</title>
${m.description ? `<meta name="description" content="${esc(m.description)}">\n` : ''}<style>
${fontFaceCss(m.palette)}
:root{${paletteCss(m.palette)}}
${BASE}
${css}
</style>
</head>
<body>
${skip}
${sprite(ctx.icons)}
${body}
</body>
</html>
`;
}

// ── template: Classic ───────────────────────────────────────────────────────
const CLASSIC_CSS = `
.page{max-width:46rem;margin:0 auto;padding:clamp(1.75rem,6vw,4.5rem) clamp(1.25rem,5vw,2.5rem) 3rem}
.mast{padding-bottom:1.6rem;border-bottom:1px solid var(--border-strong)}
.mast h1{font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-track);font-size:clamp(2.3rem,7vw,3.4rem);line-height:1.05}
.meta{display:flex;flex-wrap:wrap;gap:.25rem 1.1rem;margin-top:.8rem;color:var(--soft);font-size:1.02rem}
section{margin-top:2.4rem}
h2{font-family:var(--font-display);font-weight:var(--display-weight);font-size:1.3rem;letter-spacing:var(--display-track);line-height:1.2}
.h2row{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;flex-wrap:wrap}
.h2row .aside{color:var(--muted);font-size:.92rem}
.sem{margin-top:1.8rem}
.sem ul{display:flex;flex-wrap:wrap;gap:.1rem 1.6rem;margin-top:.6rem}
.sem a{display:inline-block;padding:.35rem 0;font-weight:600;font-size:1.05rem}
.chapters ol{margin-top:.6rem;counter-reset:ch}
.chapters li.ch{display:grid;align-items:baseline;grid-template-columns:2.4rem 1fr;column-gap:.4rem;padding:.85rem 0;border-top:1px solid var(--border-soft)}
.chapters li.ch:first-child{border-top:0}
.num{font-family:var(--font-title);color:var(--muted);font-size:1.05rem;line-height:1.45;text-align:right;padding-right:.55rem}
.ch h3{font-family:var(--font-title);font-weight:600;font-size:1.1rem;line-height:1.35}
.ch h3 a{padding-block:.2rem;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.ch ul{display:flex;flex-wrap:wrap;gap:0 1.2rem;margin-top:.15rem}
.ch ul a{display:inline-block;padding:.3rem 0;font-size:.97rem}
.about p{margin-top:.7rem;max-width:65ch}
@media (min-width:48rem){
  .ch>div{display:flex;align-items:baseline;justify-content:space-between;gap:.5rem 1.5rem}
  .ch ul{margin-top:0;flex:none}
  .chapters li.ch{padding:.6rem 0}
}
.more{display:inline-flex;align-items:center;gap:.4rem;margin-top:.6rem;padding:.3rem 0;font-weight:600}
.person{margin-top:.7rem}
.person .name{font-weight:600}
.person .role{color:var(--soft)}
.person .bio{margin-top:.4rem}
footer{margin-top:3rem;padding-top:1.4rem;border-top:1px solid var(--border-strong);display:grid;gap:.8rem;font-size:.92rem;color:var(--soft)}
footer h2{font-size:1rem}
.lic{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1rem}
@media print{
  .page{max-width:none;padding:0}
  .mast h1{font-size:24pt}
  section{margin-top:14pt}
  .chapters ol{columns:2;column-gap:10mm}
  .chapters li.ch{padding:4pt 0}
  .ch ul a{padding:0}
}`;

function classic(c: Ctx): string {
  const m = c.m;
  const sem = hasSem(c) ? `<section class="sem" aria-labelledby="sem-h">
  <div class="h2row"><h2 id="sem-h">${esc(c.h('semester', 'This semester'))}</h2>${m.term ? `<span class="aside">${esc(m.term)}</span>` : ''}</div>
  ${m.semester.length ? `<ul>${m.semester.map((s) => `<li><a href="${esc(s.href)}">${esc(s.label)}</a></li>`).join('')}</ul>` : ''}${announcementBox(c)}
</section>` : '';
  const chapters = hasChapters(c) ? `<section class="chapters" id="chapters" aria-labelledby="ch-h">
  <div class="h2row"><h2 id="ch-h">${esc(c.h('chapters', 'Chapters'))}</h2><span class="aside">${countHint(c)}</span></div>
  <ol>${m.chapters.map((ch) => `<li class="ch"><span class="num" aria-hidden="true">${ch.n}</span><div><h3>${vh(`Chapter ${ch.n}: `)}${titleLink(c, ch)}</h3>${ch.links.length ? `<ul>${kindLinks(ch)}</ul>` : ''}</div></li>`).join('\n')}</ol>
</section>` : '';
  const rest = restIds(c).map((id) => id === 'about'
    ? `<section class="about" aria-labelledby="about-h">\n  <h2 id="about-h">${esc(aboutHeading(c))}</h2>\n  ${paras(m.about?.paragraphs ?? [])}\n  ${aboutMore(c)}\n</section>`
    : id === 'pages' ? `<section class="pages" aria-labelledby="pages-h">\n  <h2 id="pages-h">${esc(pagesHeading(c))}</h2>\n  ${pagesList(c)}\n</section>`
    : `<section aria-labelledby="ins-h">\n  <h2 id="ins-h">${esc(c.h('instructor', 'Instructor'))}</h2>\n  <div class="person"><p><span class="name">${esc(m.instructor?.name ?? '')}</span></p>${roleLine(m.instructor!) ? `<p class="role">${roleLine(m.instructor!)}</p>` : ''}${paras(m.instructor?.bio ?? [], 'bio')}</div>\n</section>`).join('\n');
  const lic = c.on('licence') && (m.licence || m.citation || m.adapt);
  const footer = [
    lic ? `<h2>${esc(c.h('licence', 'Licence & how to cite'))}</h2>` : '',
    lic && (m.licence || m.adapt) ? `<div class="lic">${licenceBadge(c)}${m.adapt ? `<span class="no-print">${adaptLink(c)}</span>` : ''}</div>` : '',
    lic && m.citation ? `<p class="cite">${linkify(m.citation)}</p>` : '',
    updatedText(c) ? `<p>${updatedText(c)}</p>` : '',
    credit(c),
  ].filter(Boolean);
  const centre = semFirst(c) ? [sem, loneAnnouncement(c, 'sem'), chapters] : [loneAnnouncement(c, 'sem'), chapters, sem];
  return `<div class="page">
<header class="mast">
  <h1>${esc(m.title)}</h1>
  ${c.on('header') ? metaLine(c, false) : ''}
  ${printUrl(c)}
</header>
<main id="main">
${centre.filter(Boolean).join('\n')}
${rest}
</main>
${footer.length ? `<footer>\n  ${footer.join('\n  ')}\n</footer>` : ''}
</div>`;
}

// ── template: Cards ─────────────────────────────────────────────────────────
const CARDS_CSS = `
.wrap{max-width:76rem;margin:0 auto;padding-inline:clamp(1rem,4vw,2.5rem)}
.mast{padding-block:clamp(1.5rem,4vw,2.6rem) clamp(1.1rem,3vw,1.8rem)}
.mast .wrap{display:grid;grid-template-columns:1fr auto;gap:.8rem 3rem;align-items:end}
.mast h1{font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-track);font-size:clamp(2rem,5vw,2.9rem);line-height:1.05}
.meta{display:flex;flex-wrap:wrap;gap:.2rem 1rem;margin-top:.55rem;color:var(--soft)}
.who{text-align:right;color:var(--soft);font-size:.92rem;line-height:1.45}
.who b{color:var(--text);font-weight:600}
.strip{background:var(--wash);border-block:1px solid var(--chip-border)}
.strip .wrap{display:flex;align-items:center;flex-wrap:wrap;gap:.75rem 1.5rem;padding-block:1rem}
.strip h2{font-family:var(--font-display);font-weight:var(--display-weight);font-size:1.15rem;letter-spacing:var(--display-track);line-height:1.2}
.strip h2 small{display:block;font:500 .85rem/1.4 var(--font-body);color:var(--soft);margin-top:.15rem;letter-spacing:0}
.strip ul{display:flex;flex-wrap:wrap;gap:.5rem}
.strip .latest{flex-basis:100%;margin-top:0;background:var(--surface)}
.pill{display:inline-flex;align-items:center;gap:.5rem;min-height:2.6rem;padding:.45rem .95rem;border-radius:999px;background:var(--surface);
  border:1px solid var(--chip-border);color:var(--text);text-decoration:none;font-weight:600;font-size:.95rem;box-shadow:var(--shadow-soft)}
.pill .ic{color:var(--accent)}
.pill:hover{color:var(--text);border-color:var(--accent)}
main{padding-block:clamp(1.6rem,4vw,2.6rem) 1rem}
.h2row{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;margin-bottom:1rem}
.h2row h2{font-family:var(--font-display);font-weight:var(--display-weight);font-size:1.45rem;letter-spacing:var(--display-track)}
.h2row span{color:var(--muted);font-size:.92rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(17.5rem,1fr));gap:.9rem}
.card{display:flex;flex-direction:column;gap:.75rem;padding:1rem 1.05rem 1.05rem;background:var(--surface);border:1px solid var(--border);border-radius:13px;
  box-shadow:var(--shadow-soft);transition:border-color .16s ease,box-shadow .16s ease}
.card:hover{border-color:var(--border-strong);box-shadow:var(--shadow)}
.card .no{font:600 .82rem/1.2 var(--font-body);color:var(--muted)}
.card h3{font-family:var(--font-title);font-weight:600;font-size:1.08rem;line-height:1.3;margin-top:.2rem}
.card h3 a{padding-block:.2rem;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.card ul{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:auto}
.chip{display:inline-flex;align-items:center;gap:.4rem;min-height:2.25rem;padding:.3rem .7rem;border-radius:8px;background:var(--chip-bg);
  border:1px solid var(--chip-border);color:var(--link);text-decoration:none;font-size:.88rem;font-weight:600}
.chip:hover{border-color:var(--accent);color:var(--link-hover)}
.lower{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:1.25rem 3rem;margin-top:3rem;padding-top:2rem;border-top:1px solid var(--border)}
.lower h2{font-family:var(--font-display);font-weight:var(--display-weight);font-size:1.1rem;letter-spacing:var(--display-track);margin-bottom:.55rem}
.lower p+p{margin-top:.5rem}
.desc{max-width:62ch;color:var(--soft)}
.more{display:inline-flex;align-items:center;gap:.4rem;margin-top:.55rem;padding:.3rem 0;font-weight:600}
.role{color:var(--soft)}
footer{margin-top:2.5rem;border-top:1px solid var(--border);background:var(--surface-2)}
footer .wrap{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.8rem 2rem;padding-block:1.2rem 1.6rem;font-size:.9rem;color:var(--soft)}
footer .lic{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1rem}
@media (max-width:40rem){
  .mast .wrap{grid-template-columns:1fr}
  .who{text-align:left}
  .strip ul{display:grid;grid-template-columns:1fr 1fr;width:100%}
  .pill{justify-content:flex-start;width:100%}
  .lower{grid-template-columns:1fr}
}
@media print{
  .wrap{max-width:none;padding:0}
  .strip{border:0}.strip .wrap{padding-block:4pt}
  .pill{box-shadow:none;min-height:0;padding:1pt 6pt}
  .grid{grid-template-columns:repeat(3,1fr);gap:5pt}
  .card{box-shadow:none;padding:5pt 6pt;gap:3pt}
  .chip{min-height:0;padding:0 4pt;font-size:8pt}
  .chip .ic{display:none}
  .lower{margin-top:10pt;padding-top:8pt}
}`;

function cards(c: Ctx): string {
  const m = c.m;
  const who = c.on('instructor') && m.instructor ? `<p class="who"><b>${esc(m.instructor.name)}</b>${m.instructor.affiliation ? `<br>${esc(m.instructor.affiliation)}` : ''}</p>` : '';
  const sem = hasSem(c) ? `<section class="strip" aria-labelledby="sem-h">
  <div class="wrap">
    <h2 id="sem-h">${esc(c.h('semester', 'This semester'))}${m.term ? `<small>${esc(m.term)}</small>` : ''}</h2>
    ${m.semester.length ? `<ul>${m.semester.map((s) => { const i = semesterIcon(s.label); c.icons.add(i); return `<li><a class="pill" href="${esc(s.href)}">${ic(i)}${esc(s.label)}</a></li>`; }).join('')}</ul>` : ''}${announcementBox(c)}
  </div>
</section>` : '';
  const chapters = hasChapters(c) ? `<section id="chapters" aria-labelledby="ch-h">
    <div class="h2row"><h2 id="ch-h">${esc(c.h('chapters', 'Chapters'))}</h2>
      <span>${countHint(c)}</span></div>
    <ol class="grid">${m.chapters.map((ch) => `<li class="card"><div><p class="no">Chapter ${ch.n}</p><h3>${titleLink(c, ch)}</h3></div>${ch.links.length ? `<ul>${kindLinks(ch, 'chip', true, c)}</ul>` : ''}</li>`).join('\n')}</ol>
  </section>` : '';
  const rest = restIds(c).map((id) => id === 'about'
    ? `<section aria-labelledby="about-h">\n      <h2 id="about-h">${esc(aboutHeading(c))}</h2>\n      ${paras(m.about?.paragraphs ?? [], 'desc')}\n      ${aboutMore(c)}\n    </section>`
    : id === 'pages' ? `<section class="pages" aria-labelledby="pages-h">\n      <h2 id="pages-h">${esc(pagesHeading(c))}</h2>\n      ${pagesList(c, 'chip')}\n    </section>`
    : `<section aria-labelledby="ins-h">\n      <h2 id="ins-h">${esc(c.h('instructor', 'Instructor'))}</h2>\n      <p><b>${esc(m.instructor?.name ?? '')}</b></p>${roleLine(m.instructor!) ? `<p class="role">${roleLine(m.instructor!)}</p>` : ''}${paras(m.instructor?.bio ?? [])}\n    </section>`).join('\n    ');
  const lic = c.on('licence') && (m.licence || m.citation);
  const left = lic ? `<div class="lic">${licenceBadge(c)}${m.citation ? `<span class="cite">${linkify(m.citation)}</span>` : ''}</div>` : '';
  const right = [c.on('licence') && m.adapt ? `<span class="no-print">${adaptLink(c)}</span>` : '', updatedText(c) ? `<span>${updatedText(c)}</span>` : '', credit(c)].filter(Boolean).join('');
  const lone = loneAnnouncement(c, 'strip');
  const centreTop = semFirst(c) ? sem || lone : lone;
  const centreBottom = semFirst(c) ? '' : sem;
  return `<header class="mast">
  <div class="wrap">
    <div><h1>${esc(m.title)}</h1>${c.on('header') ? metaLine(c, false) : ''}${printUrl(c)}</div>
    ${c.on('header') ? who : ''}
  </div>
</header>
${centreTop}
<main class="wrap" id="main">
  ${chapters}
  ${rest ? `<div class="lower">\n    ${rest}\n  </div>` : ''}
</main>
${centreBottom}
${left || right ? `<footer>\n  <div class="wrap">\n    ${left}\n    ${right ? `<div class="lic">${right}</div>` : ''}\n  </div>\n</footer>` : ''}`;
}

// ── template: Sidebar ───────────────────────────────────────────────────────
const SIDEBAR_CSS = `
.layout{display:grid;grid-template-columns:minmax(19rem,23rem) minmax(0,1fr);grid-template-areas:"side head" "side sem" "side rest";
  max-width:84rem;margin:0 auto;column-gap:clamp(2rem,5vw,4.5rem);padding-right:clamp(1.25rem,4vw,3rem)}
.layout.noside{grid-template-columns:minmax(0,1fr);grid-template-areas:"head" "sem" "rest";padding-left:clamp(1.25rem,4vw,3rem)}
.mast{grid-area:head;padding-top:clamp(2rem,5vw,3.5rem)}
.mast h1{font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-track);font-size:clamp(2.1rem,5vw,3rem);line-height:1.05}
.meta{display:flex;flex-wrap:wrap;gap:.2rem 1rem;margin-top:.6rem;color:var(--soft)}
.side{grid-area:side;align-self:start;position:sticky;top:0;max-height:100vh;overflow-y:auto;overscroll-behavior:contain;
  background:var(--surface-2);border-right:1px solid var(--border);padding:1.6rem 1.25rem 2rem 1.5rem;min-height:100vh}
.side h2{font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-track);font-size:1.15rem;display:flex;justify-content:space-between;align-items:baseline}
.side h2 span{font:500 .85rem var(--font-body);color:var(--muted);letter-spacing:0}
.side .hint{font-size:.84rem;color:var(--muted);margin-top:.15rem}
.side ol{margin-top:.5rem}
.side .t a{padding-block:.2rem;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.side li.ch{display:grid;align-items:baseline;grid-template-columns:1.9rem 1fr;padding:.6rem 0;border-top:1px solid var(--border-soft)}
.side li.ch:first-child{border-top:0}
.side .n{color:var(--muted);font-size:.9rem;line-height:1.5}
.side .t{font-family:var(--font-title);font-weight:600;font-size:.98rem;line-height:1.35;color:var(--heading)}
.side ul{display:flex;flex-wrap:wrap;gap:0 .9rem;margin-top:.1rem}
.side ul a{display:inline-block;padding:.2rem 0;font-size:.875rem}
.jumpbar{display:none}
.main{display:contents}
.sem{grid-area:sem;margin-top:2rem}
.panel{background:var(--surface);border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow-soft);padding:1.3rem clamp(1rem,3vw,1.6rem) 1.4rem}
.panel .head{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;flex-wrap:wrap}
.panel h2{font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-track);font-size:1.35rem}
.panel .term{color:var(--soft);font-size:.95rem}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(13rem,1fr));gap:.6rem;margin-top:1rem}
.tile{display:flex;gap:.75rem;align-items:flex-start;padding:.75rem .85rem;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);text-decoration:none;color:var(--text);min-height:3.5rem}
.tile .ic{color:var(--accent);margin-top:.2rem;width:1.15rem;height:1.15rem}
.tile b{display:block;color:var(--link);font-weight:600}
.tile small{display:block;color:var(--soft);font-size:.84rem;line-height:1.4}
.tile:hover{border-color:var(--accent)}
.tile:hover b{color:var(--link-hover)}
.rest{grid-area:rest;padding-bottom:3rem}
.rest section{margin-top:2.4rem;max-width:44rem}
.rest h2{font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-track);font-size:1.2rem;margin-bottom:.55rem}
.rest p+p{margin-top:.5rem}
.more{display:inline-flex;align-items:center;gap:.4rem;margin-top:.55rem;padding:.3rem 0;font-weight:600}
.role{color:var(--soft)}
footer{margin-top:2.6rem;padding-top:1.3rem;border-top:1px solid var(--border);font-size:.9rem;color:var(--soft);display:grid;gap:.7rem;max-width:44rem}
footer .lic{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center}
@media (max-width:60rem){
  .layout,.layout.noside{grid-template-columns:minmax(0,1fr);grid-template-areas:"head" "jump" "sem" "side" "rest";padding:0}
  .mast,.sem,.rest{padding-inline:clamp(1rem,4vw,2rem)}
  .mast{padding-top:1.4rem;padding-bottom:1rem}
  .jumpbar{grid-area:jump;display:block;position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 94%,transparent);
    backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border-block:1px solid var(--border)}
  .jumpbar ul{display:flex;gap:.25rem;padding:.3rem clamp(.5rem,3vw,1.5rem);overflow-x:auto}
  .jumpbar a{display:flex;align-items:center;min-height:2.75rem;padding:0 .8rem;border-radius:8px;font-weight:600;text-decoration:none;white-space:nowrap}
  .jumpbar a:hover{background:var(--wash)}
  .sem{margin-top:1.1rem;scroll-margin-top:3.6rem}
  .side{position:static;max-height:none;min-height:0;overflow:visible;border-right:0;border-block:1px solid var(--border);margin-top:1.6rem;padding:1.3rem clamp(1rem,4vw,2rem) 1.2rem;scroll-margin-top:3.4rem}
  .side ul a{padding:.35rem 0;font-size:.92rem}
  .rest section{scroll-margin-top:3.6rem}
  .tiles{grid-template-columns:1fr 1fr}
}
@media (min-width:40rem) and (max-width:60rem){
  .side ol{columns:2;column-gap:2rem}
  .side li.ch{break-inside:avoid}
  footer{padding-inline:0}
}
@media (max-width:26rem){ .tile small{display:none} .tile{min-height:0;align-items:center} .tile .ic{margin-top:0} }
@media print{
  .layout{display:block;padding:0;max-width:none}
  .side{position:static;max-height:none;min-height:0;border:0;padding:0;margin-top:12pt}
  .side ol{columns:2;column-gap:10mm}
  .panel{box-shadow:none;padding:6pt 8pt}
  .tiles{grid-template-columns:repeat(5,1fr)}
  .tile small{display:none}
}`;

function sidebar(c: Ctx): string {
  const m = c.m;
  const showSide = hasChapters(c);
  const semOn = hasSem(c);
  const restList = restIds(c);
  const sem = semOn ? `<div class="sem" id="sem">
  <section class="panel" aria-labelledby="sem-h">
    <div class="head"><h2 id="sem-h">${esc(c.h('semester', 'This semester'))}</h2>${m.term ? `<span class="term">${esc(m.term)}</span>` : ''}</div>
    ${m.semester.length ? `<ul class="tiles">${m.semester.map((s) => { const i = semesterIcon(s.label); c.icons.add(i); return `<li><a class="tile" href="${esc(s.href)}">${ic(i)}<span><b>${esc(s.label)}</b>${s.note ? `<small>${esc(s.note)}</small>` : ''}</span></a></li>`; }).join('')}</ul>` : ''}${announcementBox(c)}
  </section>
</div>` : (c.on('announcement') && m.announcement ? `<div class="sem" id="sem"><section class="panel" aria-label="${esc(c.h('announcement', 'Latest announcement'))}">${announcementBox(c)}</section></div>` : '');
  const side = showSide ? `<nav class="side" id="chapters" aria-labelledby="ch-h">
  <h2 id="ch-h">${esc(c.h('chapters', 'Chapters'))} <span>${m.chapters.length}</span></h2>
  ${m.kinds[0] ? `<p class="hint">Each title opens its ${esc(inSentence(m.kinds[0].label))}.</p>` : ''}
  <ol>${m.chapters.map((ch) => `<li class="ch"><span class="n" aria-hidden="true">${ch.n}</span><div><p class="t">${vh(`Chapter ${ch.n}: `)}${titleLink(c, ch)}</p>${ch.links.length ? `<ul>${kindLinks(ch)}</ul>` : ''}</div></li>`).join('\n')}</ol>
</nav>` : '';
  const jumps = [sem ? `<li><a href="#sem">${esc(semOn ? c.h('semester', 'This semester') : c.h('announcement', 'Latest announcement'))}</a></li>` : '', showSide ? `<li><a href="#chapters">${esc(c.h('chapters', 'Chapters'))}</a></li>` : '', restList[0] ? `<li><a href="#${restList[0]}">${esc(restList[0] === 'about' ? 'About' : restList[0] === 'pages' ? pagesHeading(c) : c.h('instructor', 'Instructor'))}</a></li>` : ''].filter(Boolean);
  const rest = restList.map((id) => id === 'about'
    ? `<section id="about" aria-labelledby="about-h"><h2 id="about-h">${esc(aboutHeading(c))}</h2>${paras(m.about?.paragraphs ?? [])}${aboutMore(c)}</section>`
    : id === 'pages' ? `<section id="pages" class="pages" aria-labelledby="pages-h"><h2 id="pages-h">${esc(pagesHeading(c))}</h2>${pagesList(c)}</section>`
    : `<section id="instructor" aria-labelledby="ins-h"><h2 id="ins-h">${esc(c.h('instructor', 'Instructor'))}</h2><p><b>${esc(m.instructor?.name ?? '')}</b></p>${roleLine(m.instructor!) ? `<p class="role">${roleLine(m.instructor!)}</p>` : ''}${paras(m.instructor?.bio ?? [])}</section>`).join('\n  ');
  const lic = c.on('licence') && (m.licence || m.adapt || m.citation);
  const footer = [
    lic && (m.licence || m.adapt) ? `<div class="lic">${licenceBadge(c)}${m.adapt ? `<span class="no-print">${adaptLink(c)}</span>` : ''}</div>` : '',
    lic && m.citation ? `<p class="cite">${linkify(m.citation)}</p>` : '',
    updatedText(c) ? `<p>${updatedText(c)}</p>` : '',
    credit(c),
  ].filter(Boolean);
  return `<div class="layout${showSide ? '' : ' noside'}">
<header class="mast">
  <h1>${esc(m.title)}</h1>
  ${c.on('header') ? metaLine(c, false) : ''}
  ${printUrl(c)}
</header>
${jumps.length > 1 ? `<nav class="jumpbar" aria-label="On this page"><ul>\n  ${jumps.join('')}\n</ul></nav>` : ''}
${side}
<main class="main" id="main">
${sem}
<div class="rest">
  ${rest}
  ${footer.length ? `<footer>\n    ${footer.join('\n    ')}\n  </footer>` : ''}
</div>
</main>
</div>`;
}

// ── template: Compact ───────────────────────────────────────────────────────
const compactCss = (extra: number): string => `
.page{max-width:62rem;margin:0 auto;padding:clamp(1rem,3vw,2rem) clamp(1rem,3vw,2rem) 2rem}
.mast{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:.3rem 2rem;padding-bottom:.7rem;border-bottom:2px solid var(--heading)}
.mast h1{font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-track);font-size:clamp(1.6rem,4vw,2.1rem);line-height:1.1}
.meta{display:flex;flex-wrap:wrap;gap:.1rem 1rem;color:var(--soft);font-size:.92rem}
.sem{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .9rem;padding:.55rem 0;border-bottom:1px solid var(--border);font-size:.95rem}
.sem h2{font:700 .95rem/1.4 var(--font-body);color:var(--heading)}
.sem h2 span{font-weight:500;color:var(--soft)}
.sem ul{display:flex;flex-wrap:wrap;gap:0 .9rem}
.sem a{display:inline-block;padding:.35rem 0;font-weight:600}
.sem .latest{flex-basis:100%;margin:.2rem 0 .3rem}
table{width:100%;border-collapse:collapse;margin-top:.9rem;font-size:.95rem}
.cap-note{font:400 .84rem/1.4 var(--font-body);color:var(--muted);letter-spacing:0}
caption{text-align:left;font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-track);font-size:1.15rem;color:var(--heading);padding-bottom:.35rem}
th,td{text-align:left;vertical-align:baseline;padding:.32rem .5rem;border-bottom:1px solid var(--border-soft)}
thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
thead th{font:600 .8rem/1.3 var(--font-body);color:var(--muted);border-bottom:1px solid var(--border-strong);padding-block:.3rem}
td.n{width:2.2rem;color:var(--muted);text-align:right;padding-left:0}
th[scope=row]{font-family:var(--font-title);font-weight:600;color:var(--heading)}
th[scope=row] a{padding-block:.2rem;-webkit-box-decoration-break:clone;box-decoration-break:clone}
td.k{white-space:nowrap;width:1%}
td.k a{display:inline-block;padding:.15rem 0}
tbody tr:hover{background:var(--surface-2)}
.foot{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:1rem 2rem;margin-top:1.4rem;padding-top:.9rem;border-top:2px solid var(--heading);font-size:.88rem;color:var(--soft);line-height:1.5}
.foot h2{font:700 .88rem/1.4 var(--font-body);color:var(--heading);margin-bottom:.2rem}
.foot p+p{margin-top:.3rem}
.foot b{color:var(--text)}
.foot .badge{margin-bottom:.35rem}
@media (max-width:44rem){
  thead{display:none}
  table,tbody,tr,td,th,caption{display:block}
  tr{display:grid;grid-template-columns:1.4rem repeat(${Math.max(1, extra)},max-content) 1fr;column-gap:1.1rem;padding:.55rem 0;border-bottom:1px solid var(--border-soft)}
  th,td{border:0;padding:0}
  th[scope=row]{grid-column:2/-1}
  td.n{grid-row:1/span 2;width:auto;text-align:left}
  td.k{grid-row:2;width:auto}
  td.k a{padding:.35rem 0}
  .foot{grid-template-columns:1fr}
  .cap-note{display:block;margin-top:.1rem}
  .cap-note .dot{display:none}
}
@media print{
  @page{size:auto;margin:12mm}
  body{font-size:9.5pt}
  .page{max-width:none;padding:0}
  .print-url{font-size:8.5pt}
  th,td{padding:1.8pt 4pt}
  .foot p+p{margin-top:1pt}
  .sem a,td.k a{padding:0}
  .foot{font-size:8.5pt}
}`;

function compact(c: Ctx): string {
  const m = c.m;
  const extra = m.kinds.slice(1);
  const sem = hasSem(c) ? `<section class="sem" aria-labelledby="sem-h">
  <h2 id="sem-h">${esc(c.h('semester', 'This semester'))}${m.term ? ` <span>· ${esc(m.term)}</span>` : ''}</h2>
  ${m.semester.length ? `<ul>${m.semester.map((s) => `<li><a href="${esc(s.href)}">${esc(s.label)}</a></li>`).join('')}</ul>` : ''}${announcementBox(c)}
</section>` : '';
  const rows = m.chapters.map((ch) => `<tr><td class="n">${ch.n}</td><th scope="row">${titleLink(c, ch)}</th>${extra.map((k) => {
    const l = ch.links.find((x) => x.kind === k.name);
    return `<td class="k">${l ? `<a href="${esc(l.href)}">${esc(l.label)}${vh(`: ${ch.title}`)}</a>` : ''}</td>`;
  }).join('')}</tr>`).join('\n');
  const first = m.kinds[0];
  const table = hasChapters(c) ? `<table id="chapters">
  <caption>${esc(c.h('chapters', 'Chapters'))} <span class="cap-note"><span class="dot" aria-hidden="true">· </span>${countHint(c)}</span></caption>
  <thead><tr><th scope="col"><span class="vh">Number</span></th><th scope="col">${first ? `Chapter (opens the ${esc(inSentence(first.label))})` : 'Chapter'}</th>${extra.map((k) => `<th scope="col">${esc(k.label)}</th>`).join('')}</tr></thead>
  <tbody>
${rows}
  </tbody>
</table>` : '';
  const rest = restIds(c).map((id) => id === 'about'
    ? `<section aria-labelledby="about-h"><h2 id="about-h">${esc(aboutHeading(c))}</h2>${(m.about?.paragraphs ?? []).map((p, i, a) => `<p>${esc(p)}${i === a.length - 1 && m.about?.href ? ` <a class="no-print tap" href="${esc(m.about.href)}">Full page${vh(`: ${aboutHeading(c)}`)}</a>` : ''}</p>`).join('')}</section>`
    : id === 'pages' ? `<section class="pages" aria-labelledby="pages-h"><h2 id="pages-h">${esc(pagesHeading(c))}</h2>${pagesList(c)}</section>`
    : `<section aria-labelledby="ins-h"><h2 id="ins-h">${esc(c.h('instructor', 'Instructor'))}</h2><p><b>${esc(m.instructor?.name ?? '')}</b>${m.instructor?.title ? `<br>${esc(m.instructor.title)}` : ''}${m.instructor?.affiliation ? `<br>${esc(m.instructor.affiliation)}` : ''}</p>${paras(m.instructor?.bio ?? [])}</section>`);
  const lic = c.on('licence') && (m.licence || m.citation || m.adapt);
  const tail = [
    lic ? `<h2 id="lic-h">${esc(c.h('licence', 'Licence & how to cite'))}</h2>` : '',
    lic ? licenceBadge(c) : '',
    lic && m.citation ? `<p>${linkify(m.citation)}</p>` : '',
    lic && m.adapt ? `<p class="no-print">${adaptLink(c)}</p>` : '',
    updatedText(c) ? `<p>${updatedText(c)}</p>` : '',
    credit(c),
  ].filter(Boolean).join('');
  if (tail) rest.push(lic ? `<section aria-labelledby="lic-h">${tail}</section>` : `<section>${tail}</section>`);
  const centre = semFirst(c) ? [sem, loneAnnouncement(c, 'sem'), table] : [loneAnnouncement(c, 'sem'), table, sem];
  return `<div class="page">
<header class="mast">
  <h1>${esc(m.title)}</h1>
  ${c.on('header') ? metaLine(c, true) : ''}
</header>
${printUrl(c, m.updated && c.on('updated') ? ` · Updated ${esc(dateText(m.updated, m.lang))}` : '')}
<main id="main">
${centre.filter(Boolean).join('\n')}
</main>
${rest.length ? `<footer class="foot">\n  ${rest.join('\n  ')}\n</footer>` : ''}
</div>`;
}

// ── (0.5) the course pages' CSS, per template (appended only when they are drawn) ──
/** Classic: a row of links under its heading, like This semester's. */
const CLASSIC_PAGES_CSS = `
.pages ul{display:flex;flex-wrap:wrap;gap:.1rem 1.6rem;margin-top:.6rem}
.pages a{display:inline-block;padding:.35rem 0;font-weight:600}
@media print{.pages a{padding:0}}`;
/** Cards: the chapters' chips, in the lower band beside About and the instructor. */
const CARDS_PAGES_CSS = `
.pages ul{display:flex;flex-wrap:wrap;gap:.4rem}
@media print{.pages .chip{min-height:0;padding:0 4pt}}`;
/** Sidebar: a list in the main column, after About. */
const SIDEBAR_PAGES_CSS = `
.pages ul{display:flex;flex-wrap:wrap;gap:0 1.4rem}
.pages a{display:inline-block;padding:.3rem 0;font-weight:600}
@media print{.pages a{padding:0}}`;
/** Compact: a short list in the footer's grid (a fourth column on a wide screen), as dense as the rest. */
const COMPACT_PAGES_CSS = `
@media (min-width:44.01rem){.foot{grid-template-columns:1.5fr 1fr 1fr 1fr}}
.pages a{display:inline-block;padding:.15rem 0}
@media (max-width:44rem){.pages a{padding:.35rem 0}}
@media print{.pages a{padding:0}}`;

/** The front page's HTML (deterministic: the same model gives the same bytes). */
export function frontPageHtml(m: FrontModel): string {
  const set = new Set(m.order);
  const ctx: Ctx = { m, on: (id) => set.has(id), h: (id, d) => m.headings[id] ?? d, icons: new Set<string>() };
  switch (m.template) {
    case 'classic': { const body = classic(ctx); return page(m, withPages(ctx, CLASSIC_CSS, CLASSIC_PAGES_CSS), body, ctx); }
    case 'cards': { const body = cards(ctx); return page(m, withPages(ctx, CARDS_CSS, CARDS_PAGES_CSS), body, ctx); }
    case 'sidebar': { const body = sidebar(ctx); return page(m, withPages(ctx, SIDEBAR_CSS, SIDEBAR_PAGES_CSS), body, ctx); }
    case 'compact': { const body = compact(ctx); return page(m, withPages(ctx, compactCss(m.kinds.length - 1), COMPACT_PAGES_CSS), body, ctx); }
  }
}
