import { readFileSync } from 'node:fs';
import { cookie, paragraph, rect, svg, text, textWidth } from './draw.mjs';

const WIDE = 840;
const HALF = 416;

const asset = (name) => readFileSync(new URL(`../assets/${name}`, import.meta.url));
const jpeg = (name) => `data:image/jpeg;base64,${asset(name).toString('base64')}`;
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

export function hero(t, { config, profile }) {
  const height = 440;
  const [cx, cy, r] = [650, 198, 158];
  return svg(WIDE, height, `${config.name.join(' ')}. ${config.headline.join(', ')}.`, `
<defs><clipPath id="avatar"><path class="turn" d="${cookie(cx, cy, r, 12, 0.05)}"/></clipPath></defs>
<path fill="${t.primaryContainer}" d="${rect(0, 0, WIDE, height, 56)}"/>
<path class="turn" fill="${t.tertiaryContainer}" d="${cookie(cx + 90, cy + 126, 86, 4, 0.13, -Math.PI / 4)}"/>
<image href="${profile.avatar}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#avatar)"/>
${config.name.map((line, i) => text(line, { x: 44, y: 120 + i * 86, size: 90, fill: t.onPrimaryContainer, style: 'display' })).join('')}
${config.headline.map((line, i) => text(line, { x: 48, y: 366 + i * 38, size: 29, fill: t.onPrimaryContainer, style: 'title' })).join('')}`);
}

/** One segment of a connected button group: outer corners full, inner corners small. */
export function linkButton(t, { label, index, count }) {
  const height = 60;
  const width = Math.round(textWidth(label, 22, 'title')) + 60;
  const left = index === 0 ? height / 2 : 12;
  const right = index === count - 1 ? height / 2 : 12;
  const [fill, ink] = index === 0 ? [t.primary, t.onPrimary] : [t.secondaryContainer, t.onSecondaryContainer];
  return svg(width, height, label, `<path fill="${fill}" d="${rect(0, 0, width, height, [left, right, right, left])}"/>`
    + text(label, { x: width / 2, y: 38, size: 22, fill: ink, style: 'title', anchor: 'middle' }));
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
