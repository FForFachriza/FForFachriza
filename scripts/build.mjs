import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as cards from './cards.mjs';
import { escapeXml } from './draw.mjs';
import { fetchProfile, fetchViews } from './github.mjs';
import { createTheme } from './theme.mjs';

const root = new URL('../', import.meta.url);
const config = JSON.parse(readFileSync(new URL('profile.config.json', root)));
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('GITHUB_TOKEN is not set. Locally: GITHUB_TOKEN=$(gh auth token) npm run build');

const now = new Date();
const today = now.toLocaleDateString('en-CA', { timeZone: config.timezone });
const profile = await fetchProfile({ login: config.login, token, today });
const readme = new URL('README.md', root);
let markdown = readFileSync(readme, 'utf8');
const views = await fetchViews(config.login).catch((error) => {
  const last = /alt="([\d,]+) profile views"/.exec(markdown)?.[1];
  if (!last) throw error;
  console.warn(`${error.message}. Keeping the last count, ${last}.`);
  return Number(last.replaceAll(',', ''));
});
const context = { config, profile, views };
const latest = profile.merged.slice(0, 6);

const output = new URL('generated/', root);
rmSync(output, { recursive: true, force: true });
mkdirSync(output);

// GitHub caches images by path and drops query strings, so the content hash goes
// in the file name. Otherwise a new README shows the previous cards for a while.
const files = new Map();
for (const mode of ['light', 'dark']) {
  const theme = createTheme(config.seed, mode === 'dark');
  const save = (name, content) => {
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 8);
    const file = `${name}-${mode}.${hash}.svg`;
    writeFileSync(new URL(file, output), content);
    files.set(`${name}-${mode}`, file);
  };
  save('hero', cards.hero(theme, context));
  save('views', cards.views(theme, context));
  save('activity', cards.activity(theme, context));
  save('merged', cards.merged(theme, context));
  save('languages', cards.languages(theme, context));
  save('home-screen', cards.homeScreen(theme, context));
  save('online-wallpapers', cards.onlineWallpapers(theme, context));
  save('github-theme', cards.githubTheme(theme, context));
  save('stack', cards.stack(theme, context));
  latest.forEach((pr, i) => save(`merged-${i + 1}`, cards.mergedPill(theme, { pr })));
  for (const link of config.links) save(`link-${link.id}`, cards.linkButton(theme, link));
}

function replaceSection(markdown, name, content) {
  const pattern = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!pattern.test(markdown)) throw new Error(`README.md has no "${name}" section markers`);
  return markdown.replace(pattern, (_, start, end) => `${start}${content}${end}`);
}

const pills = latest.map((pr, i) => {
  const alt = escapeXml(`${pr.title} (${pr.repository.nameWithOwner})`.replace(/\s+/g, ' '));
  const image = `generated/merged-${i + 1}`;
  return `<a href="${pr.url}"><picture><source media="(prefers-color-scheme: dark)" srcset="${image}-dark.svg"><img src="${image}-light.svg" alt="${alt}" width="408"></picture></a>`;
});
const mergedSection = pills.length ? `<p align="center">${pills.join(' ')}</p>` : 'No merged pull requests yet.';
const updated = now.toLocaleDateString('en-GB', { timeZone: config.timezone, day: 'numeric', month: 'long', year: 'numeric' });

markdown = replaceSection(markdown, 'merged', `\n${mergedSection}\n`);
markdown = replaceSection(markdown, 'updated', updated);
markdown = markdown.replace(/alt="[\d,]+ profile views"/, `alt="${views.toLocaleString('en')} profile views"`);
markdown = markdown.replace(/generated\/([\w-]+-(?:light|dark))(?:\.[0-9a-f]{8})?\.svg/g, (_, name) => {
  if (!files.has(name)) throw new Error(`README.md uses generated/${name}.svg, which no card produces`);
  return `generated/${files.get(name)}`;
});
writeFileSync(readme, markdown);

console.log(`${profile.contributions} contributions, ${profile.mergedCount} merged pull requests, ${views} views, updated ${updated}`);
