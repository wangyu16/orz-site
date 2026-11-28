/**
 * `orz-site.json` (spec §3): parse, validate (unknown keys are errors), apply
 * defaults. The config format (`format: 1`) is independent of the package
 * version. The published JSON Schema is `schema/site-1.json`; this validator
 * is the one the builder runs (no schema library: Node and the browser parse
 * the same way with no dependency), and a test keeps the two in agreement.
 */
import { validateCredit, validateFrontIndex } from './front-config.js';
import { globProblem } from './glob.js';
import { byCodeUnits, sitePathProblem } from './paths.js';
import { KINDS, type Finding, type Kind, type Naming, type SiteConfig, type SiteNavConfig } from './types.js';
import { VERSION } from './version.js';

/** The config file's name at the site root. */
export const CONFIG_FILE = 'orz-site.json';
/** The config formats this orz-site reads. */
export const CONFIG_FORMAT = 1;
/** The schema URL `init` writes into `$schema`. */
export const SCHEMA_URL = `https://cdn.jsdelivr.net/npm/orz-site@${VERSION.split('.').slice(0, 2).join('.')}/schema/site-1.json`;

/** The defaults of every key but `format` and `carriers` (§3.2). */
export function defaultConfig(): SiteConfig {
  return {
    format: 1,
    carriers: {},
    delivery: 'cdn',
    inline: [],
    naming: 'family',
    readerCopy: false,
    nav: null,
    baseUrl: null,
    includes: { allowedHosts: [], network: true, missing: 'error' },
    links: { missing: 'error' },
    exclude: [],
    texts: true,
    index: { mode: 'auto', title: null, theme: null, lang: 'en', template: null, blocks: null, data: null },
    sitemap: true,
    notFound: null,
    credit: null,
  };
}

const TOP_KEYS = ['$schema', 'format', 'carriers', 'delivery', 'inline', 'naming', 'readerCopy', 'nav', 'baseUrl', 'includes', 'links', 'exclude', 'texts', 'index', 'sitemap', 'notFound', 'credit'] as const;
const INCLUDE_KEYS = ['allowedHosts', 'network', 'missing'] as const;
const LINK_KEYS = ['missing'] as const;
const INDEX_KEYS = ['mode', 'title', 'theme', 'lang', 'template', 'blocks', 'data'] as const;
/** An exact npm version (no range). */
export const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const HOST = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*(?::\d{1,5})?$/;
const LANG = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Why a naming template is not valid (§3.3), or null. */
export function templateProblem(t: string): string | null {
  const stems = t.split('{stem}').length - 1;
  if (stems !== 1) return 'must hold {stem} exactly once';
  const rest = t.replace('{stem}', '');
  if (!/^[A-Za-z0-9._-]*$/.test(rest)) return 'may hold only {stem} and the characters A-Z a-z 0-9 . _ -';
  if (!t.endsWith('.html')) return 'must end in .html';
  return null;
}

/** The longest reader-copy notice, in UTF-16 code units (the kit's limit, FC-18 §8.2). */
export const READER_NOTICE_MAX = 300;

/**
 * `readerCopy.notice` as the kit stores it (runs of spaces and line breaks
 * collapsed, trimmed), or why it is not valid (§3.2) — the kit's rule
 * (FC-18 §8.2, orz-markdown 2.9.0): 1–300 UTF-16 code units, at least one
 * visible character, no control, format (`\p{Cf}`, but the zero-width
 * joiner and non-joiner) or unpaired surrogate character.
 */
export function readerNotice(v: unknown): { notice: string } | { problem: string } {
  if (typeof v !== 'string') return { problem: 'must be a string' };
  const notice = v.replace(/[\t\n\r ]+/g, ' ').trim();
  if (notice === '') return { problem: 'is empty (leave readerCopy true for the default words)' };
  if (notice.length > READER_NOTICE_MAX) return { problem: `is longer than ${READER_NOTICE_MAX} characters (UTF-16 code units: an emoji counts 2)` };
  if (/[\p{Cc}\p{Cs}\u2028\u2029]|(?![\u200c\u200d])\p{Cf}/u.test(notice)) return { problem: 'holds a control or format character' };
  if (!/[^\p{Z}\p{C}\p{M}]/u.test(notice)) return { problem: 'has nothing visible' };
  return { notice };
}

/** The longest nav title or label, in UTF-16 code units (the kit's limit, FC-18 §8.2 `siteNav`). */
export const NAV_TEXT_MAX = 200;

/**
 * A nav title or label as the kit stores it (spaces collapsed, trimmed), or
 * why it is not valid — the kit's rule (orz-markdown 2.10.0): 1–200 UTF-16
 * code units, something visible, no control or format character (but the
 * zero-width joiner and non-joiner).
 */
export function navText(v: unknown): { text: string } | { problem: string } {
  if (typeof v !== 'string') return { problem: 'must be a string' };
  const text = v.replace(/[\t\n\r ]+/g, ' ').trim();
  if (text === '') return { problem: 'is empty' };
  if (text.length > NAV_TEXT_MAX) return { problem: `is longer than ${NAV_TEXT_MAX} characters (UTF-16 code units)` };
  if (/[\p{Cc}\p{Cs}\u2028\u2029]|(?![\u200c\u200d])\p{Cf}/u.test(text)) return { problem: 'holds a control or format character' };
  if (!/[^\p{Z}\p{C}\p{M}]/u.test(text)) return { problem: 'has nothing visible' };
  return { text };
}

/** The result of {@link validateConfig}. */
export interface ConfigResult { config: SiteConfig | null; findings: Finding[] }

/**
 * Validate a parsed `orz-site.json` (any JSON value) and fill in the
 * defaults. Every problem is a finding with the key named; the config is
 * null when any is an error. A valid non-family `naming` is accepted here;
 * the build refuses it (`naming-unsupported`) when a pinned carrier does not
 * carry it into its files (the kit's `twinLinks`, carriers 1.1).
 */
export function validateConfig(raw: unknown, file = CONFIG_FILE): ConfigResult {
  const findings: Finding[] = [];
  const bad = (key: string, message: string, code = 'bad-config'): void => { findings.push({ code, message: `${key}: ${message}`, path: file, target: key }); };
  if (!isObject(raw)) {
    bad('(root)', 'the config must be a JSON object');
    return { config: null, findings };
  }
  const c = defaultConfig();
  const unknown = (obj: Record<string, unknown>, known: readonly string[], prefix: string): void => {
    for (const k of Object.keys(obj)) {
      if (!known.includes(k)) {
        findings.push({ code: 'unknown-key', message: `${prefix}${k}: not a key of orz-site.json format ${CONFIG_FORMAT} (known: ${known.join(', ')}); a misspelt key must not change what is published`, path: file, target: `${prefix}${k}` });
      }
    }
  };

  // format first: a newer format explains every unknown key after it
  if (!('format' in raw)) bad('format', `required (write "format": ${CONFIG_FORMAT})`);
  else if (typeof raw.format !== 'number' || !Number.isInteger(raw.format) || raw.format < 1) bad('format', `must be the integer ${CONFIG_FORMAT}`);
  else if (raw.format > CONFIG_FORMAT) {
    findings.push({ code: 'newer-config', message: `format ${raw.format} is newer than this orz-site ${VERSION} reads (format ${CONFIG_FORMAT}): install a newer orz-site`, path: file, target: 'format', next: { tool: 'npm', command: 'install', args: ['orz-site@latest'] } });
    return { config: null, findings };
  }
  unknown(raw, TOP_KEYS, '');

  if ('$schema' in raw && typeof raw.$schema !== 'string') bad('$schema', 'must be a string (a URL)');

  if ('carriers' in raw) {
    const v = raw.carriers;
    if (!isObject(v)) bad('carriers', 'must be an object of kind → exact version, e.g. { "md": "1.0.2" }');
    else {
      unknown(v, KINDS, 'carriers.');
      for (const k of KINDS) {
        if (!(k in v)) continue;
        const ver = v[k];
        if (typeof ver !== 'string' || !EXACT_VERSION.test(ver)) bad(`carriers.${k}`, `must be an exact version such as "1.0.0" (no range), got ${JSON.stringify(ver)}`);
        else c.carriers[k] = ver;
      }
    }
  }
  if ('delivery' in raw) {
    if (raw.delivery !== 'cdn' && raw.delivery !== 'inline') bad('delivery', 'must be "cdn" or "inline"');
    else c.delivery = raw.delivery;
  }
  const globs = (key: string, v: unknown): string[] | null => {
    if (!Array.isArray(v)) { bad(key, 'must be a list of globs'); return null; }
    const out: string[] = [];
    v.forEach((g, i) => {
      if (typeof g !== 'string') { bad(`${key}[${i}]`, 'must be a string'); return; }
      const p = globProblem(g);
      if (p) bad(`${key}[${i}]`, `${JSON.stringify(g)}: ${p}`);
      else out.push(g);
    });
    return out;
  };
  if ('inline' in raw) { const g = globs('inline', raw.inline); if (g) c.inline = g; }
  if ('exclude' in raw) { const g = globs('exclude', raw.exclude); if (g) c.exclude = g; }

  if ('naming' in raw) {
    const v = raw.naming;
    if (v === 'family') c.naming = 'family';
    else if (!isObject(v)) bad('naming', 'must be "family" or an object of per-kind templates, e.g. { "md": "{stem}.html" }');
    else {
      unknown(v, KINDS, 'naming.');
      const n: { md?: string; slides?: string; paged?: string } = {};
      let valid = true;
      for (const k of KINDS) {
        if (!(k in v)) continue;
        const t = v[k];
        const p = typeof t !== 'string' ? 'must be a string' : templateProblem(t);
        if (p) { bad(`naming.${k}`, `${JSON.stringify(t)} ${p}`); valid = false; } else n[k] = t as string;
      }
      if (valid) c.naming = n;
    }
  }
  if ('readerCopy' in raw) {
    const v = raw.readerCopy;
    if (v === true || v === false) c.readerCopy = v;
    else if (!isObject(v)) bad('readerCopy', 'must be true, false or { "notice": "…" }');
    else {
      unknown(v, ['notice'], 'readerCopy.');
      if (!('notice' in v)) c.readerCopy = true;
      else {
        const n = readerNotice(v.notice);
        if ('problem' in n) bad('readerCopy.notice', n.problem); else c.readerCopy = n;
      }
    }
  }
  if ('nav' in raw && raw.nav !== null) {
    const v = raw.nav;
    if (!isObject(v)) bad('nav', 'must be null or { "title": "…", "home"?: "index.md", "pages": ["a.md", …], "labels"?: { "a.md": "…" } }');
    else {
      unknown(v, ['title', 'home', 'pages', 'labels'], 'nav.');
      const n: SiteNavConfig = { title: '', home: null, pages: [], labels: {} };
      let valid = true;
      const fail = (key: string, m: string): void => { bad(key, m); valid = false; };
      const t = navText(v.title);
      if (!('title' in v)) fail('nav.title', 'required (the site\'s title, shown on every page)');
      else if ('problem' in t) fail('nav.title', t.problem); else n.title = t.text;
      const textPath = (key: string, p: unknown): string | null => {
        if (typeof p !== 'string') { fail(key, 'must be a text path such as "unit1/notes.md"'); return null; }
        const problem = sitePathProblem(p);
        if (problem) { fail(key, `${JSON.stringify(p)} is not a site path (${problem})`); return null; }
        if (!/\.md$/.test(p)) { fail(key, `${JSON.stringify(p)} is not a text (x.md, x.slides.md, x.paged.md)`); return null; }
        return p;
      };
      if ('home' in v && v.home !== null) { const h = textPath('nav.home', v.home); if (h) n.home = h; }
      if ('pages' in v) {
        if (!Array.isArray(v.pages)) fail('nav.pages', 'must be a list of text paths in reading order');
        else {
          const seen = new Set<string>();
          v.pages.forEach((p, i) => {
            const q = textPath(`nav.pages[${i}]`, p);
            if (!q) return;
            if (seen.has(q)) { fail(`nav.pages[${i}]`, `${q} is listed twice (a page has one place in the order)`); return; }
            seen.add(q); n.pages.push(q);
          });
        }
      }
      if ('labels' in v) {
        if (!isObject(v.labels)) fail('nav.labels', 'must be an object of text path → link text');
        else for (const k of Object.keys(v.labels).sort(byCodeUnits)) {
          if (!textPath(`nav.labels.${k}`, k)) continue;
          const l = navText(v.labels[k]);
          if ('problem' in l) fail(`nav.labels.${k}`, l.problem); else n.labels[k] = l.text;
        }
      }
      if (valid) c.nav = n;
    }
  }
  if ('baseUrl' in raw) {
    const v = raw.baseUrl;
    if (v !== null) {
      const p = baseUrlProblem(v);
      if (p) bad('baseUrl', p); else c.baseUrl = v as string;
    }
  }
  if ('includes' in raw) {
    const v = raw.includes;
    if (!isObject(v)) bad('includes', 'must be an object');
    else {
      unknown(v, INCLUDE_KEYS, 'includes.');
      if ('allowedHosts' in v) {
        if (!Array.isArray(v.allowedHosts)) bad('includes.allowedHosts', 'must be a list of host names');
        else v.allowedHosts.forEach((h, i) => {
          if (typeof h !== 'string' || !HOST.test(h)) bad(`includes.allowedHosts[${i}]`, `${JSON.stringify(h)}: a lower-case host name, optionally with :port (no scheme, no path)`);
          else c.includes.allowedHosts.push(h);
        });
      }
      if ('network' in v) { if (typeof v.network !== 'boolean') bad('includes.network', 'must be true or false'); else c.includes.network = v.network; }
      if ('missing' in v) { if (v.missing !== 'error' && v.missing !== 'warn') bad('includes.missing', 'must be "error" or "warn"'); else c.includes.missing = v.missing; }
    }
  }
  if ('links' in raw) {
    const v = raw.links;
    if (!isObject(v)) bad('links', 'must be an object');
    else {
      unknown(v, LINK_KEYS, 'links.');
      if ('missing' in v) { if (v.missing !== 'error' && v.missing !== 'warn') bad('links.missing', 'must be "error" or "warn"'); else c.links.missing = v.missing; }
    }
  }
  if ('texts' in raw) { if (typeof raw.texts !== 'boolean') bad('texts', 'must be true or false'); else c.texts = raw.texts; }
  if ('sitemap' in raw) { if (typeof raw.sitemap !== 'boolean') bad('sitemap', 'must be true or false'); else c.sitemap = raw.sitemap; }
  if ('index' in raw) {
    const v = raw.index;
    if (!isObject(v)) bad('index', 'must be an object');
    else {
      unknown(v, INDEX_KEYS, 'index.');
      if ('mode' in v) { if (v.mode !== 'auto' && v.mode !== 'on' && v.mode !== 'off') bad('index.mode', 'must be "auto", "on" or "off"'); else c.index.mode = v.mode; }
      if ('title' in v) { if (v.title !== null && (typeof v.title !== 'string' || v.title.trim() === '')) bad('index.title', 'must be a non-empty string or null'); else c.index.title = v.title as string | null; }
      if ('theme' in v) { if (v.theme !== null && (typeof v.theme !== 'string' || !/^[a-z0-9-]+$/.test(v.theme))) bad('index.theme', 'must be a theme id (lower-case letters, digits, -) or null'); else c.index.theme = v.theme as string | null; }
      if ('lang' in v) { if (typeof v.lang !== 'string' || !LANG.test(v.lang)) bad('index.lang', 'must be a BCP 47 language tag such as "en"'); else c.index.lang = v.lang; }
      // (0.4) the front page: a template, its blocks and the host's facts (spec §5.1)
      const front = validateFrontIndex(v, bad, unknown);
      if (front.template !== undefined) c.index.template = front.template;
      if (front.blocks !== undefined) c.index.blocks = front.blocks;
      if (front.data !== undefined) c.index.data = front.data;
    }
  }
  if ('credit' in raw) {
    const r = validateCredit(raw.credit, bad, unknown);
    if (r) c.credit = r.credit;
  }
  if ('notFound' in raw) {
    const v = raw.notFound;
    if (v !== null) {
      if (typeof v !== 'string' || sitePathProblem(v) !== null || v.includes('/') || !/\.md$/.test(v)) bad('notFound', 'must be null or the file name of a text at the site root, e.g. "404.md"');
      else c.notFound = v;
    }
  }
  // every config finding is an error (unknown keys and naming-needs-kit too): no config, no build
  return { config: findings.length > 0 ? null : c, findings };
}

/** Why a value is not a base URL (absolute http(s), ending in `/`, no query or fragment), or null. */
export function baseUrlProblem(v: unknown): string | null {
  if (typeof v !== 'string') return 'must be a string or null';
  let u: URL;
  try { u = new URL(v); } catch { return `${JSON.stringify(v)} is not an absolute URL`; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return 'must be an http(s) URL';
  if (!v.endsWith('/')) return `must end in "/" (e.g. "${v}/")`;
  if (u.search || u.hash || v.includes('?') || v.includes('#')) return 'must not hold a query or fragment';
  if (u.username || u.password) return 'must not hold credentials';
  return null;
}

/** Parse `orz-site.json` bytes: the validated config, or findings. */
export function parseConfig(bytes: Uint8Array, file = CONFIG_FILE): ConfigResult {
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch {
    return { config: null, findings: [{ code: 'bad-config', message: 'the config is not valid UTF-8', path: file }] };
  }
  let raw: unknown;
  try { raw = JSON.parse(text.replace(/^﻿/, '')); } catch (e) {
    return { config: null, findings: [{ code: 'bad-config', message: `the config is not valid JSON: ${(e as Error).message}`, path: file }] };
  }
  return validateConfig(raw, file);
}

/** The kinds a naming leaves at the family name. */
export const isFamily = (n: Naming): boolean => n === 'family';

export type { Kind };
