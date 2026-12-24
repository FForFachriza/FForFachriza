import { readFileSync } from 'node:fs';
import { clamp, cookie, drawable, paragraph, rect, svg, text, textWidth } from './draw.mjs';

const WIDE = 840;
const HALF = 416;

const asset = (name) => readFileSync(new URL(`../assets/${name}`, import.meta.url));
const jpeg = (name) => `data:image/jpeg;base64,${asset(name).toString('base64')}`;
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

const icons = JSON.parse(asset('icons.json'));

function icon(name, { x, y, size, fill }) {
  const { origin, size: box, path } = icons[name];
  const scale = size / box;
  return `<path fill="${fill}" transform="translate(${x - origin[0] * scale} ${y - origin[1] * scale}) scale(${scale})" d="${path}"/>`;
}

export function hero(t, { config, profile }) {
  const { greeting, name, tagline, chips } = config.hero;
  const height = 340;
  const [cx, cy, r] = [158, height / 2, 112];
  const x = 306;

  let chipX = x;
  const chipRow = chips.map(({ icon: glyph, label }) => {
    const [size, chipHeight] = [21, 46];
    const width = Math.round(textWidth(label, size, 'title')) + 60;
    const chip = `<path fill="${t.secondaryContainer}" d="${rect(chipX, 248, width, chipHeight, 14)}"/>`
      + icon(glyph, { x: chipX + 13, y: 260, size: 22, fill: t.onSecondaryContainer })
      + text(label, { x: chipX + 42, y: 278, size, fill: t.onSecondaryContainer, style: 'title' });
    chipX += width + 10;
    return chip;
  });

  return svg(WIDE, height, `${greeting} ${name}. ${tagline} ${chips.map((c) => c.label).join(', ')}.`, `
<defs>
<clipPath id="card"><path d="${rect(0, 0, WIDE, height, 44)}"/></clipPath>
<clipPath id="avatar"><path class="turn" d="${cookie(cx, cy, r, 8, 0.05)}"/></clipPath>
</defs>
<g clip-path="url(#card)">
<path fill="${t.surfaceContainer}" d="${rect(0, 0, WIDE, height, 0)}"/>
<path class="turn" fill="${t.primaryContainer}" d="${cookie(796, 10, 118, 7, 0.14, 0.3)}"/>
<path class="turn" fill="${t.tertiaryContainer}" d="${cookie(744, 338, 70, 5, 0.17)}"/>
<path class="turn" fill="${t.secondaryContainer}" d="${cookie(822, 238, 38, 9, 0.06)}"/>
</g>
<path class="turn" fill="${t.primary}" d="${cookie(cx, cy, r + 8, 8, 0.06, -Math.PI / 2 + Math.PI / 8)}"/>
<image href="${profile.avatar}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#avatar)"/>
${text(greeting, { x: x + 2, y: 84, size: 30, fill: t.onSurfaceVariant })}
${text(name, { x, y: 152, size: 63, fill: t.onSurface, style: 'display' })}
${text(tagline, { x: x + 2, y: 204, size: 25, fill: t.onSurfaceVariant })}
${chipRow.join('')}`);
}

export function linkButton(t, { id, label }) {
  const height = 56;
  const width = Math.round(textWidth(label, 20, 'title')) + 66;
  return svg(width, height, label, `<path fill="${t.secondaryContainer}" d="${rect(0, 0, width, height, height / 2)}"/>`
    + icon(id, { x: 17, y: 17, size: 22, fill: t.onSecondaryContainer })
    + text(label, { x: 47, y: 35, size: 20, fill: t.onSecondaryContainer, style: 'title' }));
}

export function views(t, { views: count }) {
  const height = 88;
  const value = count.toLocaleString('en');
  const label = 'profile views';
  const labelX = 98 + textWidth(value, 44, 'display') + 12;
  const width = Math.round(labelX + textWidth(label, 23, 'title')) + 36;
  return svg(width, height, `${value} ${label}`, `
<path fill="${t.primaryContainer}" d="${rect(0, 0, width, height, height / 2)}"/>
<path class="turn" fill="${t.primary}" d="${cookie(46, 44, 35, 8, 0.06)}"/>
${icon('views', { x: 28, y: 26, size: 36, fill: t.onPrimary })}
${text(value, { x: 98, y: 60, size: 44, fill: t.onPrimaryContainer, style: 'display' })}
${text(label, { x: labelX, y: 60, size: 23, fill: t.onPrimaryContainer, style: 'title' })}`);
}

/** Month shapes share one scale: area is proportional to the count. */
function monthSizes(months, available, gap) {
  const slot = 48;
  const size = (scale, count) => Math.sqrt(count) * scale;
  const total = (scale) => months.reduce((sum, m) => sum + Math.max(slot, size(scale, m.count)), gap * (months.length - 1));
  let [low, high] = [0, 190 / Math.sqrt(Math.max(1, ...months.map((m) => m.count)))];
  if (total(high) > available) {
    for (let i = 0; i < 40; i++) {
      const mid = (low + high) / 2;
      if (total(mid) > available) high = mid; else low = mid;
    }
    high = low;
  }
  const slack = (available - total(high)) / months.length;
  return months.map((m) => ({ ...m, size: size(high, m.count), slot: Math.max(slot, size(high, m.count)) + slack }));
}

export function activity(t, { profile }) {
  const height = 440;
  const [margin, gap, baseline] = [40, 6, 366];
  const summary = profile.months.map((m) => `${m.label} ${m.count}`).join(', ');
  let x = margin;
  const marks = monthSizes(profile.months, WIDE - margin * 2, gap).map((month, i) => {
    const cx = x + month.slot / 2;
    x += month.slot + gap;
    const mark = month.count
      ? `<path class="grow" style="animation-delay:${i * 45}ms" fill="${t.primary}" d="${cookie(cx, baseline - month.size / 2, month.size / 2, 9, 0.05)}"/>`
      : `<path fill="${t.outlineVariant}" d="${rect(cx - 10, baseline - 4, 20, 4, 2)}"/>`;
    const value = String(month.count);
    const valueSize = Math.min(44, month.size * 0.36);
    const inside = month.count && valueSize >= 15 && textWidth(value, valueSize, 'title') < month.size * 0.72;
    return mark
      + (inside ? text(value, { x: cx, y: baseline - month.size / 2 + valueSize * 0.36, size: valueSize, fill: t.onPrimary, style: 'title', anchor: 'middle' }) : '')
      + text(month.label, { x: cx, y: baseline + 38, size: 24, fill: t.onSurfaceVariant, anchor: 'middle' });
  });
  const total = profile.contributions.toLocaleString('en');
  return svg(WIDE, height, `${total} contributions since ${profile.since}. By month: ${summary}.`, `
<path fill="${t.surfaceContainer}" d="${rect(0, 0, WIDE, height, 44)}"/>
${text(total, { x: 36, y: 138, size: 128, fill: t.onSurface, style: 'display' })}
${text('contributions since', { x: 42, y: 184, size: 27, fill: t.onSurfaceVariant })}
${text(profile.since, { x: 42, y: 219, size: 27, fill: t.onSurfaceVariant })}
${marks.join('')}`);
}

export function merged(t, { profile }) {
  const height = 340;
  const count = String(profile.mergedCount);
  const size = Math.min(92, (92 * 130) / textWidth(count, 92, 'display'));
  return svg(HALF, height, `${plural(profile.mergedCount, 'pull request')} merged into ${plural(profile.mergedRepositories, 'repository').replace(/ys$/, 'ies')} owned by other people.`, `
<path fill="${t.tertiaryContainer}" d="${rect(0, 0, HALF, height, 44)}"/>
<path class="turn" fill="${t.tertiary}" d="${cookie(122, 120, 92, 8, 0.07)}"/>
${text(count, { x: 122, y: 120 + size * 0.36, size, fill: t.onTertiary, style: 'display', anchor: 'middle' })}
${text('merged pull requests', { x: 32, y: 262, size: 28, fill: t.onTertiaryContainer, style: 'title' })}
${text(`in ${profile.mergedRepositories} repos that aren't mine`, { x: 32, y: 298, size: 24, fill: t.onTertiaryContainer })}`);
}

/** One merged pull request. "fix(lsp): send files" reads as "Send files", with "fix" next to the repo name. */
export function mergedPill(t, { pr }) {
  const [height, left, maxWidth] = [112, 106, 278];
  const [, type, subject] = /^(?:(\w+)(?:\([^)]*\))?!?:\s+)?(.*)$/s.exec(pr.title.trim());
  const repo = pr.repository.nameWithOwner.split('/')[1];
  const title = drawable(subject) || `Pull request in ${repo}`;
  const lines = clamp(title[0].toUpperCase() + title.slice(1), 20, maxWidth, 2, 'title');
  const [meta] = clamp(type ? `${repo} \u00b7 ${type.toLowerCase()}` : repo, 18, maxWidth, 1);
  const top = height / 2 - (lines.length * 25 + 23) / 2;
  return svg(HALF, height, `${pr.title} (${pr.repository.nameWithOwner})`, `
<path fill="${t.surfaceContainerHigh}" d="${rect(0, 0, HALF, height, height / 2)}"/>
<path class="turn" fill="${t.primary}" d="${cookie(56, 56, 39, 8, 0.06)}"/>
${icon('merge', { x: 36, y: 36, size: 40, fill: t.onPrimary })}
${lines.map((line, i) => text(line, { x: left, y: top + 18 + i * 25, size: 20, fill: t.onSurface, style: 'title' })).join('')}
${text(meta, { x: left, y: top + lines.length * 25 + 17, size: 18, fill: t.onSurfaceVariant })}`);
}

export function languages(t, { profile }) {
  const height = 340;
  const top = profile.languages.slice(0, 5);
  const [x0, maxBar] = [164, 178];
  const peak = Math.max(1, ...top.map((l) => l.count));
  const rows = top.map(({ name, count }, i) => {
    const y = 108 + i * 45;
    const width = Math.max(8, (count / peak) * maxBar);
    return text(name, { x: 32, y: y + 17, size: 22, fill: t.onSurface })
      + `<path fill="${t.primary}" d="${rect(x0, y, Math.round(width), 22, [0, 8, 8, 0])}"/>`
      + text(String(count), { x: x0 + width + 10, y: y + 18, size: 22, fill: t.onSurface, style: 'title' });
  });
  return svg(HALF, height, `Public repos by main language: ${top.map((l) => `${l.name} ${l.count}`).join(', ')}.`, `
<path fill="${t.surfaceContainerHigh}" d="${rect(0, 0, HALF, height, 44)}"/>
${text('Repos by main language', { x: 32, y: 62, size: 28, fill: t.onSurface, style: 'title' })}
${rows.join('')}`);
}

const projectLabel = ({ title, description }) => `${title}. ${description}`;

export function homeScreen(t, { config }) {
  const project = config.projects['home-screen'];
  const height = 562;
  return svg(WIDE, height, projectLabel(project), `
<defs><clipPath id="shot"><path d="${rect(16, 16, WIDE - 32, 420, [40, 40, 16, 16])}"/></clipPath></defs>
<path fill="${t.secondaryContainer}" d="${rect(0, 0, WIDE, height, 56)}"/>
<image href="${jpeg('home-screen.jpg')}" x="16" y="16" width="${WIDE - 32}" height="455" clip-path="url(#shot)"/>
${text(project.title, { x: 40, y: 492, size: 46, fill: t.onSecondaryContainer, style: 'display' })}
${paragraph(project.description, { x: 41, y: 532, size: 28, fill: t.onSecondaryContainer, width: WIDE - 82 })}`);
}

const HALF_PROJECT_HEIGHT = 400;

function halfProject(t, project, picture) {
  return svg(HALF, HALF_PROJECT_HEIGHT, projectLabel(project), `
<path fill="${t.surfaceContainerHigh}" d="${rect(0, 0, HALF, HALF_PROJECT_HEIGHT, 44)}"/>
${picture}
${text(project.title, { x: 28, y: 306, size: 32, fill: t.onSurface, style: 'display' })}
${paragraph(project.description, { x: 28, y: 341, size: 22, fill: t.onSurfaceVariant, width: HALF - 52 })}`);
}

export function onlineWallpapers(t, { config }) {
  return halfProject(t, config.projects['online-wallpapers'], `
<defs><clipPath id="panel"><path d="${rect(12, 12, HALF - 24, 244, [32, 32, 12, 12])}"/></clipPath></defs>
<image href="${jpeg('online-wallpapers.jpg')}" x="12" y="12" width="${HALF - 24}" height="244" preserveAspectRatio="xMidYMid slice" clip-path="url(#panel)"/>`);
}

/** Nine cookies, one per theme, painted with that theme's own background and syntax colours. */
export function githubTheme(t, { config }) {
  const swatches = JSON.parse(asset('github-theme-swatches.json'));
  const marks = swatches.map((theme, i) => {
    const [cx, cy, r] = [60 + (i % 5) * 74 + (i > 4 ? 37 : 0), i > 4 ? 188 : 100, 38];
    const lines = [[-18, 22], [-11, 27], [-11, 17], [-18, 30]].map(([dx, width], row) =>
      `<path fill="${theme.lines[row]}" d="${rect(cx + dx, cy - 17 + row * 10, width, 4, 2)}"/>`);
    return `<path fill="${theme.bg}" stroke="${theme.border}" stroke-width="1.5" d="${cookie(cx, cy, r, 9, 0.05)}"/>${lines.join('')}`;
  });
  return halfProject(t, config.projects['github-theme'], marks.join(''));
}

/** Filled pills are in use now; the squarer tonal chips are the rest of the toolbox. */
export function stack(t, { config }) {
  const [height, size, padding, gap] = [68, 28, 30, 10];
  let [x, y] = [0, 0];
  const chips = config.stack.map(({ name, now }) => {
    const width = Math.round(textWidth(name, size, 'title')) + padding * 2;
    if (x + width > WIDE) [x, y] = [0, y + height + gap];
    const chip = `<path fill="${now ? t.primaryContainer : t.surfaceContainerHighest}" d="${rect(x, y, width, height, now ? height / 2 : 18)}"/>`
      + text(name, { x: x + padding, y: y + 44, size, fill: now ? t.onPrimaryContainer : t.onSurface, style: 'title' });
    x += width + gap;
    return chip;
  });
  const now = config.stack.filter((s) => s.now).map((s) => s.name).join(', ');
  const rest = config.stack.filter((s) => !s.now).map((s) => s.name).join(', ');
  return svg(WIDE, y + height, `Using now: ${now}. Also: ${rest}.`, chips.join(''));
}
