import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as cards from './cards.mjs';
import { fetchProfile } from './github.mjs';
import { createTheme } from './theme.mjs';

const root = new URL('../', import.meta.url);
const config = JSON.parse(readFileSync(new URL('profile.config.json', root)));
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('GITHUB_TOKEN is not set. Locally: GITHUB_TOKEN=$(gh auth token) npm run build');

const now = new Date();
const today = now.toLocaleDateString('en-CA', { timeZone: config.timezone });
const profile = await fetchProfile({ login: config.login, token, today });
const context = { config, profile };

const output = new URL('generated/', root);
mkdirSync(output, { recursive: true });
for (const mode of ['light', 'dark']) {
  const theme = createTheme(config.seed, mode === 'dark');
  const save = (name, content) => writeFileSync(new URL(`${name}-${mode}.svg`, output), content);
  save('hero', cards.hero(theme, context));
  save('activity', cards.activity(theme, context));
  save('merged', cards.merged(theme, context));
  save('languages', cards.languages(theme, context));
  save('home-screen', cards.homeScreen(theme, context));
  save('online-wallpapers', cards.onlineWallpapers(theme, context));
  save('github-theme', cards.githubTheme(theme, context));
  save('stack', cards.stack(theme, context));
  config.links.forEach(({ id, label }, index) =>
    save(`link-${id}`, cards.linkButton(theme, { label, index, count: config.links.length })));
}

function replaceSection(markdown, name, content) {
  const pattern = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!pattern.test(markdown)) throw new Error(`README.md has no "${name}" section markers`);
  return markdown.replace(pattern, (_, start, end) => `${start}${content}${end}`);
}

const escapeMarkdown = (value) => value.replace(/[\\`*_{}[\]()<>#|~]/g, '\\$&').replace(/@/g, '&#64;');
const mergedList = profile.merged.slice(0, 5)
  .map((pr) => `- [${escapeMarkdown(pr.title.trim())}](${pr.url}) in ${pr.repository.nameWithOwner}`)
  .join('\n') || 'No merged pull requests yet.';
const updated = now.toLocaleDateString('en-GB', { timeZone: config.timezone, day: 'numeric', month: 'long', year: 'numeric' });

const readme = new URL('README.md', root);
let markdown = readFileSync(readme, 'utf8');
markdown = replaceSection(markdown, 'merged', `\n${mergedList}\n`);
markdown = replaceSection(markdown, 'updated', updated);
writeFileSync(readme, markdown);

console.log(`${profile.contributions} contributions, ${profile.mergedCount} merged pull requests, updated ${updated}`);
