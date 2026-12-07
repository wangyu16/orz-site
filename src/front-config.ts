/**
 * (0.4) The front page's config (spec §3.2 `index.template`, `index.blocks`,
 * `index.data`, `credit`; §5.1): validation and defaults. Every value is
 * plain text, bounded, and escaped when drawn; every href is relative or
 * https. A block id this orz-site does not draw is KEPT (and ignored): a
 * newer host may add blocks, and an older orz-site must still build.
 */
import { sitePathProblem } from './paths.js';
import { FRONT_BLOCK_IDS, FRONT_TEMPLATES, type CreditConfig, type FrontBlock, type FrontData, type FrontLink, type FrontPageLink, type FrontTemplate } from './types.js';

type Bad = (key: string, message: string) => void;
type Unknown = (obj: Record<string, unknown>, known: readonly string[], prefix: string) => void;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The limits of the front page's text (UTF-16 code units, after collapsing). */
export const FRONT_LIMITS = Object.freeze({
  line: 200, // a title, a name, a label
  short: 120, // a subtitle, a level, a term, a note
  paragraphs: 3000, // a description, an opening (all paragraphs together)
  bio: 1500,
  announcement: 500,
  citation: 1000,
  href: 2048,
  semester: 24,
  chapters: 1000,
  chapterPages: 20,
  pages: 200, // (0.5) index.data.pages
  blocks: 50,
  kinds: 10,
});

const BAD_CHAR = /[\p{Cc}\p{Cs}\u2028\u2029]|(?![\u200c\u200d])\p{Cf}/u;
const VISIBLE = /[^\p{Z}\p{C}\p{M}]/u;

/** A plain-text value as the page shows it (runs of spaces and line breaks collapsed, trimmed), or why it is not valid. */
export function frontText(v: unknown, max: number): { text: string } | { problem: string } {
  if (typeof v !== 'string') return { problem: 'must be a string (plain text)' };
  const text = v.replace(/[\t\n\r ]+/g, ' ').trim();
  if (text === '') return { problem: 'is empty' };
  if (text.length > max) return { problem: `is longer than ${max} characters (UTF-16 code units)` };
  if (BAD_CHAR.test(text)) return { problem: 'holds a control or format character' };
  if (!VISIBLE.test(text)) return { problem: 'has nothing visible' };
  return { text };
}

/** Plain text in paragraphs (a blank line between them); each paragraph collapsed; `max` counts all of them. */
export function frontParagraphs(v: unknown, max: number): { paragraphs: string[] } | { problem: string } {
  if (typeof v !== 'string') return { problem: 'must be a string (plain text; a blank line between paragraphs)' };
  const paragraphs = v.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/).map((p) => p.replace(/[\t\n ]+/g, ' ').trim()).filter((p) => p !== '');
  if (paragraphs.length === 0) return { problem: 'is empty' };
  if (paragraphs.length > 20) return { problem: 'has more than 20 paragraphs' };
  if (paragraphs.join('').length > max) return { problem: `is longer than ${max} characters (UTF-16 code units)` };
  for (const p of paragraphs) {
    if (BAD_CHAR.test(p)) return { problem: 'holds a control or format character' };
  }
  if (!paragraphs.some((p) => VISIBLE.test(p))) return { problem: 'has nothing visible' };
  return { paragraphs };
}

/**
 * Why a front page href is not valid, or null: relative (no scheme; resolved
 * against the site root, a text path mapped to its page) or absolute `https:`
 * with a host; 1–2048 code units, no whitespace, backslash or control
 * character, not network-path (`//…`) — so never `javascript:`, `data:`,
 * `file:` or `http:`.
 */
export function frontHrefProblem(v: unknown): string | null {
  if (typeof v !== 'string') return 'must be a string (a relative path or an https URL)';
  if (v.length === 0 || v.length > FRONT_LIMITS.href) return `must be 1–${FRONT_LIMITS.href} characters`;
  if (/[\s\\\p{Cc}]/u.test(v)) return 'must not hold whitespace, a backslash or a control character';
  if (v.startsWith('//')) return 'must not start with // (write https://…)';
  const scheme = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(v);
  if (scheme) {
    if ((scheme[1] as string).toLowerCase() !== 'https') return 'must be relative or an https URL';
    let u: URL;
    try { u = new URL(v); } catch { return 'is not a valid URL'; }
    if (!u.hostname) return 'must name a host';
    if (u.username || u.password) return 'must not hold credentials';
  }
  return null;
}

/** The default block list (owner 2026-11-28): the announcement is off by default. */
export function defaultBlocks(): FrontBlock[] {
  return [
    { id: 'header', on: true, options: {} },
    { id: 'semester', on: true, options: {} },
    { id: 'chapters', on: true, options: {} },
    { id: 'description', on: true, options: {} },
    { id: 'about', on: true, options: {} },
    { id: 'instructor', on: true, options: {} },
    { id: 'licence', on: true, options: {} },
    { id: 'updated', on: true, options: {} },
    { id: 'announcement', on: false, options: {} },
  ];
}

const BLOCK_ID = /^[a-z][a-z0-9-]{0,39}$/;
const KIND_NAME = /^[^/\\]+(?:\/[^/\\]+)*$/;
const OPTIONS: Record<string, readonly string[]> = {
  header: [],
  updated: [],
  semester: ['heading'],
  about: ['heading'],
  description: ['heading'],
  instructor: ['heading'],
  licence: ['heading'],
  announcement: ['heading'],
  pages: ['heading'],
  chapters: ['heading', 'kinds', 'labels'],
};

/** `index.template`, `index.blocks`, `index.data` (in the `index` object). */
export function validateFrontIndex(v: Record<string, unknown>, bad: Bad, unknown: Unknown): { template?: FrontTemplate | null; blocks?: FrontBlock[] | null; data?: FrontData | null } {
  const out: { template?: FrontTemplate | null; blocks?: FrontBlock[] | null; data?: FrontData | null } = {};
  if ('template' in v) {
    const t = v.template;
    if (t === null) out.template = null;
    else if (typeof t !== 'string' || !(FRONT_TEMPLATES as readonly string[]).includes(t)) bad('index.template', `must be null or one of ${FRONT_TEMPLATES.map((x) => `"${x}"`).join(', ')}`);
    else out.template = t as FrontTemplate;
  }
  if ('blocks' in v && v.blocks !== null) {
    const b = validateBlocks(v.blocks, bad, unknown);
    if (b) out.blocks = b;
  } else if ('blocks' in v) out.blocks = null;
  if ('data' in v && v.data !== null) {
    const d = validateData(v.data, bad, unknown);
    if (d) out.data = d;
  } else if ('data' in v) out.data = null;
  return out;
}

function validateBlocks(raw: unknown, bad: Bad, unknown: Unknown): FrontBlock[] | null {
  if (!Array.isArray(raw)) { bad('index.blocks', 'must be null or a list of blocks, e.g. [{ "id": "header" }, { "id": "chapters", "kinds": ["study-guide", "slides"] }]'); return null; }
  if (raw.length > FRONT_LIMITS.blocks) { bad('index.blocks', `has more than ${FRONT_LIMITS.blocks} entries`); return null; }
  const out: FrontBlock[] = [];
  const seen = new Set<string>();
  let valid = true;
  raw.forEach((e, i) => {
    const key = `index.blocks[${i}]`;
    if (!isObject(e)) { bad(key, 'must be an object { "id": "…", "on"?: true|false, …options }'); valid = false; return; }
    const id = e.id;
    if (typeof id !== 'string' || !BLOCK_ID.test(id)) { bad(`${key}.id`, 'must be a block id (lower-case letters, digits, -; e.g. "chapters")'); valid = false; return; }
    if (seen.has(id)) { bad(`${key}.id`, `"${id}" is listed twice (a block has one place on the page)`); valid = false; return; }
    seen.add(id);
    if ('on' in e && typeof e.on !== 'boolean') { bad(`${key}.on`, 'must be true or false'); valid = false; return; }
    const on = e.on !== false;
    const known = (FRONT_BLOCK_IDS as readonly string[]).includes(id);
    const rest: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(e)) if (k !== 'id' && k !== 'on') rest[k] = val;
    if (!known) { out.push({ id, on, options: rest }); return; } // a newer host's block: kept, never drawn, never refused
    const allowed = OPTIONS[id] as readonly string[];
    unknown(rest, allowed, `${key}.`);
    const options: FrontBlock['options'] = {};
    if ('heading' in rest && allowed.includes('heading')) {
      const h = frontText(rest.heading, FRONT_LIMITS.line);
      if ('problem' in h) { bad(`${key}.heading`, h.problem); valid = false; } else options.heading = h.text;
    }
    if ('kinds' in rest && allowed.includes('kinds')) {
      const k = rest.kinds;
      if (!Array.isArray(k) || k.length === 0 || k.length > FRONT_LIMITS.kinds) { bad(`${key}.kinds`, `must be a list of 1–${FRONT_LIMITS.kinds} page kinds (the folders the pages sit in, e.g. ["study-guide", "slides"])`); valid = false; } else {
        const kinds: string[] = [];
        k.forEach((x, j) => {
          if (typeof x !== 'string' || !KIND_NAME.test(x) || sitePathProblem(x) !== null) { bad(`${key}.kinds[${j}]`, 'must be a folder of the site, e.g. "study-guide"'); valid = false; return; }
          if (kinds.includes(x)) { bad(`${key}.kinds[${j}]`, `"${x}" is listed twice`); valid = false; return; }
          kinds.push(x);
        });
        options.kinds = kinds;
      }
    }
    if ('labels' in rest && allowed.includes('labels')) {
      const l = rest.labels;
      if (!isObject(l)) { bad(`${key}.labels`, 'must be an object of page kind (folder) → its label, e.g. { "practice": "Practice questions" }'); valid = false; } else {
        const labels: Record<string, string> = {};
        for (const name of Object.keys(l).sort()) {
          const t = frontText(l[name], FRONT_LIMITS.short);
          if (!KIND_NAME.test(name) || sitePathProblem(name) !== null) { bad(`${key}.labels`, `${JSON.stringify(name)} is not a folder of the site`); valid = false; continue; }
          if ('problem' in t) { bad(`${key}.labels.${name}`, t.problem); valid = false; } else labels[name] = t.text;
        }
        options.labels = labels;
      }
    }
    out.push({ id, on, options });
  });
  return valid ? out : null;
}

const DATA_KEYS = ['title', 'subtitle', 'level', 'term', 'description', 'about', 'instructor', 'semester', 'announcement', 'licence', 'citation', 'adapt', 'updated', 'chapters', 'pages'] as const;

function validateData(raw: unknown, bad: Bad, unknown: Unknown): FrontData | null {
  if (!isObject(raw)) { bad('index.data', 'must be null or an object of the site\'s facts (title, subtitle, description, instructor, semester, …)'); return null; }
  unknown(raw, DATA_KEYS, 'index.data.');
  const d: FrontData = {};
  let valid = true;
  const fail = (key: string, m: string): void => { bad(key, m); valid = false; };
  const text = (key: string, v: unknown, max: number): string | undefined => { const t = frontText(v, max); if ('problem' in t) { fail(key, t.problem); return undefined; } return t.text; };
  const paras = (key: string, v: unknown, max: number): string[] | undefined => { const t = frontParagraphs(v, max); if ('problem' in t) { fail(key, t.problem); return undefined; } return t.paragraphs; };
  const href = (key: string, v: unknown): string | undefined => { const p = frontHrefProblem(v); if (p) { fail(key, p); return undefined; } return v as string; };
  const obj = (key: string, v: unknown, keys: readonly string[], required: readonly string[]): Record<string, unknown> | null => {
    if (!isObject(v)) { fail(key, `must be an object { ${keys.join(', ')} }`); return null; }
    unknown(v, keys, `${key}.`);
    for (const r of required) if (!(r in v)) { fail(`${key}.${r}`, 'required'); return null; }
    return v;
  };
  if ('title' in raw) { const t = text('index.data.title', raw.title, FRONT_LIMITS.line); if (t) d.title = t; }
  if ('subtitle' in raw) { const t = text('index.data.subtitle', raw.subtitle, FRONT_LIMITS.short); if (t) d.subtitle = t; }
  if ('level' in raw) { const t = text('index.data.level', raw.level, FRONT_LIMITS.short); if (t) d.level = t; }
  if ('term' in raw) { const t = text('index.data.term', raw.term, FRONT_LIMITS.short); if (t) d.term = t; }
  if ('description' in raw) { const p = paras('index.data.description', raw.description, FRONT_LIMITS.paragraphs); if (p) d.description = p; }
  if ('about' in raw) {
    const a = obj('index.data.about', raw.about, ['href', 'opening'], ['href']);
    if (a) {
      const h = href('index.data.about.href', a.href);
      const o = 'opening' in a ? paras('index.data.about.opening', a.opening, FRONT_LIMITS.paragraphs) : undefined;
      if (h) d.about = { href: h, ...(o ? { opening: o } : {}) };
    }
  }
  if ('instructor' in raw) {
    const a = obj('index.data.instructor', raw.instructor, ['name', 'title', 'affiliation', 'bio'], ['name']);
    if (a) {
      const name = text('index.data.instructor.name', a.name, FRONT_LIMITS.line);
      const title = 'title' in a ? text('index.data.instructor.title', a.title, FRONT_LIMITS.line) : undefined;
      const affiliation = 'affiliation' in a ? text('index.data.instructor.affiliation', a.affiliation, FRONT_LIMITS.line) : undefined;
      const bio = 'bio' in a ? paras('index.data.instructor.bio', a.bio, FRONT_LIMITS.bio) : undefined;
      if (name) d.instructor = { name, ...(title ? { title } : {}), ...(affiliation ? { affiliation } : {}), ...(bio ? { bio } : {}) };
    }
  }
  if ('semester' in raw) {
    const s = raw.semester;
    if (!Array.isArray(s) || s.length > FRONT_LIMITS.semester) fail('index.data.semester', `must be a list of at most ${FRONT_LIMITS.semester} links [{ "label": "Syllabus", "href": "semester/syllabus.md" }]`);
    else {
      const links: FrontLink[] = [];
      s.forEach((e, i) => {
        const key = `index.data.semester[${i}]`;
        const a = obj(key, e, ['label', 'href', 'note'], ['label', 'href']);
        if (!a) return;
        const label = text(`${key}.label`, a.label, FRONT_LIMITS.short);
        const h = href(`${key}.href`, a.href);
        const note = 'note' in a ? text(`${key}.note`, a.note, FRONT_LIMITS.short) : undefined;
        if (label && h) links.push({ label, href: h, ...(note ? { note } : {}) });
      });
      d.semester = links;
    }
  }
  if ('announcement' in raw) {
    const a = obj('index.data.announcement', raw.announcement, ['text', 'href'], ['text']);
    if (a) {
      const t = text('index.data.announcement.text', a.text, FRONT_LIMITS.announcement);
      const h = 'href' in a ? href('index.data.announcement.href', a.href) : undefined;
      if (t) d.announcement = { text: t, ...(h ? { href: h } : {}) };
    }
  }
  if ('licence' in raw) {
    const a = obj('index.data.licence', raw.licence, ['id', 'label', 'href'], ['label']);
    if (a) {
      const id = 'id' in a ? text('index.data.licence.id', a.id, 64) : undefined;
      const label = text('index.data.licence.label', a.label, FRONT_LIMITS.short);
      const h = 'href' in a ? href('index.data.licence.href', a.href) : undefined;
      if (label) d.licence = { ...(id ? { id } : {}), label, ...(h ? { href: h } : {}) };
    }
  }
  if ('citation' in raw) { const t = text('index.data.citation', raw.citation, FRONT_LIMITS.citation); if (t) d.citation = t; }
  if ('adapt' in raw) {
    const a = obj('index.data.adapt', raw.adapt, ['href', 'label'], ['href']);
    if (a) {
      const h = href('index.data.adapt.href', a.href);
      const label = 'label' in a ? text('index.data.adapt.label', a.label, FRONT_LIMITS.short) : undefined;
      if (h) d.adapt = { href: h, ...(label ? { label } : {}) };
    }
  }
  if ('updated' in raw) {
    const u = raw.updated;
    if (typeof u !== 'string' || !isIsoDate(u)) fail('index.data.updated', 'must be a date YYYY-MM-DD');
    else d.updated = u;
  }
  if ('chapters' in raw) {
    const c = raw.chapters;
    if (!Array.isArray(c) || c.length > FRONT_LIMITS.chapters) fail('index.data.chapters', `must be a list of at most ${FRONT_LIMITS.chapters} chapters [{ "title": "Gases", "pages": ["study-guide/gases.md", "slides/gases.slides.md"] }]`);
    else {
      const list: Array<{ title: string; pages: string[] }> = [];
      c.forEach((e, i) => {
        const key = `index.data.chapters[${i}]`;
        const a = obj(key, e, ['title', 'pages'], ['title', 'pages']);
        if (!a) return;
        const title = text(`${key}.title`, a.title, FRONT_LIMITS.line);
        if (!Array.isArray(a.pages) || a.pages.length > FRONT_LIMITS.chapterPages) { fail(`${key}.pages`, `must be a list of at most ${FRONT_LIMITS.chapterPages} text paths`); return; }
        const pages: string[] = [];
        a.pages.forEach((p, j) => {
          if (typeof p !== 'string' || sitePathProblem(p) !== null || !/\.md$/.test(p)) { fail(`${key}.pages[${j}]`, `${JSON.stringify(p)} is not a text path of the site (x.md, x.slides.md, x.paged.md)`); return; }
          if (!pages.includes(p)) pages.push(p);
        });
        if (title) list.push({ title, pages });
      });
      d.chapters = list;
    }
  }
  if ('pages' in raw) {
    const s = raw.pages;
    if (!Array.isArray(s) || s.length > FRONT_LIMITS.pages) fail('index.data.pages', `must be a list of at most ${FRONT_LIMITS.pages} pages [{ "title": "Lab safety", "href": "pages/lab-safety.md" }]`);
    else {
      const links: FrontPageLink[] = [];
      s.forEach((e, i) => {
        const key = `index.data.pages[${i}]`;
        const a = obj(key, e, ['title', 'href'], ['title', 'href']);
        if (!a) return;
        const title = text(`${key}.title`, a.title, FRONT_LIMITS.line);
        const h = href(`${key}.href`, a.href);
        if (title && h) links.push({ title, href: h });
      });
      d.pages = links;
    }
  }
  return valid ? d : null;
}

/** A real calendar date `YYYY-MM-DD`. */
export function isIsoDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]); const mo = Number(m[2]); const da = Number(m[3]);
  if (mo < 1 || mo > 12 || da < 1) return false;
  const days = [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1] as number;
  return da <= days;
}

/** `credit`: null, or `{ text, href, logo? }`. */
export function validateCredit(raw: unknown, bad: Bad, unknown: Unknown): { credit: CreditConfig | null } | null {
  if (raw === null) return { credit: null };
  if (!isObject(raw)) { bad('credit', 'must be null or { "text": "Made with …", "href": "https://…", "logo"?: "orz" }'); return null; }
  unknown(raw, ['text', 'href', 'logo'], 'credit.');
  let valid = true;
  if (!('text' in raw)) { bad('credit.text', 'required (the link\'s words)'); valid = false; }
  if (!('href' in raw)) { bad('credit.href', 'required (an https URL)'); valid = false; }
  if (!valid) return null;
  const t = frontText(raw.text, FRONT_LIMITS.short);
  if ('problem' in t) { bad('credit.text', t.problem); valid = false; }
  const hp = frontHrefProblem(raw.href);
  if (hp) { bad('credit.href', hp); valid = false; } else if (!/^https:/i.test(raw.href as string)) { bad('credit.href', 'must be an https URL'); valid = false; }
  if ('logo' in raw && raw.logo !== null && raw.logo !== 'orz') { bad('credit.logo', 'must be "orz" (the orz family mark) or null'); valid = false; }
  if (!valid || 'problem' in t) return null;
  return { credit: { text: t.text, href: raw.href as string, logo: raw.logo === 'orz' ? 'orz' : null } };
}
