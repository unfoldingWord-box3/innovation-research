---
name: log-research
description: File a finding as an entry in unfoldingWord's innovation research log (unfoldingWord-box3/innovation-research). Use when the user says "log this finding", "log this research", "add this to the research log", or asks to record what an experiment showed.
---

# Log a research finding

Turn what the user found into one entry issue in `unfoldingWord-box3/innovation-research`. The repository is public, so nothing is filed until the user has seen the exact text and said yes.

## 1. Draft from the conversation

Fill each field from what the user has said or shown in this conversation. Do not invent setup details, numbers or dates. Where a field is unknown, ask for it, or leave it as `_No response_` if it is optional.

Required: the claim, area, how it was tested, results, evidence level, confidence, date run.

Areas: `ai-translation`, `translation-helps`, `checking`, `alignment`, `oral-audio`, `tooling`, `other`.

Evidence level, which the user picks; suggest one and say why:

- `observed`: seen once.
- `confirmed`: rerun, or checked by someone else.
- `inferred`: reasoned from other results.
- `assumed`: a working assumption, not yet tested.

Most first findings are `observed`, with `low` or `medium` confidence.

## 2. Check for sensitive details

Remove or ask about partner names, translator or field-staff names, and locations of teams. The user must confirm the entry names no one and nothing that could put anyone at risk.

## 3. Show the draft and ask

Show the title and the full body exactly as it will be filed, then ask whether to file it. Wait for a clear yes. If the user changes anything, show the new version.

## 4. File it

The body must use these headings exactly, in this order, because the dashboard's parser reads them:

```markdown
### What did you find?

<claim>

### Area

<area>

### How did you test it?

<method>

### Results

<results>

### Evidence level

<observed|confirmed|inferred|assumed>

### Confidence

<low|medium|high>

### Date run

<YYYY-MM-DD>

### Related entries or ideas

<#numbers, or _No response_>

### Data and notes

<links, or _No response_>

### Sensitive

- [X] This entry names no partner, person or place that could put anyone at risk.
```

Write the body to a temporary file, then run:

```bash
gh issue create --repo unfoldingWord-box3/innovation-research \
  --title "[Entry] <short title>" \
  --body-file <file> \
  --label entry --label "area:<area>" --label "stage:experimenting"
```

Give the user the issue's link. If `gh` fails, show the user the error and give them the body to paste into the entry form at `https://github.com/unfoldingWord-box3/innovation-research/issues/new?template=entry.yml`.
