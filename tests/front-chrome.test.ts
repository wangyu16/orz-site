/**
 * (0.4) The front page in real Chrome (playwright-core, channel 'chrome';
 * run under `lockf /tmp/orz-heavy.lock` with the other Chrome lanes): each
 * template, light and dark, at 390 / 768 / 1280 px — no horizontal overflow,
 * nothing off-screen, every link target at least 24 px, This semester and
 * Chapters on the first screen, the self-hosted fonts loaded and no request
 * outside the site, a visible skip link and focus ring; Compact prints a
 * 20-chapter course on one page. Screenshots: .scratch/screenshots/front/.
 * (0.5) With course pages (`index.data.pages`) drawn in every template.
 * Claims S.18, S.19 (Chrome). Skips when Chrome is missing.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildSite } from '../src/build.js';
import { writeSite } from '../src/node.js';
import { FRONT_TEMPLATES } from '../src/types.js';
import { chromium, env, haveChrome, mapOf, readFolder, ROOT, serveFolder, tempDir, text } from './helpers.js';

const CHROME = await haveChrome();
const SHOTS = join(ROOT, '.scratch', 'screenshots', 'front');
const SIZES = [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1280, height: 860 }];

let browser: Browser;
beforeAll(async () => { if (CHROME) browser = await (await chromium())!.launch({ channel: 'chrome', headless: true }); mkdirSync(SHOTS, { recursive: true }); });
afterAll(async () => { await browser?.close(); });

async function serve(files: Map<string, Uint8Array>, config: unknown) {
  const r = await buildSite(files, config, await env());
  if (!r.ok) throw new Error(JSON.stringify(r.report.errors));
  const out = join(tempDir(), 'site');
  writeSite(out, r);
  return serveFolder(out, '/chem/');
}

describe.skipIf(!CHROME)('[S.18] the front page in Chrome', () => {
  for (const template of FRONT_TEMPLATES) {
    for (const theme of [null, 'dark-elegant-1']) {
      it(`${template}${theme ? ' (dark)' : ''}: no overflow, targets ≥ 24 px, semester and chapters on the first screen, own fonts, no outside request, skip link and focus ring`, async () => {
        const { files, config } = readFolder(join(ROOT, 'fixtures', 'front'));
        const c = config as { index: Record<string, unknown> };
        // (0.5) with course pages, one with a long title (its layout is checked with the rest)
        files.set('pages/lab-safety.md', new TextEncoder().encode(text('Lab safety', 'Goggles.')));
        files.set('pages/office-hours.md', new TextEncoder().encode(text('Office hours', 'Tuesdays.')));
        const pages = [{ title: 'Laboratory safety rules, protective equipment and what to do in an emergency', href: 'pages/lab-safety.md' }, { title: 'Office hours', href: 'pages/office-hours.md' }];
        const server = await serve(files, { ...c, index: { ...c.index, template, ...(theme ? { theme } : {}), blocks: [...(c.index.blocks as unknown[]), { id: 'announcement' }], data: { ...(c.index.data as object), pages, announcement: { text: 'Exam 1 is in week 6.', href: 'semester/syllabus.md' } } } });
        try {
          for (const size of SIZES) {
            const page = await browser.newPage({ viewport: size });
            const outside: string[] = [];
            page.on('request', (q) => { if (!q.url().startsWith(server.origin)) outside.push(q.url()); });
            await page.goto(server.url, { waitUntil: 'networkidle' });
            await page.evaluate(() => document.fonts.ready);
            const r = await page.evaluate(() => {
              const de = document.documentElement;
              const wide: string[] = [];
              for (const el of Array.from(document.querySelectorAll('body *'))) {
                const b = el.getBoundingClientRect();
                if (b.width && (b.right > de.clientWidth + 1 || b.left < -1) && !el.closest('.vh,.skip,svg,.jumpbar ul')) wide.push(`${el.tagName}.${el.className}`);
              }
              const small: string[] = [];
              for (const a of Array.from(document.querySelectorAll('a'))) {
                if (a.closest('.skip')) continue;
                const b = a.getBoundingClientRect();
                if (b.width && (b.height < 24 || b.width < 24)) small.push(`${a.textContent?.trim()} ${Math.round(b.width)}x${Math.round(b.height)}`);
              }
              const top = (s: string) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top : null; };
              return {
                overflow: de.scrollWidth - de.clientWidth, wide, small,
                sem: top('#sem-h'), chapters: top('#chapters'), pages: document.querySelectorAll('.cpages a').length,
                fonts: Array.from(document.fonts as unknown as Iterable<FontFace>).filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')),
              };
            });
            const name = `${template}${theme ? '-dark' : ''}-${size.width}`;
            await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
            expect(r.pages, name).toBe(2);
            expect(r.overflow, name).toBe(0);
            expect(r.wide, name).toEqual([]);
            expect(r.small, name).toEqual([]);
            expect(outside, name).toEqual([]);
            expect(r.fonts.length, name).toBeGreaterThan(0);
            expect(r.fonts.every((f) => ['Bricolage Grotesque', 'Cinzel', 'Source Serif 4'].includes(f)), `${name}: ${r.fonts}`).toBe(true);
            // the centre on the first screen (Sidebar on a laptop: chapters are the side column, always in view)
            expect(r.sem, name).not.toBeNull();
            expect(r.sem as number, name).toBeLessThan(size.height);
            expect(r.chapters as number, name).toBeLessThan(size.height);
            // keyboard: the first Tab shows the skip link, with the focus ring
            await page.keyboard.press('Tab');
            const skip = await page.evaluate(() => {
              const a = document.activeElement as HTMLElement;
              const b = a.getBoundingClientRect();
              const s = getComputedStyle(a);
              return { cls: a.className, top: b.top, outline: s.outlineStyle, width: s.outlineWidth };
            });
            expect(skip.cls, name).toBe('skip');
            expect(skip.top, name).toBeGreaterThanOrEqual(0);
            expect(skip.outline, name).toBe('solid');
            await page.close();
          }
        } finally { await server.close(); }
      });
    }
  }

  it('Compact prints a 20-chapter course on one page (Letter and A4); the font files are the shipped woff2', async () => {
    const files: Record<string, string> = {};
    const chapters = [];
    for (let i = 1; i <= 20; i++) {
      for (const k of ['study-guide', 'practice']) files[`${k}/c${i}.md`] = text(`C${i} ${k}`, 'Body.');
      files[`slides/c${i}.slides.md`] = text(`C${i} slides`, '<!-- slide -->\n## S');
      chapters.push({ title: `Chapter title number ${i} with a few words`, pages: [`study-guide/c${i}.md`, `slides/c${i}.slides.md`, `practice/c${i}.md`] });
    }
    const { config } = readFolder(join(ROOT, 'fixtures', 'front'));
    const c = config as { index: Record<string, unknown>; nav?: unknown };
    const server = await serve(mapOf(files), { ...c, nav: null, index: { ...c.index, template: 'compact', blocks: [{ id: 'header' }, { id: 'semester' }, { id: 'chapters', kinds: ['study-guide', 'slides', 'practice'] }, { id: 'description' }, { id: 'instructor' }, { id: 'licence' }, { id: 'updated' }], data: { ...(c.index.data as object), chapters, semester: [], description: 'A twenty-chapter course used to check the printed page.' } } });
    try {
      const page = await browser.newPage();
      await page.goto(server.url, { waitUntil: 'networkidle' });
      for (const format of ['Letter', 'A4'] as const) {
        const pdf = Buffer.from(await page.pdf({ format }));
        expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length, format).toBe(1);
      }
      await page.close();
    } finally { await server.close(); }
    const woff = readFileSync(join(ROOT, 'assets', 'fonts', 'BricolageGrotesque-normal-latin.woff2'));
    expect(woff.subarray(0, 4).toString('latin1')).toBe('wOF2');
  });
});
