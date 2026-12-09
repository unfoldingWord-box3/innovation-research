// Read-only GitHub access for build.mjs. Two sources share one interface:
// the live REST API, and a fixtures file for tests and local previews.

const API = 'https://api.github.com';

export function liveSource({ repo, token, fetchImpl = fetch }) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'innovation-research-build',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  async function pages(path) {
    const out = [];
    let url = `${API}${path}${path.includes('?') ? '&' : '?'}per_page=100`;
    while (url) {
      const res = await fetchImpl(url, { headers });
      if (!res.ok) {
        const err = new Error(`GitHub ${res.status} for ${path}`);
        err.status = res.status;
        throw err;
      }
      out.push(...(await res.json()));
      const next = /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') ?? '');
      url = next ? next[1] : null;
    }
    return out;
  }

  return {
    // Issues only: the issues endpoint also returns pull requests, which carry a pull_request key.
    issues: async () => (await pages(`/repos/${repo}/issues?state=all`)).filter((i) => !i.pull_request),
    collaborators: async () => (await pages(`/repos/${repo}/collaborators?affiliation=all`)).map((u) => u.login),
    thumbsUp: async (number) =>
      (await pages(`/repos/${repo}/issues/${number}/reactions?content=%2B1`)).map((r) => r.user?.login).filter(Boolean),
    comments: async (number) => pages(`/repos/${repo}/issues/${number}/comments`),
    commentThumbsUp: async (commentId) =>
      (await pages(`/repos/${repo}/issues/comments/${commentId}/reactions?content=%2B1`)).map((r) => r.user?.login).filter(Boolean),
  };
}

// fixtures: { issues: [...], collaborators: [...] | null, reactions: { "<number>": ["login", ...] },
//             comments: { "<number>": [comment, ...] }, commentReactions: { "<comment id>": ["login", ...] } }
export function fixtureSource(fixtures) {
  return {
    issues: async () => fixtures.issues.filter((i) => !i.pull_request),
    collaborators: async () => {
      if (!Array.isArray(fixtures.collaborators)) {
        const err = new Error('collaborators unavailable in fixtures');
        err.status = 403;
        throw err;
      }
      return fixtures.collaborators;
    },
    thumbsUp: async (number) => fixtures.reactions?.[String(number)] ?? [],
    comments: async (number) => fixtures.comments?.[String(number)] ?? [],
    commentThumbsUp: async (commentId) => fixtures.commentReactions?.[String(commentId)] ?? [],
  };
}
