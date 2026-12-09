# Rollup

*Covers everything up to 2026-12-09T22:54:32Z. This week's window: all time (first run) to 2026-12-09T22:54:32Z.*

## This week

This is the first rollup. The log holds 1 entry and 1 proposed idea, from 1 contributor.

- **New entry #1:** pre-seeding AI drafting with declarative Translation Question (TQ) answers and Translation Words (TWL) key terms improved drafts of held-out Titus 3:1–8 in a ciphered Malayalam stand-in. Evidence: `observed`, confidence medium.
- **New idea #2:** an AI-first translation workflow that asks the translator for the input that most improves the next draft. It builds on #1.
- **Stage move:** #1 moved from `stage:experimenting` to `stage:needs-research`, because its results come from one `observed` run with no rerun yet (#1, #2).
- **Idea refined:** #2 now has a "Current thinking" section.
- **Inbox:** #3 holds 3 suggestions for the week of 2026-12-07.

## What we know

**ai-translation**

- *Observed, one run (#1):* On held-out Titus 3:1–8, corpus chrF was 43.11 with Scripture only (A), 47.48 with TQ answers and key terms but no Scripture (C), and 49.35 with Scripture plus static helps (B). Adding 5 targeted "Active TQ" answers raised it to 53.41 (D). A 3-word human starter per verse raised it to 56.07 (E).
- *Observed, one run (#1):* Key-term recall was 37.5% (6/16) in A, 56.2% (9/16) in B, C and D, and 62.5% (10/16) in E.
- *Observed, one run (#1):* From ciphered TQ answers alone, a blind agent extracted 34 of 46 Titus key terms and abstained on 12. On manual check, 33 of 34 (97.1%) were correct in meaning.
- *Observed (#1):* Static en_tq answers covered 78.3% of unique key terms in Titus, 69.6% in Philemon and 50.0% in Ruth.

**Failure modes recorded in #1**

- TQ answers that kept question wording leaked question particles into drafted Scripture (Titus 3:5). #1 concludes that TQ answers must be declarative.
- Door43 `ml_irv` Titus (v5) had the labels of verses 6 and 7 swapped, which distorted scoring until it was corrected.

No finding is `confirmed` yet: the log has 0 verified items.

## Trends

- *Inferred:* Active TQ answers and human starter words helped different verses in #1. Active TQ answers led where a verse held terms the helps did not cover (3:2, 3:4, 3:6). Starter words led where a verse needed its sentence frame (3:1, 3:3). This suggests the two inputs are complementary, but it rests on 8 verses from one run.
- *Inferred:* TQ coverage of key terms falls from Titus to Ruth (#1). With 3 books measured, it is not yet clear whether this follows genre.

## Contradictions and open questions

- No results disagree yet; there is only one entry.
- Do the gains in #1 hold on other books, other passages, and real (not ciphered) languages? A rerun by someone else would settle this and could move #1 to `confirmed` (#1, #2).
- How would a workflow choose which question has the most leverage at each step? #2 proposes this, but no entry tests it yet.

## Proposed ideas

Ranked by 👍 from collaborators (vote filter: `collaborators`).

- **#2, AI-first translation workflow that asks for the highest-leverage input** (0 votes, `stage:idea`). It waits on more evidence for #1 before a prototype.

No idea had any votes, so none was researched this week.

This week's inbox is #3, with 3 suggestions: a book-by-book map of TQ key-term coverage, a check for question wording in TQ answers, and a scan of Door43 USFM for swapped verse labels. None has reached the 2 votes needed to promote it. No suggestions were promoted.

## Waiting for triage

None. 0 records have `needs-triage`.
