// The one list of form headings. The issue forms in .github/ISSUE_TEMPLATE,
// the add-research skill and the parser all use these exact labels.
// scripts/test/fields.test.mjs fails if a form label drifts from this list.

export const ENTRY_FIELDS = {
  'What did you find?': 'claim',
  Area: 'area',
  'How did you test it?': 'method',
  Results: 'results',
  'Evidence level': 'evidence',
  Confidence: 'confidence',
  'Date run': 'date_run',
  'Related entries or ideas': 'related',
  'Data and notes': 'links',
  Sensitive: 'sensitive_check',
};

export const IDEA_FIELDS = {
  'The idea': 'idea',
  Area: 'area',
  'Why it might matter': 'why',
  'What would show it is worth pursuing': 'signal',
  'Related entries or ideas': 'related',
};

export const AREAS = [
  'ai-translation',
  'translation-helps',
  'checking',
  'alignment',
  'oral-audio',
  'tooling',
  'other',
];

export const STAGES = [
  'idea',
  'needs-definition',
  'experimenting',
  'needs-research',
  'verified',
  'adopted',
  'parked',
];

export const EVIDENCE = ['observed', 'confirmed', 'inferred', 'assumed'];
export const CONFIDENCE = ['low', 'medium', 'high'];

// The section of a proposed idea's body that the weekly routine owns and rewrites.
export const THINKING_START = '<!-- current-thinking:start -->';
export const THINKING_END = '<!-- current-thinking:end -->';

// The weekly idea inbox. AI-suggested ideas are comments on one issue per week,
// labelled idea-inbox, and only become proposed-idea issues once people vote.
export const INBOX_LABEL = 'idea-inbox';
export const INBOX_MARKER = '<!-- inbox-idea -->';
export const INBOX_DAYS = 28;
export const PROMOTE_AT = 2;
