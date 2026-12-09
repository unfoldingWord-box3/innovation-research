import { ENTRY_FIELDS, IDEA_FIELDS, AREAS, STAGES, EVIDENCE, CONFIDENCE, THINKING_START, THINKING_END, INBOX_LABEL, INBOX_MARKER } from './fields.mjs';

const NO_RESPONSE = '_No response_';

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Split an issue-form body into { heading: value }. GitHub renders each form
// field as "### Label" followed by the answer, and "_No response_" when empty.
// Only the form's own headings split the body, so a "### Step 1" that someone
// writes inside their method stays part of that answer.
export function sections(body, headings) {
  const out = {};
  if (typeof body !== 'string' || !headings?.length) return out;
  const text = stripThinking(body).replace(/\r\n/g, '\n');
  const pattern = new RegExp(`^### +(${headings.map(escape).join('|')}) *$`, 'm');
  const parts = text.split(pattern);
  for (let i = 1; i < parts.length; i += 2) {
    const value = (parts[i + 1] ?? '').trim();
    out[parts[i].trim()] = value === '' || value === NO_RESPONSE ? null : value;
  }
  return out;
}

export function stripThinking(body) {
  const start = body.indexOf(THINKING_START);
  const end = body.indexOf(THINKING_END);
  if (start === -1 || end === -1 || end < start) return body;
  return body.slice(0, start) + body.slice(end + THINKING_END.length);
}

export function currentThinking(body) {
  if (typeof body !== 'string') return null;
  const start = body.indexOf(THINKING_START);
  const end = body.indexOf(THINKING_END);
  if (start === -1 || end === -1 || end < start) return null;
  const text = body.slice(start + THINKING_START.length, end).trim();
  return text === '' ? null : text;
}

function pick(fields, raw) {
  const out = {};
  for (const [heading, key] of Object.entries(fields)) out[key] = raw[heading] ?? null;
  return out;
}

function oneOf(value, allowed) {
  if (typeof value !== 'string') return null;
  const v = value.trim().toLowerCase();
  return allowed.includes(v) ? v : null;
}

function labelValue(labels, prefix, allowed) {
  const hits = labels.filter((l) => l.startsWith(prefix)).map((l) => l.slice(prefix.length));
  const valid = hits.filter((h) => allowed.includes(h));
  return valid.length === 1 ? valid[0] : null;
}

export function kindOf(labels) {
  if (labels.includes(INBOX_LABEL)) return 'inbox';
  if (labels.includes('proposed-idea')) return 'idea';
  if (labels.includes('entry')) return 'entry';
  return null;
}

// Turn one GitHub issue (REST shape) into the record the dashboard and the
// routine read. Votes are filled in later, by build.mjs.
export function normalize(issue) {
  const labels = (issue.labels ?? []).map((l) => (typeof l === 'string' ? l : l.name)).filter(Boolean);
  const kind = kindOf(labels);
  const fieldMap = kind === 'idea' ? IDEA_FIELDS : ENTRY_FIELDS;
  const fields = pick(fieldMap, sections(issue.body, Object.keys(fieldMap)));
  const areaFromForm = oneOf(fields.area, AREAS);
  const record = {
    number: issue.number,
    url: issue.html_url,
    kind,
    title: (issue.title ?? '').replace(/^\[(Entry|Idea)\]\s*/i, ''),
    state: issue.state,
    created_at: issue.created_at,
    updated_at: issue.updated_at,
    closed_at: issue.closed_at ?? null,
    author: issue.user?.login ?? null,
    comments: issue.comments ?? 0,
    labels,
    area: areaFromForm ?? labelValue(labels, 'area:', AREAS),
    stage: labelValue(labels, 'stage:', STAGES),
    priority_now: labels.includes('priority:now'),
    needs_triage: labels.includes('needs-triage'),
    votes: { total: issue.reactions?.['+1'] ?? 0, trusted: null },
  };
  if (kind === 'entry') {
    Object.assign(record, {
      claim: fields.claim,
      method: fields.method,
      results: fields.results,
      evidence: oneOf(fields.evidence, EVIDENCE),
      confidence: oneOf(fields.confidence, CONFIDENCE),
      date_run: /^\d{4}-\d{2}-\d{2}$/.test(fields.date_run ?? '') ? fields.date_run : null,
      related: fields.related,
      links: fields.links,
    });
  } else if (kind === 'idea') {
    Object.assign(record, {
      idea: fields.idea,
      why: fields.why,
      signal: fields.signal,
      related: fields.related,
      current_thinking: currentThinking(issue.body),
    });
  }
  return record;
}

// One suggestion comment on an inbox issue, in the format the routine writes:
//
//   <!-- inbox-idea -->
//   **Suggested idea:** Title
//
//   **Area:** checking
//   **Builds on:** #1, #4
//
//   What to try and why.
//
// After promotion the routine adds "**Promoted to:** #12" and <!-- promoted:12 -->.
// Returns null for any comment without the inbox marker.
export function parseSuggestion(comment) {
  const body = typeof comment?.body === 'string' ? comment.body.replace(/\r\n/g, '\n') : '';
  if (!body.includes(INBOX_MARKER)) return null;
  const line = (label) => new RegExp(`^\\*\\*${label}:\\*\\*[ \\t]*(.*)$`, 'm').exec(body)?.[1]?.trim() || null;
  const title = line('Suggested idea');
  if (!title) return null;
  const promoted = /<!-- promoted:(\d+) -->/.exec(body);
  const text = body
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')
    .filter((l) => !/^\*\*(Suggested idea|Area|Builds on|Promoted to):\*\*/.test(l))
    .join('\n')
    .trim();
  return {
    comment_id: comment.id,
    url: comment.html_url ?? null,
    created_at: comment.created_at ?? null,
    title,
    area: oneOf(line('Area'), AREAS),
    builds_on: [...(line('Builds on') ?? '').matchAll(/#(\d+)/g)].map((m) => Number(m[1])),
    text: text === '' ? null : text,
    promoted_to: promoted ? Number(promoted[1]) : null,
    votes: { total: comment.reactions?.['+1'] ?? 0, trusted: null },
  };
}
