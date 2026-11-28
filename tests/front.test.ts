/**
 * (0.4) The front page (spec §5.1; owner decisions 2026-11-28): config
 * validation (template, blocks — unknown ids kept —, data bounds, escaping
 * and href rules, the credit), each template's structure (chapters and This
 * semester first, a chapter's title opens its first listed page kind, the
 * about block hidden while its page is not in the site, the description
 * fallback), the credit, the fonts, byte-identical output for sites without
 * `index.template`, and a real-substrate build of fixtures/front with the
 * installed carriers. Claim S.18.
 */
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildSite } from '../src/build.js';
import { defaultConfig, validateConfig } from '../src/config.js';
import { frontHrefProblem } from '../src/front-config.js';
import { contrast, frontPalette, FRONT_THEME_IDS } from '../src/front-theme.js';
import { buildFolder } from '../src/node.js';
import { FRONT_TEMPLATES, type BuildResult } from '../src/types.js';
import { cfg, dec, env, FIXTURE, mapOf, PINS, readFolder, ROOT, text } from './helpers.js';

const codes = (raw: unknown): string[] => validateConfig(raw).findings.map((f) => f.code);
const withIndex = (index: Record<string, unknown>, more: Record<string, unknown> = {}): Record<string, unknown> => ({ format: 1, index, ...more });

describe('[S.18] front page config', () => {
  it('defaults: no template, no blocks, no data, no credit (the generated orz index, unchanged)', () => {
    const c = validateConfig({ format: 1 }).config!;
    expect(c.index).toEqual({ mode: 'auto', title: null, theme: null, lang: 'en', template: null, blocks: null, data: null });
    expect(c.credit).toBeNull();
    expect(c).toEqual(defaultConfig());
  });

  it('index.template: one of the four templates, or null; anything else is bad-config', () => {
    for (const t of FRONT_TEMPLATES) expect(validateConfig(withIndex({ template: t })).config?.index.template).toBe(t);
    expect(validateConfig(withIndex({ template: null })).config?.index.template).toBeNull();
    for (const bad of ['Classic', 'grid', '', 1, true, ['classic']]) expect(codes(withIndex({ template: bad })), JSON.stringify(bad)).toEqual(['bad-config']);
  });

  it('index.blocks: an ordered list; on defaults to true; an unknown block id is KEPT (never refused) with its options; a known block\'s unknown option is unknown-key; a duplicate, a bad id or a bad on is bad-config', () => {
    const r = validateConfig(withIndex({ blocks: [{ id: 'chapters', kinds: ['study-guide', 'practice'], labels: { practice: 'Practice questions' }, heading: ' Units ' }, { id: 'office-hours', room: 'B12', anything: { deep: [1] } }, { id: 'about', on: false }] }));
    expect(r.findings).toEqual([]);
    expect(r.config?.index.blocks).toEqual([
      { id: 'chapters', on: true, options: { heading: 'Units', kinds: ['study-guide', 'practice'], labels: { practice: 'Practice questions' } } },
      { id: 'office-hours', on: true, options: { room: 'B12', anything: { deep: [1] } } },
      { id: 'about', on: false, options: {} },
    ]);
    expect(codes(withIndex({ blocks: [{ id: 'chapters', kind: ['a'] }] }))).toEqual(['unknown-key']);
    expect(codes(withIndex({ blocks: [{ id: 'header', heading: 'x' }] }))).toEqual(['unknown-key']);
    for (const bad of [[{ id: 'header' }, { id: 'header' }], [{ id: 'Header' }], [{ id: '' }], [{}], ['header'], [{ id: 'about', on: 'yes' }], [{ id: 'chapters', kinds: [] }], [{ id: 'chapters', kinds: ['a', 'a'] }], [{ id: 'chapters', kinds: ['../x'] }], [{ id: 'chapters', labels: { a: '' } }], [{ id: 'semester', heading: 'a\u202eb' }], 'header', {}]) {
      expect(codes(withIndex({ blocks: bad })), JSON.stringify(bad)).toContain('bad-config');
    }
    expect(validateConfig(withIndex({ blocks: null })).config?.index.blocks).toBeNull();
  });

  it('index.data: plain text, collapsed and bounded; paragraphs kept; an unknown key is unknown-key; a control or format character, an empty or too long value, a bad date is bad-config', () => {
    const r = validateConfig(withIndex({ data: { title: ' General \n Chemistry ', subtitle: 'CHEM 101', description: 'First  para.\n\nSecond\npara.', instructor: { name: 'Yu Wang', bio: 'One.\n\nTwo.' }, updated: '2026-11-26', chapters: [{ title: 'Gases', pages: ['study-guide/gases.md', 'study-guide/gases.md'] }] } }));
    expect(r.findings).toEqual([]);
    expect(r.config?.index.data).toEqual({ title: 'General Chemistry', subtitle: 'CHEM 101', description: ['First para.', 'Second para.'], instructor: { name: 'Yu Wang', bio: ['One.', 'Two.'] }, updated: '2026-11-26', chapters: [{ title: 'Gases', pages: ['study-guide/gases.md'] }] });
    expect(validateConfig(withIndex({ data: { title: 'x'.repeat(200) } })).findings).toEqual([]);
    expect(codes(withIndex({ data: { tagline: 'x' } }))).toEqual(['unknown-key']);
    expect(codes(withIndex({ data: { instructor: { name: 'x', email: 'a@b' } } }))).toEqual(['unknown-key']);
    for (const bad of [{ title: 'x'.repeat(201) }, { title: '' }, { title: 'a\u0007b' }, { title: 'a\u200bb' }, { title: 3 }, { description: 'x'.repeat(3001) }, { updated: '2026-02-30' }, { updated: '26 Nov 2026' }, { instructor: { title: 'Dr' } }, { semester: [{ label: 'x' }] }, { semester: 'x' }, { semester: Array.from({ length: 25 }, () => ({ label: 'a', href: 'a.md' })) }, { about: { opening: 'x' } }, { chapters: [{ title: 'x', pages: ['x.html'] }] }, { licence: { id: 'x' } }, { announcement: { text: 'x'.repeat(501) } }]) {
      expect(codes(withIndex({ data: bad })), JSON.stringify(bad)).toContain('bad-config');
    }
  });

  it('hrefs: relative or https only (the siteNav rules, without http:) — never javascript:, data:, file:, http:, //host, whitespace or a backslash', () => {
    for (const bad of ['javascript:alert(1)', 'JavaScript:x', 'http://x.org/', '//x.org/a', 'data:text/html,x', 'file:///etc/passwd', 'a b.md', 'a\\b.md', 'https://', 'mailto:a@b.c', '', 'x'.repeat(2049)]) {
      expect(frontHrefProblem(bad), bad).not.toBeNull();
      expect(codes(withIndex({ data: { semester: [{ label: 'x', href: bad }] } })), bad).toEqual(['bad-config']);
    }
    for (const good of ['README.md', 'semester/syllabus.md#week-2', '../other/', '#top', 'https://x.org/a?b=c', 'notes/a%20b.md']) expect(frontHrefProblem(good), good).toBeNull();
  });

  it('credit: null by default; { text, href, logo? } with an https href; the logo is "orz" or null; anything else is bad-config / unknown-key', () => {
    expect(validateConfig({ format: 1, credit: { text: ' Made with  Alembic ', href: 'https://alembic.orz.how', logo: 'orz' } }).config?.credit).toEqual({ text: 'Made with Alembic', href: 'https://alembic.orz.how', logo: 'orz' });
    expect(validateConfig({ format: 1, credit: { text: 'x', href: 'https://a.b' } }).config?.credit).toEqual({ text: 'x', href: 'https://a.b', logo: null });
    expect(validateConfig({ format: 1, credit: null }).config?.credit).toBeNull();
    for (const bad of [{ text: 'x' }, { href: 'https://a.b' }, { text: '', href: 'https://a.b' }, { text: 'x', href: 'http://a.b' }, { text: 'x', href: 'about.html' }, { text: 'x', href: 'https://a.b', logo: 'alembic' }, 'Made with Alembic', true]) {
      expect(codes({ format: 1, credit: bad }), JSON.stringify(bad)).toContain('bad-config');
    }
    expect(codes({ format: 1, credit: { text: 'x', href: 'https://a.b', icon: 'orz' } })).toEqual(['unknown-key']);
  });
});

// ── builds ──────────────────────────────────────────────────────────────────
const SITE = {
  'study-guide/gases.md': text('Chapter 5: Gases', 'The gases study guide.', 'theme: light-neat-3\n'),
  'slides/gases.slides.md': text('Gases slides', '<!-- slide -->\n## Gases'),
  'practice/gases.md': text('Gases practice', 'Questions.'),
  'study-guide/nuclear.md': text('Chapter 19: Nuclear', 'The nuclear study guide.'),
  'practice/nuclear.md': text('Nuclear practice', 'Questions.'),
  'README.md': text('About this course', 'The full about page.', 'description: A header description of the course.\n'),
  'semester/syllabus.md': text('Syllabus', 'Policies.'),
};
const NAV = { title: 'Chem', pages: ['study-guide/gases.md', 'slides/gases.slides.md', 'practice/gases.md', 'study-guide/nuclear.md', 'practice/nuclear.md'] };
const DATA = {
  title: 'General Chemistry', subtitle: 'CHEM 101', term: 'Spring 2027',
  about: { href: 'README.md', opening: 'An introductory course.' },
  instructor: { name: 'Yu Wang', affiliation: 'UL Lafayette' },
  semester: [{ label: 'Syllabus', href: 'semester/syllabus.md' }],
  announcement: { text: 'Exam 1 in week 6.' },
  licence: { id: 'CC-BY-4.0', label: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/' },
  citation: 'Wang, Y. (2026). General Chemistry. https://x.github.io/chem/.',
  adapt: { href: 'https://alembic.orz.how/p/x' },
  updated: '2026-11-26',
};
const CREDIT = { text: 'Made with Alembic', href: 'https://alembic.orz.how', logo: 'orz' };
async function build(index: Record<string, unknown>, more: Record<string, unknown> = {}, files: Record<string, string> = SITE, e: Record<string, unknown> = {}): Promise<BuildResult> {
  return buildSite(mapOf(files), cfg({ nav: NAV, index, ...more }), await env(e));
}
const html = (r: BuildResult): string => dec(r.files.get('index.html'));
const at = (h: string, s: string): number => { const i = h.indexOf(s); return i < 0 ? Infinity : i; };

describe('[S.18] front page structure, every template', () => {
  for (const template of FRONT_TEMPLATES) {
    it(`${template}: plain HTML (no script, no orz island); header, then This semester and Chapters before everything else; a title opens its first listed kind, the others follow; a chapter without a kind's page has no link for it`, async () => {
      const r = await build({ template, data: DATA });
      expect(r.report.errors).toEqual([]);
      expect(r.report.warnings).toEqual([]);
      const h = html(r);
      expect(h.startsWith('<!doctype html>\n<html lang="en" data-template="' + template)).toBe(true);
      expect(h).not.toMatch(/<script|orz-src|orz-shell|javascript:/i);
      expect(h).toContain('<a class="skip" href="#chapters">Skip to chapters</a>');
      const h1 = at(h, '<h1>');
      const sem = at(h, 'id="sem-h"');
      const ch = at(h, 'id="chapters"');
      expect(h1).toBeLessThan(Math.min(sem, ch));
      for (const later of ['id="about-h"', 'id="ins-h"', 'class="credit"', 'rel="license"']) {
        expect(Math.max(sem, ch), later).toBeLessThan(at(h, later));
      }
      // the title opens the study guide (the first kind the site lists: nav order); slides follow
      expect(h).toMatch(/<a class="tl" href="study-guide\/gases\.md\.html">Chapter 5: Gases<span class="vh">: study guide<\/span><\/a>/);
      expect(h).toContain('href="slides/gases.slides.html"');
      expect(h).toMatch(/<a class="tl" href="study-guide\/nuclear\.md\.html">/);
      // default kinds: the first two the site lists (study guide, slides) — practice is not listed
      expect(h).not.toContain('practice/gases.md.html');
      // a semester text path is mapped to its page; the announcement is off by default
      expect(h).toContain('href="semester/syllabus.md.html"');
      expect(h).not.toContain('Exam 1 in week 6.');
      expect(h).toContain('Spring 2027');
    });
  }

  it('the block order puts chapters before semester when listed so (Classic, Compact); an unknown block id is ignored; a block not listed is not drawn', async () => {
    const r = await build({ template: 'classic', data: DATA, blocks: [{ id: 'header' }, { id: 'chapters' }, { id: 'semester' }, { id: 'weather', city: 'Lafayette' }] });
    expect(r.report.errors).toEqual([]);
    const h = html(r);
    expect(at(h, 'id="chapters"')).toBeLessThan(at(h, 'id="sem-h"'));
    expect(h).not.toContain('weather');
    expect(h).not.toContain('Lafayette');
    expect(h).not.toContain('id="about-h"');
    expect(h).not.toContain('id="ins-h"');
    expect(h).not.toContain('rel="license"');
  });

  it('chapters.kinds and labels: the title opens the first listed kind; labels name the kinds (default: the folder, humanized)', async () => {
    const r = await build({ template: 'compact', data: DATA, blocks: [{ id: 'chapters', kinds: ['practice', 'study-guide'], labels: { practice: 'Practice questions' } }] });
    const h = html(r);
    expect(h).toMatch(/<a class="tl" href="practice\/gases\.md\.html">Chapter 5: Gases<span class="vh">: practice questions<\/span>/); // the title stays the chapter's (its study guide's)
    expect(h).toContain('<th scope="col">Study guide</th>');
    expect(h).toContain('Chapter (opens the practice questions)');
  });

  it('index.data.chapters: the host\'s titles and order', async () => {
    const r = await build({ template: 'cards', data: { ...DATA, chapters: [{ title: 'Nuclear Chemistry', pages: ['study-guide/nuclear.md'] }, { title: 'Gases', pages: ['study-guide/gases.md', 'slides/gases.slides.md'] }] } });
    const h = html(r);
    expect(at(h, '>Nuclear Chemistry<')).toBeLessThan(at(h, '>Gases<'));
    expect(h).toContain('<p class="no">Chapter 2</p><h3><a class="tl" href="study-guide/gases.md.html">Gases');
  });

  it('about: shown (opening + link) while its page is in the site; hidden when the page is excluded, missing or not built; the description wins over the opening and keeps the link; without an opening, the page\'s header description', async () => {
    const shown = html(await build({ template: 'classic', data: DATA }));
    expect(shown).toContain('id="about-h">About this course</h2>');
    expect(shown).toContain('<p>An introductory course.</p>');
    expect(shown).toMatch(/<a class="more no-print" href="README\.md\.html">Read the full page/);
    const excluded = await build({ template: 'classic', data: DATA }, { exclude: ['README.md'] });
    expect(excluded.report.errors).toEqual([]);
    expect(html(excluded)).not.toContain('id="about-h"');
    expect(html(excluded)).not.toContain('An introductory course.');
    expect(html(await build({ template: 'classic', data: { ...DATA, about: { href: 'missing.md', opening: 'Hidden.' } } }))).not.toContain('Hidden.');
    const desc = html(await build({ template: 'sidebar', data: { ...DATA, description: 'Our own description.' } }));
    expect(desc).toContain('Our own description.');
    expect(desc).not.toContain('An introductory course.');
    expect(desc).toContain('href="README.md.html"');
    // a description shows even when the about page is not in the site
    expect(html(await build({ template: 'cards', data: { ...DATA, description: 'Only this.' } }, { exclude: ['README.md'] }))).toContain('Only this.');
    expect(html(await build({ template: 'classic', data: { ...DATA, about: { href: 'README.md' } } }))).toContain('A header description of the course.');
  });

  it('escaping: every value is text — a title with markup, quotes and ampersands cannot open a tag or leave an attribute', async () => {
    const evil = '<script>alert(1)</script> & "q" <img src=x onerror=alert(2)>';
    const r = await build({ template: 'classic', data: { ...DATA, title: evil, subtitle: evil, instructor: { name: evil }, semester: [{ label: evil, href: 'semester/syllabus.md?a="b"' }], citation: `${evil} https://x.org/"><b>` } });
    const h = html(r);
    expect(h).not.toMatch(/<script|<img|onerror=alert\(2\)>/);
    expect(h).toContain('<a class="tap" href="https://x.org/">x.org/</a>&quot;&gt;&lt;b&gt;');
    expect(h).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;q&quot;');
    expect(h).toContain('href="semester/syllabus.md.html?a=&quot;b&quot;"');
  });

  it('a semester link to a page not in the site is left out with a missing-link warning (the build goes on)', async () => {
    const r = await build({ template: 'classic', data: { ...DATA, semester: [{ label: 'Schedule', href: 'semester/schedule.md' }, { label: 'Syllabus', href: 'semester/syllabus.md' }] } });
    expect(r.ok).toBe(true);
    expect(r.report.warnings.map((w) => [w.code, w.target])).toEqual([['missing-link', 'index.data.semester[0].href']]);
    expect(html(r)).not.toContain('Schedule');
  });

  it('the announcement shows when its block is listed', async () => {
    const h = html(await build({ template: 'sidebar', data: DATA, blocks: [{ id: 'header' }, { id: 'semester' }, { id: 'chapters' }, { id: 'announcement' }] }));
    expect(h).toContain('<h3>Latest announcement</h3><p>Exam 1 in week 6.</p>');
  });

  it('a front page needs no md carrier; the pages\' nav bars lead home to it; the front page has no bar of its own (it is not an orz file)', async () => {
    const r = await buildSite(mapOf({ 'slides/a.slides.md': text('A', '<!-- slide -->\n## A') }), cfg({ carriers: { slides: PINS.slides }, nav: { title: 'T', pages: ['slides/a.slides.md'] }, index: { template: 'compact' } }), await env({ carriers: { slides: (await env()).carriers!.slides } }));
    expect(r.report.errors).toEqual([]);
    expect(r.manifest.carriers).toEqual({ slides: { version: PINS.slides } });
    expect(dec(r.files.get('slides/a.slides.html'))).toContain('"home":"../index.html"');
    expect(html(r)).not.toContain('siteNav');
    expect(r.files.has('index.md')).toBe(false);
  });

  it('fonts: self-hosted (woff2 and the SIL OFL licences), relative URLs, no outside request; a dark theme brings its own faces', async () => {
    const r = await build({ template: 'classic', data: DATA });
    const fonts = [...r.files.keys()].filter((p) => p.startsWith('orz-site-fonts/'));
    expect(fonts).toEqual(['orz-site-fonts/BricolageGrotesque-normal-latin-ext.woff2', 'orz-site-fonts/BricolageGrotesque-normal-latin.woff2', 'orz-site-fonts/OFL-bricolagegrotesque.txt']);
    expect(dec(r.files.get('orz-site-fonts/OFL-bricolagegrotesque.txt'))).toContain('SIL Open Font License');
    expect([...(r.files.get('orz-site-fonts/BricolageGrotesque-normal-latin.woff2') as Uint8Array).slice(0, 4)]).toEqual([0x77, 0x4f, 0x46, 0x32]); // wOF2
    const h = html(r);
    expect(h).toContain("src:url(orz-site-fonts/BricolageGrotesque-normal-latin.woff2) format('woff2')");
    expect(h).not.toMatch(/url\((?!orz-site-fonts\/)|@import|fonts\.googleapis|<link/);
    expect(r.manifest.generated.map((g) => g.path)).toContain('orz-site-fonts/OFL-bricolagegrotesque.txt');
    const dark = await build({ template: 'classic', theme: 'dark-elegant-1', data: DATA });
    expect([...dark.files.keys()].filter((p) => p.startsWith('orz-site-fonts/') && p.endsWith('.txt'))).toEqual(['orz-site-fonts/OFL-cinzel.txt', 'orz-site-fonts/OFL-sourceserif4.txt']);
    expect(html(dark)).toContain('data-theme="dark"');
    // the theme follows the page the first chapter's title opens when index.theme is unset
    const neat = await build({ template: 'classic', data: DATA }, {}, { ...SITE, 'study-guide/gases.md': text('Gases', 'x', 'theme: light-neat-1\n') });
    expect(html(neat)).toContain('--accent:#2e8bcf');
  });

  it('a site file where a font goes is a name-collision, never overwritten', async () => {
    const r = await build({ template: 'classic' }, {}, { ...SITE, 'orz-site-fonts/OFL-bricolagegrotesque.txt': 'mine' });
    expect(r.ok).toBe(false);
    expect(r.report.errors.map((e) => e.code)).toEqual(['name-collision']);
  });

  it('deterministic: two builds give the same bytes', async () => {
    const a = await build({ template: 'sidebar', data: DATA }, { credit: CREDIT });
    const b = await build({ template: 'sidebar', data: DATA }, { credit: CREDIT });
    expect([...a.files.keys()]).toEqual([...b.files.keys()]);
    for (const [k, v] of a.files) expect(Buffer.from(v).equals(Buffer.from(b.files.get(k) as Uint8Array)), k).toBe(true);
  });
});

describe('[S.18] the credit line', () => {
  for (const template of FRONT_TEMPLATES) {
    it(`${template}: the last, quiet line of the footer; the words are the link's name, the orz mark decorative`, async () => {
      const h = html(await build({ template, data: DATA }, { credit: CREDIT }));
      expect(h).toMatch(/<p class="credit"><a class="tap" href="https:\/\/alembic\.orz\.how"><svg class="orz-logo" viewBox="0 3 170 90" aria-hidden="true" focusable="false">[\s\S]*?<\/svg><span>Made with Alembic<\/span><\/a><\/p>/);
      const credit = at(h, 'class="credit"');
      for (const before of ['rel="license"', 'Updated <time', 'id="ins-h"', 'id="about-h"']) expect(at(h, before), before).toBeLessThan(credit);
      expect(h.indexOf('class="credit"', credit + 1)).toBe(-1);
    });
  }
  it('without a logo, no mark; without a credit, nothing (orz-site stays neutral)', async () => {
    const plain = html(await build({ template: 'classic', data: DATA }, { credit: { text: 'Made with X', href: 'https://x.org' } }));
    expect(plain).toContain('<p class="credit"><a class="tap" href="https://x.org"><span>Made with X</span></a></p>');
    expect(plain).not.toContain('<svg class="orz-logo"');
    const none = html(await build({ template: 'classic', data: DATA }));
    expect(none).not.toContain('class="credit"');
    expect(none).not.toContain('Made with');
  });
  it('without a template, the generated orz index ends with the credit as a plain link (text only)', async () => {
    const r = await build({}, { credit: CREDIT });
    const g = r.manifest.generated.find((x) => x.path === 'index.html');
    expect(g?.source?.endsWith('---\n\n[Made with Alembic](<https://alembic.orz.how>)\n')).toBe(true);
    expect(dec(r.files.get('index.md'))).toBe(g?.source);
  });
});

// ── byte-identical output without index.template ─────────────────────────────
/**
 * A digest of the course fixture's build without orz-site's own version (the
 * manifest's `generator` and the build keys hold it), so it holds across
 * orz-site versions; it changes only with the carriers (the pins).
 */
async function legacyDigest(override: Record<string, unknown> = {}): Promise<string> {
  const { files, config } = readFolder(FIXTURE);
  const r = await buildSite(files, { ...(config as object), ...override }, await env());
  const h = createHash('sha256');
  for (const [p, b] of r.files) {
    let bytes = b;
    if (p === 'orz-site-manifest.json') { const m = JSON.parse(dec(b)); delete m.generator; for (const d of m.documents) delete d.key; bytes = new TextEncoder().encode(JSON.stringify(m)); }
    h.update(p); h.update('\0'); h.update(bytes); h.update('\0');
  }
  h.update(JSON.stringify(r.report));
  return h.digest('hex');
}

describe('[S.18] a site without index.template builds byte for byte as orz-site 0.3.0 did', () => {
  it('the course fixture, and with nav and readerCopy, give the digests 0.3.0 gives (carriers 1.4.0)', async () => {
    expect(PINS).toEqual({ md: '1.4.0', slides: '1.4.0', paged: '1.4.0' }); // the digests were recorded with these pins
    expect(await legacyDigest()).toBe('96d4e36275933616b9cfd4979b476f9dc6a3b68ffb109709d5761166e4caf064');
    expect(await legacyDigest({ nav: { title: 'Bio 101', pages: ['lessons/01-cells.md', 'lessons/02-membranes.md', 'slides/week1.slides.md'] }, readerCopy: true })).toBe('08f5022a8fadc887a7a20173e8985175f44f1b56e448b4c9b803a24797e81114');
  });
  it('blocks and data without a template change no output but the manifest\'s config hash', async () => {
    const a = await build({});
    const b = await build({ blocks: [{ id: 'chapters' }], data: DATA });
    for (const [k, v] of a.files) if (k !== 'orz-site-manifest.json') expect(dec(b.files.get(k)), k).toBe(dec(v));
    expect([...b.files.keys()]).toEqual([...a.files.keys()]);
  });
});

describe('[S.18] colours: every theme\'s front page text meets WCAG AA on every surface it sits on', () => {
  for (const id of FRONT_THEME_IDS) {
    it(id, () => {
      const p = frontPalette(id);
      for (const fg of ['text', 'soft', 'muted', 'link', 'linkHover', 'heading'] as const) {
        for (const bg of ['bg', 'surface', 'surface2', 'wash'] as const) expect(contrast(p[fg], p[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

describe('[S.18] real substrate: fixtures/front with the installed carriers', () => {
  it('builds with no error and no warning; the front page lists the four chapters in nav order, the titles open the study guides, a chapter with no slides shows none; the unknown block is kept and ignored', async () => {
    const { result } = await buildFolder(join(ROOT, 'fixtures', 'front'), { offline: true });
    expect(result.report.errors).toEqual([]);
    expect(result.report.warnings).toEqual([]);
    const h = html(result);
    const titles = [...h.matchAll(/<a class="tl" href="([^"]+)">([^<]+)</g)].map((m) => [m[1], m[2]]);
    expect(titles).toEqual([['study-guide/gases.md.html', 'Chapter: Gases'], ['study-guide/solutions.md.html', 'Chapter: Solutions'], ['study-guide/kinetics.md.html', 'Chapter: Chemical Kinetics'], ['study-guide/nuclear.md.html', 'Chapter: Nuclear Chemistry']]);
    expect(h).toContain('slides/kinetics.slides.html');
    expect(h).not.toContain('slides/nuclear');
    expect(h).not.toContain('B12');
    expect(h).toContain('<p class="print-url">Online: https://owner.github.io/chem/</p>');
    expect(h).toContain('Updated <time datetime="2026-11-26">26 November 2026</time>');
    expect(h).toContain('<a class="tap" href="owner.github.io/chem/">'.replace('href="owner', 'href="https://owner'));
  });
});

describe('[S.18] the shipped fonts', () => {
  it('src/front-fonts.ts is generated from assets/fonts/ (npx tsx scripts/front-fonts.ts) and holds every file the themes use', async () => {
    const { fontsModule } = await import('../scripts/front-fonts.js');
    const { readFileSync } = await import('node:fs');
    expect(readFileSync(join(ROOT, 'src', 'front-fonts.ts'), 'utf8')).toBe(fontsModule());
    const { FONT_FILES } = await import('../src/front-fonts.js');
    const { fontFiles } = await import('../src/front-theme.js');
    for (const id of FRONT_THEME_IDS) for (const f of fontFiles(frontPalette(id))) expect(FONT_FILES[f], `${id}: ${f}`).toBeTypeOf('string');
  });
});
