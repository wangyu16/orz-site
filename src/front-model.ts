/**
 * (0.4) From what orz-site knows (its config, the pages it builds, the nav
 * order) and the host's `index.data` to the front page's {@link FrontModel}
 * (spec §5.1). orz-site knows no course: a "chapter" is a set of pages that
 * share a file stem across folders, a "page kind" is the folder a page sits
 * in — or the host says it in `index.data.chapters`. Pure and deterministic.
 */
import { defaultBlocks } from './front-config.js';
import type { FrontChapter, FrontModel } from './front-page.js';
import { frontPalette } from './front-theme.js';
import { baseOf, byCodeUnits, decodePath, dirOf, encodePath, resolveIn } from './paths.js';
import { FRONT_BLOCK_IDS, type Finding, type SiteConfig } from './types.js';

/** A built page, as the front page sees it. */
export interface FrontDoc { path: string; output: string; title: string; theme?: string; description?: string }

export interface FrontInput {
  config: SiteConfig;
  docs: readonly FrontDoc[];
  /** Every output path of the site (pages, assets, published texts, generated files). */
  outputs: ReadonlySet<string>;
  /** Text paths with no page, and why. */
  notBuilt: ReadonlyMap<string, string>;
  baseUrl: string | null;
  file: string;
}

const STEM = /\.(?:slides\.|paged\.)?md$/;
/** A folder name as a label: "study-guide" → "Study guide". */
export const humanize = (folder: string): string => {
  const last = folder.split('/').pop() as string;
  const s = last.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : folder;
};

/** The front page's model and the warnings its data gives (never errors: a front page never stops a site). */
export function frontModel(input: FrontInput): { model: FrontModel; warnings: Finding[] } {
  const { config: cfg, docs, outputs, notBuilt, file } = input;
  const ix = cfg.index;
  const data = ix.data ?? {};
  const warnings: Finding[] = [];
  const warn = (target: string, message: string): void => { warnings.push({ code: 'missing-link', message, path: file, target }); };
  const byPath = new Map(docs.map((d) => [d.path, d]));

  // ── blocks: the drawn ones in order (an unknown id is kept in the config and ignored here)
  const blocks = (ix.blocks ?? defaultBlocks()).filter((b) => b.on && (FRONT_BLOCK_IDS as readonly string[]).includes(b.id));
  const opt = (id: string) => blocks.find((b) => b.id === id)?.options ?? {};
  const on = (id: string): boolean => blocks.some((b) => b.id === id);

  /** A data href as the front page (at the root) links it: a text path → its page; null when it names nothing in the site. */
  const resolve = (href: string): string | null => {
    if (/^https:/i.test(href)) return href;
    const cut = href.search(/[?#]/);
    const raw = cut >= 0 ? href.slice(0, cut) : href;
    const suffix = cut >= 0 ? href.slice(cut) : '';
    if (raw === '') return href; // a fragment or query of the front page itself
    const pathPart = decodePath(raw);
    const local = resolveIn('', pathPart.startsWith('/') ? pathPart.slice(1) : pathPart);
    if (local === null) return null;
    const doc = byPath.get(local);
    if (doc) return `${encodePath(doc.output)}${suffix}`;
    if (STEM.test(local) && (notBuilt.has(local) || !outputs.has(local))) return null;
    const isDir = raw.endsWith('/') || local === '';
    if (outputs.has(isDir ? (local ? `${local}/index.html` : 'index.html') : local)) return href;
    return null;
  };
  const why = (href: string): string => {
    const raw = href.replace(/[?#].*$/, '');
    const local = resolveIn('', decodePath(raw).replace(/^\//, ''));
    return local && notBuilt.has(local) ? `${local} is not built (${notBuilt.get(local)})` : `${href} is not in the built site`;
  };

  // ── chapters
  const listable = docs.filter((d) => dirOf(d.path) !== '' && d.output !== 'index.html' && d.output !== '404.html');
  /** A data href's text path in the site (no query or fragment), or null. */
  const localOf = (href: string): string | null => (/^https:/i.test(href) ? null : resolveIn('', decodePath(href.replace(/[?#].*$/, '')).replace(/^\//, '')));
  const aboutPath = data.about ? resolveIn('', decodePath(data.about.href.replace(/[?#].*$/, '')).replace(/^\//, '')) : null;
  // (0.5) the host's own pages are its "Course pages", never a chapter's page kind
  const ownPages = new Set((data.pages ?? []).map((p) => localOf(p.href)).filter((p): p is string => !!p));
  type Group = { title: string | null; pages: FrontDoc[] };
  let groups: Group[];
  if (data.chapters) {
    groups = data.chapters.map((c) => ({ title: c.title, pages: c.pages.map((p) => byPath.get(p)).filter((d): d is FrontDoc => !!d && d.output !== '404.html') }));
  } else {
    const order = cfg.nav ? cfg.nav.pages.map((p) => byPath.get(p)).filter((d): d is FrontDoc => !!d) : [...listable].sort((a, b) => byCodeUnits(a.path, b.path));
    const byStem = new Map<string, Group>();
    groups = [];
    for (const d of order) {
      if (dirOf(d.path) === '' || d.path === aboutPath || d.output === '404.html' || ownPages.has(d.path)) continue;
      const stem = baseOf(d.path).replace(STEM, '');
      let g = byStem.get(stem);
      if (!g) { g = { title: null, pages: [] }; byStem.set(stem, g); groups.push(g); }
      g.pages.push(d);
    }
  }
  const allKinds: string[] = [];
  for (const g of groups) for (const p of g.pages) { const k = dirOf(p.path); if (!allKinds.includes(k)) allKinds.push(k); }
  const chOpt = opt('chapters');
  const listed = (chOpt.kinds ?? allKinds.slice(0, 2)).filter((k) => allKinds.includes(k));
  const label = (k: string): string => chOpt.labels?.[k] ?? humanize(k);
  const chapters: FrontChapter[] = [];
  for (const g of groups) {
    const pages = listed.map((k) => ({ k, d: g.pages.find((p) => dirOf(p.path) === k) })).filter((x): x is { k: string; d: FrontDoc } => !!x.d);
    if (pages.length === 0) continue;
    const [head, ...more] = pages as [{ k: string; d: FrontDoc }, ...Array<{ k: string; d: FrontDoc }>];
    chapters.push({
      n: chapters.length + 1,
      // the chapter's title: the host's, else the title of its page in the first kind the site lists (whatever kinds are shown)
      title: g.title ?? (allKinds.map((k) => g.pages.find((p) => dirOf(p.path) === k)).find((d) => d)?.title ?? head.d.title),
      href: encodePath(head.d.output),
      links: more.map((x) => ({ kind: x.k, label: label(x.k), href: encodePath(x.d.output) })),
    });
  }

  // ── semester, announcement
  const semester = (data.semester ?? []).flatMap((s, i) => {
    const h = resolve(s.href);
    if (h === null) { if (on('semester')) warn(`index.data.semester[${i}].href`, `the front page's "${s.label}" link is left out: ${why(s.href)}`); return []; }
    return [{ label: s.label, href: h, ...(s.note ? { note: s.note } : {}) }];
  });
  let announcement: FrontModel['announcement'];
  if (data.announcement) {
    const h = data.announcement.href !== undefined ? resolve(data.announcement.href) : undefined;
    if (h === null && on('announcement')) warn('index.data.announcement.href', `the announcement is shown without its link: ${why(data.announcement.href as string)}`);
    announcement = { text: data.announcement.text, ...(h ? { href: h } : {}) };
  }

  // ── (0.5) the host's own pages: drawn unless a `pages` block says "on": false; unlisted, after the about section
  const pagesBlock = (ix.blocks ?? defaultBlocks()).find((b) => b.id === 'pages');
  const pagesOn = !!data.pages?.length && (pagesBlock ? pagesBlock.on : true);
  const pages = !pagesOn ? [] : (data.pages ?? []).flatMap((p, i) => {
    const h = resolve(p.href);
    if (h === null) { warn(`index.data.pages[${i}].href`, `the front page's "${p.title}" link is left out: ${why(p.href)}`); return []; }
    return [{ title: p.title, href: h }];
  });
  const order = blocks.map((b) => b.id);
  if (pages.length && !order.includes('pages')) {
    const after = (ids: string[]): number => Math.max(...ids.map((id) => order.indexOf(id)));
    const at = [['about', 'description'], ['chapters', 'semester']].map(after).find((i) => i >= 0);
    order.splice(at === undefined ? order.length : at + 1, 0, 'pages');
  }

  // ── about / description: the description wins; the about block only when its page is in the site
  const aboutHref = data.about ? resolve(data.about.href) : null;
  const aboutDoc = aboutPath ? byPath.get(aboutPath) : undefined;
  const aboutOpening = data.about?.opening ?? (aboutDoc?.description ? [aboutDoc.description] : undefined);
  let about: FrontModel['about'];
  const desc = on('description') ? data.description : undefined;
  const aboutOn = on('about') && aboutHref !== null && !!data.about;
  if (desc) about = { paragraphs: desc, ...(aboutOn ? { href: aboutHref as string } : {}) };
  else if (aboutOn && aboutOpening) about = { paragraphs: aboutOpening, href: aboutHref as string };
  else if (aboutOn) about = { paragraphs: [], href: aboutHref as string };

  // ── licence, adapt
  let licence: FrontModel['licence'];
  if (data.licence) {
    const h = data.licence.href !== undefined ? resolve(data.licence.href) : undefined;
    if (h === null && on('licence')) warn('index.data.licence.href', `the licence is shown without its link: ${why(data.licence.href as string)}`);
    licence = { ...(data.licence.id ? { id: data.licence.id } : {}), label: data.licence.label, ...(h ? { href: h } : {}) };
  }
  let adapt: FrontModel['adapt'];
  if (data.adapt) {
    const h = resolve(data.adapt.href);
    if (h === null) { if (on('licence')) warn('index.data.adapt.href', `the front page's "${data.adapt.label ?? 'Adapt this course'}" link is left out: ${why(data.adapt.href)}`); } else adapt = { href: h, label: data.adapt.label ?? 'Adapt this course' };
  }

  // ── the theme: index.theme, else the theme of the page the first chapter's title opens, else the kit's default
  const firstDoc = chapters[0] ? docs.find((d) => encodePath(d.output) === chapters[0]?.href) : undefined;
  const palette = frontPalette(ix.theme ?? firstDoc?.theme ?? null);

  const headings: Record<string, string | undefined> = {};
  for (const b of blocks) if (b.options.heading) headings[b.id] = b.options.heading;
  const title = data.title ?? ix.title ?? cfg.nav?.title ?? 'Contents';
  const description = (desc ?? about?.paragraphs)?.join(' ');
  const model: FrontModel = {
    template: ix.template ?? 'classic',
    lang: ix.lang,
    title,
    ...(data.subtitle ? { subtitle: data.subtitle } : {}),
    ...(data.level ? { level: data.level } : {}),
    ...(data.term ? { term: data.term } : {}),
    ...(input.baseUrl ? { printUrl: input.baseUrl } : {}),
    order,
    headings,
    semester,
    ...(announcement ? { announcement } : {}),
    chapters,
    ...(pages.length ? { pages } : {}),
    kinds: listed.map((k) => ({ name: k, label: label(k) })),
    ...(about ? { about } : {}),
    ...(data.instructor ? { instructor: data.instructor } : {}),
    ...(licence ? { licence } : {}),
    ...(data.citation ? { citation: data.citation } : {}),
    ...(adapt ? { adapt } : {}),
    ...(data.updated ? { updated: data.updated } : {}),
    ...(cfg.credit ? { credit: cfg.credit } : {}),
    palette,
    ...(description ? { description: description.length > 300 ? `${description.slice(0, /[\uD800-\uDBFF]/.test(description.charAt(296)) ? 296 : 297)}…` : description } : {}),
  };
  return { model, warnings };
}
