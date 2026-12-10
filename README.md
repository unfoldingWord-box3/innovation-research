# unfoldingWord innovation research

A shared, timestamped log of what we try and what we learn, so that a finding from one person's side experiment becomes something the whole team can build on.

**Dashboard:** https://unfoldingword-box3.github.io/innovation-research/

## How it works

- **Entries.** Each finding is one GitHub issue, filed with the [research entry form](../../issues/new?template=entry.yml). The issue's creation time is the timestamp. Follow-up results go in as comments.
- **Proposed ideas.** Anything worth researching is an issue filed with the [proposed idea form](../../issues/new?template=proposed-idea.yml). Vote for the ideas you care about with a 👍 reaction.
- **Weekly rollup.** Once a week a Claude routine reads everything that changed since its last run. It updates [`rollup/ROLLUP.md`](rollup/ROLLUP.md), refines the proposed ideas with the new evidence, researches the two ideas with the most votes (posting what it finds as a comment on each), and moves ideas between stages. It saves the new rollup through a pull request that it merges itself, after checking that the pull request changes only the rollup files. To set it up, see [`routines/SETUP.md`](routines/SETUP.md).
- **Idea inbox.** Claude's own ideas do not become issues straight away. In a week when it has suggestions, it posts them as comments on a new issue labelled `idea-inbox` and closes the previous one, so only one inbox is open at a time. 👍 the suggestions worth pursuing: at two votes, the next rollup turns a suggestion into a proposed idea. To browse without the inbox, use [open issues except the inbox](../../issues?q=is%3Aissue+is%3Aopen+-label%3Aidea-inbox).
- **Dashboard.** A GitHub Action builds the dashboard from the issues every hour, after each merge to `main` and whenever an issue changes. Votes are reactions, which start no build, so vote counts can be up to an hour old. Every number on it is counted by code; Claude writes only the narrative.

## Stages

Every idea and entry carries one stage label:

| Stage | Meaning |
| --- | --- |
| `stage:idea` | Suggested, not yet shaped |
| `stage:needs-definition` | Worth doing, but the question or method is not clear yet |
| `stage:experimenting` | Being tried |
| `stage:needs-research` | Early results are in; more testing or reading is needed |
| `stage:verified` | Rerun or checked independently |
| `stage:adopted` | Now part of how we work |
| `stage:parked` | Set aside, with the reason in a comment |

The routine moves items between stages as evidence comes in and comments to say why. Anyone with write access can move one back. `priority:now` is a person's override when something cannot wait for votes.

## Evidence levels

Every entry says how sure it is, using the same words as the unfoldingWord platform's learnings:

- **observed**: seen once.
- **confirmed**: rerun or checked by someone else.
- **inferred**: reasoned from other results.
- **assumed**: a working assumption, not yet tested.

## Data

The dashboard publishes its data so other tools, including the unfoldingWord platform, can read it:

- `data/entries.jsonl`: one line per entry and idea.
- `data/stats.json`: the counts behind the dashboard.
- `data/suggestions.json`: the idea inbox's suggestions from the last four weeks, with their votes.

## Logging with Claude

The `add-research` skill adds entries and proposed ideas for you. It checks for similar ones, drafts the issue, shows it to you, and files it once you approve. Name the log when you ask, for example "log this finding in the research log" or "propose an idea for innovation research". Without the log's name, Claude asks before starting.

- **The instructions** are in [`skills/add-research/SKILL.md`](skills/add-research/SKILL.md). Change them by pull request; the tests check them against the issue forms.
- **The org-wide skill** is [`org-skill/add-research`](org-skill/add-research/SKILL.md), a short loader that reads those instructions from `main` each time it runs. Upload it once, after `skills/add-research/SKILL.md` is on `main`: until then the loader finds nothing and falls back to the blank forms. Changes merged here then reach everyone without a new upload. Upload it again only if its own name or description changes.
- **Without a signed-in `gh`** (in claude.ai chat, for example), the skill gives you a link that opens the form already filled in.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Agents read [AGENTS.md](AGENTS.md).

## License

Entries, ideas and rollups are licensed CC BY-SA 4.0; code is MIT. See [LICENSE.md](LICENSE.md).
