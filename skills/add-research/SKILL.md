---
name: add-research
description: Add an entry (a finding from something someone tried) or a proposed idea to unfoldingWord's innovation research log, the GitHub repository unfoldingWord-box3/innovation-research. Use only when the user names that log or repository, for example "add this to the innovation research log", "log this finding in the research log", "record what this experiment showed in innovation research", or "propose an idea for innovation research". Do not use for general research questions, for logging in code or apps, or for notes and journals. If someone only says "log this" or "we should research X" without naming the log, do not start; at most, ask whether they want it in the innovation research log.
---

# Add to the innovation research log

This skill files one GitHub issue in `unfoldingWord-box3/innovation-research`: either an entry or a proposed idea. The repository is public, so nothing is filed until the user has seen the exact text and said yes.

## 0. Make sure the user means the research log

Go on only if the user named the innovation research log or its repository, in this message or earlier in the conversation, or invoked this skill by name (for example `/add-research`). If they did not, ask one question and wait: "Do you want me to add this to unfoldingWord's innovation research log? It is a public GitHub repository." Do not check for duplicates or draft anything until they say yes.

## 1. Decide which kind

| The user has… | File a… |
| --- | --- |
| tried something and seen a result | **entry** (section 3) |
| a question or something worth trying, not yet tested | **proposed idea** (section 4) |
| new results from rerunning an existing entry | **comment** on that entry, not a new issue |
| results that change an existing entry's claim | new **entry** that says which one it supersedes |

If it is unclear, ask: "Did you try this already, or is it something to try?"

## 2. Check what is already there

Look before filing, so the log does not fill up with near-duplicates:

```bash
gh issue list --repo unfoldingWord-box3/innovation-research --state open --label proposed-idea --limit 100 --json number,title
gh issue list --repo unfoldingWord-box3/innovation-research --state all --label entry --limit 100 --json number,title
```

Also check this week's idea inbox: `gh issue list --repo unfoldingWord-box3/innovation-research --state open --label idea-inbox --json number`, then read its comments.

- **Idea already open, or already suggested in the inbox:** tell the user and suggest a 👍 or a comment on it instead. File a new idea only if they still want one.
- **Related entries or ideas:** note their numbers for the "Related entries or ideas" field.
- **No `gh` (for example in claude.ai chat):** you cannot run this check. Do not say there are no duplicates. Tell the user the check was not run, and give them these links to look for themselves:
  - open ideas: `https://github.com/unfoldingWord-box3/innovation-research/issues?q=is%3Aissue+is%3Aopen+label%3Aproposed-idea`
  - entries: `https://github.com/unfoldingWord-box3/innovation-research/issues?q=is%3Aissue+label%3Aentry`
  - this week's idea inbox: `https://github.com/unfoldingWord-box3/innovation-research/issues?q=is%3Aissue+is%3Aopen+label%3Aidea-inbox`

## 3. An entry

### Draft

Fill each field from what the user has said or shown in this conversation. Do not invent setup details, numbers or dates. Ask for anything required that is missing. Optional fields that are unknown become `_No response_`.

- **Required:** the claim, area, how it was tested, results, evidence level, confidence, date run.
- **Areas:** `ai-translation`, `translation-helps`, `checking`, `alignment`, `oral-audio`, `tooling`, `other`.
- **Evidence level:** the user picks. Suggest one and say why:
  - `observed`: seen once.
  - `confirmed`: rerun, or checked by someone else.
  - `inferred`: reasoned from other results.
  - `assumed`: a working assumption, not yet tested.

  Most first findings are `observed`, with `low` or `medium` confidence.
- **Results:** include what did not work, not only what did.

### Body

Use these headings exactly, in this order. The dashboard's parser reads them.

```markdown
### What did you find?

<claim: one or two sentences someone else could test>

### Area

<area>

### How did you test it?

<setup, model and version, passages or books, prompts, how the result was scored>

### Results

<numbers or observations, including what did not work>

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

- **Title:** `[Entry] <short claim>`
- **Labels:** `entry`, `area:<area>`, `stage:experimenting`

## 4. A proposed idea

### Draft

- **Required:** the idea, the area, and why it might matter.
- **Optional:** what result would show it is worth pursuing, and related issue numbers. Ask about the first one: it helps the weekly rollup refine the idea later.

### Body

Use these headings exactly, in this order:

```markdown
### The idea

<what should be tried or looked into>

### Area

<area>

### Why it might matter

<who it would help and how>

### What would show it is worth pursuing

<the result that would move it forward or stop it, or _No response_>

### Related entries or ideas

<#numbers, or _No response_>
```

- **Title:** `[Idea] <short title>`
- **Labels:** `proposed-idea`, `stage:idea`, `area:<area>`

The user's own ideas are filed as proposed ideas directly. The idea inbox is only for ideas the weekly rollup suggests.

## 5. Check for sensitive details

Remove, or ask about, partner names, translator or field-staff names, and the locations of teams. The user must confirm that the issue names no one and nothing that could put anyone at risk.

## 6. Show it and ask

Show the title, the labels and the full body exactly as they will be filed. Then ask: "File this in unfoldingWord-box3/innovation-research?" Wait for a clear yes. If the user changes anything, show the new version and ask again.

## 7. File it

Use `gh` only when the user can write to the repository. Check first:

```bash
gh api repos/unfoldingWord-box3/innovation-research --jq .permissions.push
```

Go to section 8 instead when:

- you cannot run shell commands, or `gh` is not installed or not signed in; or
- the check does not print `true`. GitHub drops labels set by people without write access. An issue without its `entry` or `proposed-idea` label does not appear on the dashboard or in the weekly rollup. The form adds those labels itself.

Write the body to a temporary file, exactly as the user approved it. Add nothing to it: no footer, signature or "Generated by" line. Then run:

```bash
gh issue create --repo unfoldingWord-box3/innovation-research \
  --title "<title>" \
  --body-file <file> \
  --label "<label>" --label "<label>" --label "<label>"
```

- **Idea that builds on exactly one entry:** make it a sub-issue of that entry, so it shows under the entry on GitHub. The API takes the new issue's numeric `id`, not its number:

  ```bash
  id=$(gh api repos/unfoldingWord-box3/innovation-research/issues/<new number> --jq .id)
  gh api repos/unfoldingWord-box3/innovation-research/issues/<entry number>/sub_issues -X POST -F sub_issue_id="$id"
  ```

  If that call fails, the idea's "Related entries or ideas" field already links the entry. Tell the user it was not nested.
- **Comment on an existing entry:** anyone can comment, so the write-access check does not apply. Use `gh issue comment <number> --repo unfoldingWord-box3/innovation-research --body-file <file>`. Start the comment with the date run and the evidence level of the new result. Without `gh`, give the user the comment text and the entry's link, `https://github.com/unfoldingWord-box3/innovation-research/issues/<number>`, to paste it themselves.

Give the user the issue's link.

## When something fails

- **Labels missing after `gh issue create`:** the user lacks write access and the check in section 7 was skipped. Tell the user, and ask a maintainer to add `entry` or `proposed-idea` and the stage label. Without them the issue stays off the dashboard.
- **`gh` missing or not signed in:** give the user a pre-filled form link (section 8).

## 8. No `gh`: a pre-filled form link

In claude.ai chat, or anywhere else without a signed-in `gh`, build a link that opens the form with the text already filled in. The user reviews it on GitHub and clicks **Create**.

### What the link can and cannot fill

| Field type | Pre-filled from the link? |
| --- | --- |
| Title and text fields | Yes, including line breaks and Markdown |
| Dropdowns (Area, Evidence level, Confidence) | **No.** Not in any form tested. The user sets them on the form |
| The Sensitive checkbox | Possible, but leave it out: the user ticks it themselves |
| Labels | Leave `labels=` out. It replaces the form's own labels instead of adding to them. The form adds `entry` or `proposed-idea` and the stage label, and the weekly rollup adds the area label from the Area field |

### Build it

Start from `https://github.com/unfoldingWord-box3/innovation-research/issues/new?template=<form>`, then add `&<id>=<value>` for each text field that has a value. Encode every value as a URL component: spaces as `%20`, line breaks as `%0A`, `#` as `%23`, `&` as `%26`. Also encode `(` as `%28` and `)` as `%29`: `encodeURIComponent` leaves them as they are, and a `)` ends a Markdown link early. If you can run code, encode with it rather than by hand: `encodeURIComponent(v).replace(/\(/g, '%28').replace(/\)/g, '%29')`. Leave out fields with no value; do not send `_No response_`. Use the text exactly as the user approved it: add no footer, signature or "Generated by" line to any field.

**Entry**, form `entry.yml`:

| id | Field |
| --- | --- |
| `title` | `[Entry] <short claim>` |
| `claim` | What did you find? |
| `method` | How did you test it? |
| `results` | Results |
| `date_run` | Date run |
| `related` | Related entries or ideas |
| `links` | Data and notes |

**Proposed idea**, form `proposed-idea.yml`:

| id | Field |
| --- | --- |
| `title` | `[Idea] <short title>` |
| `idea` | The idea |
| `why` | Why it might matter |
| `signal` | What would show it is worth pursuing |
| `related` | Related entries or ideas |

Example:

```
https://github.com/unfoldingWord-box3/innovation-research/issues/new?template=proposed-idea.yml&title=%5BIdea%5D%20Check%20alignment%20with%20a%20second%20model&idea=Run%20a%20second%20model%20over%20each%20alignment%20and%20flag%20disagreements.&why=Reviewers%20could%20start%20with%20the%20verses%20most%20likely%20to%20be%20wrong.
```

### Give it to the user

1. Show the draft first, as in section 6, and wait for a yes.
2. Give the link as a Markdown link, `[Open the pre-filled form](<link>)`, and also as plain text in a code block, so it can be copied if the Markdown link does not work. Tell the user to:
   - set these on the form, whatever it shows when it opens: **Area** `<area>`; for an entry, also **Evidence level** `<level>` and **Confidence** `<confidence>`;
   - for an entry, tick **Sensitive** after checking the text once more;
   - click **Create**.
3. Also give the full text of each field, in case the link is cut short. Very long links can fail in some browsers and chat apps. If the link is over about 8,000 characters, leave the longest field out of the link and tell the user to paste it.
4. For an idea that builds on one entry, the user can nest it afterwards: on the entry's page, use **Create sub-issue → Add existing issue**. Say this is optional.
