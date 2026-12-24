const API = 'https://api.github.com/graphql';

const QUERY = `query ($login: String!, $from: DateTime!, $to: DateTime!, $merged: String!) {
  user(login: $login) {
    avatarUrl(size: 400)
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      nodes { name primaryLanguage { name } }
    }
  }
  search(query: $merged, type: ISSUE, first: 100) {
    issueCount
    nodes { ... on PullRequest { title url mergedAt repository { nameWithOwner } } }
  }
}`;

async function request(url, options) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      return response;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
    }
  }
}

/**
 * Profile views counted by komarev.com. Only requests from GitHub's image proxy
 * add a view, so the 1px image in the README counts and this read does not.
 */
export async function fetchViews(login) {
  const response = await request(`https://komarev.com/ghpvc/?username=${login.toLowerCase()}`);
  const count = /<text[^>]*>([\d,]+)<\/text>/.exec(await response.text())?.[1];
  if (!count) throw new Error('komarev.com answered without a view count');
  return Number(count.replaceAll(',', ''));
}

/** First day of the month eleven months back, so the window always spans twelve calendar months. */
function windowStart(today) {
  const [year, month] = today.split('-').map(Number);
  return new Date(Date.UTC(year, month - 12, 1));
}

export async function fetchProfile({ login, token, today }) {
  const from = windowStart(today);
  const response = await request(API, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-readme' },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        login,
        from: from.toISOString(),
        to: new Date().toISOString(),
        merged: `is:pr is:merged is:public author:${login} -user:${login} sort:updated-desc`,
      },
    }),
  });
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(`GitHub GraphQL: ${errors.map((e) => e.message).join('; ')}`);

  const calendar = data.user.contributionsCollection.contributionCalendar;
  const months = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + i, 1));
    return { key: date.toISOString().slice(0, 7), label: date.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), count: 0 };
  });
  const byKey = new Map(months.map((month) => [month.key, month]));
  for (const day of calendar.weeks.flatMap((week) => week.contributionDays)) {
    const month = byKey.get(day.date.slice(0, 7));
    if (month) month.count += day.contributionCount;
  }

  const languages = new Map();
  for (const { name, primaryLanguage } of data.user.repositories.nodes) {
    if (primaryLanguage && name !== login) languages.set(primaryLanguage.name, (languages.get(primaryLanguage.name) ?? 0) + 1);
  }

  const merged = data.search.nodes.toSorted((a, b) => b.mergedAt.localeCompare(a.mergedAt));
  const avatar = await request(data.user.avatarUrl);

  return {
    avatar: `data:${avatar.headers.get('content-type')};base64,${Buffer.from(await avatar.arrayBuffer()).toString('base64')}`,
    contributions: calendar.totalContributions,
    since: from.toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    months,
    languages: [...languages].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    mergedCount: data.search.issueCount,
    mergedRepositories: new Set(merged.map((pr) => pr.repository.nameWithOwner)).size,
    merged,
  };
}
