# Outlier Study: What Works in This Style, and When to Look

Read this file for a series, a new account, a paid test or stalled results on a feed (TikTok, Reels, Shorts,
YouTube), or when the user says "outliers", "what goes viral", "study the competition",
"dans le même style". An **outlier** is a video that did far better than the usual
result **of its own account**. It shows an idea or a form that travelled further than the
audience its maker already had.

## Contents

1. [Is it worth it?](#1-is-it-worth-it)
2. [What it can and cannot say](#2-what-it-can-and-cannot-say)
3. [Get the figures honestly](#3-get-the-figures-honestly)
4. [Choose the sample](#4-choose-the-sample)
5. [Describe the videos](#5-describe-the-videos)
6. [Rank and compare](#6-rank-and-compare)
7. [From pattern to video](#7-from-pattern-to-video)

## 1. Is It Worth It?

| Situation                                        | Study                                                | Why                                               |
| :----------------------------------------------- | :--------------------------------------------------- | :------------------------------------------------ |
| New account or new series on a feed              | **Full**                                             | The choice of format is repeated in every video   |
| Results have stopped growing for weeks           | **Full**, the user's own videos first                | Their own outliers are the closest evidence       |
| Unknown field, language or audience              | **Full** or quick                                    | Its codes cannot be guessed                       |
| One video for a feed                             | None. **Quick** (5 to 8 references) if the user asks | One hook does not repay the time                  |
| Paid advertisement                               | **Ad library**, not outliers                         | Paid reach says nothing of organic reach          |
| Several creative tests planned                   | **Quick**, to choose what to test                    | It sorts the ideas, the test decides              |
| Product film for a site, a conference, investors | None; 3 references of taste                          | The audience is given, nothing competes in a feed |
| Internal, documentation, tutorial, PR, bug       | None                                                 | Clarity decides                                   |
| Edit of existing footage, brand with fixed codes | None, except for the hook                            | The form is settled                               |
| News of the day                                  | None                                                 | The moment is over before the study               |

Two lines apply? The first one in the table wins. Say the answer in a sentence. When the user asks for a study that is not worth it,
tell them why and go on with the brief.

## 2. What It Can and Cannot Say

- It finds forms worth testing. It gives **no cause and no forecast**: one sees the winners, not the
  impressions, the retention, the promotion or the luck. Never promise views.
- One outlier is an accident until the same form works on **several accounts**.
- A form that is just as frequent in ordinary videos explains nothing. So always note
  some ordinary videos of the same accounts.
- The multiplier moves with the date: write the day of reading. "3x" is a convention, not a rule.
- An old outlier may be a dead trend: prefer the last 3 to 6 months.

## 3. Get the Figures Honestly

In this order:

1. **The user's own account**: export of the platform's statistics. Best source, it holds retention too
   (`scripts/read_retention.mjs`).
2. **YouTube**: the official Data API with the user's key, given through the environment.
   Read the uploads list of each channel, then the statistics of the videos.
3. **A tool that the user already has** (connector, subscription, export).
4. **By hand**: 5 accounts, their 15 latest videos over 7 days old, ordinary ones included. The user searches in the application
   (give the words to type), then sends a capture of each grid; you fill the CSV. The grid has no dates: open only the
   outliers for theirs, and write an approximate date over 7 days old for the others.
5. **Paid advertising**: TikTok Creative Center, Top Ads. Its videos were paid for: `paid` is `yes`.

Never scrape: the terms of TikTok and YouTube forbid automated collection without their
permission (read 2026-12-26). Do not download the videos, do not open an account for it, and do not
propose a tool that gets round this. A web search finds accounts and public analyses, not
reliable counts. **Without figures, say so**, and never
write an invented count. Do not leave the user with homework only: in the same answer, give one format as a
**hypothesis**, from references that could really be watched or from the goal in
[`choose-direction.md`](./choose-direction.md), with the short list of what the study would confirm. They choose to
start with it or to collect first; the direction is revised after the study.

Counts are not equal between platforms, nor in time: since 2025-03-31 a YouTube Shorts view
counts every start or replay. Do not mix platforms, nor videos from both sides of that date.

## 4. Choose the Sample

- **Full**: 6 to 12 accounts, 20 to 30 recent videos each. By hand, 5 accounts of 15: a first clue, where `WEAK` is a usual result. **Quick**: 5 to 8 outliers from 3 accounts or
  more, without statistics, presented as such.
- Same language or same audience, same format, same length class. Shorts and long films
  are two different groups, even on one channel.
- Mostly accounts of the user's size or smaller, and at least two from a **neighbouring
  field**: that is where a form that is new for this audience comes from.
- Leave out: paid or sponsored videos, celebrities, giveaways, reposts, news, less than 7 days old.

## 5. Describe the Videos

Watch each outlier, and two or three ordinary videos of each account. Note what is seen, not
what is supposed:

```text
First frame:  what is on screen, words shown
First 3 s:    promise, and the kind of hook (explainer-video.md, section 2)
Structure:    beats with their times
Style:        filmed, captures, drawn, type; ground and accent
Rhythm:       shots in the first 10 s, then usual length of a shot
Movement:     the one that comes back
Sound:        voice, music, silence, text alone
Payoff:       where the promise is kept, how it ends
Subject:      would it work with another form?
Comments:     what people quote, ask or dispute
```

Then give each video **one** `pattern`: the shortest name of the form that could serve another
subject ("result first, then rewind"), not the subject ("bike chain") nor a
quality ("dynamic"). Use the same names for ordinary videos. If the user only
watches, ask for the first 3 seconds and the structure: they carry most of it.

## 6. Rank and Compare

One line per video: `account,format,views,published,paid,pattern,url`. Dates are `YYYY-MM-DD`; `paid` is `yes` or `no`;
views may be written `1.2M`. `format` separates shorts from long films.

```bash
node "<skill-dir>/scripts/rank_outliers.mjs" videos.csv [--min 3] [--today YYYY-MM-DD]
```

It compares each video with the median of the others of its account and format, ignores paid
videos, those under 7 days and groups under 11 videos, and says what it ignored. Then:

- `KEEP`: the pattern is on 3 accounts or more, and at least twice as frequent among outliers as
  among ordinary videos. Worth a test.
- It needs a `pattern` on 6 ordinary videos or more, chosen without looking at their views, and says how many had none.
- `WEAK`: everything else. An idea, not a finding: do not present it as a result.

Then look yourself at the lines left out: a small account full of ordinary videos in the "kept" pattern is
evidence against it. Outliers of one week may come from an event. Under 6 accounts, call the result a first
clue, not a study.

Nothing kept is a result too: in this field the subject counts more than the form. Say it, and
work on the promise.

## 7. From Pattern to Video

Take the **form** (order, rhythm, point of view, kind of hook). Never take the text, the
pictures, the music, the character, the logo or the exact layout: it is someone's
work, and a copy arrives after the original. The subject and the proof come from the user.

Give this before the direction card:

```text
Read on <date>: <n> videos, <n> accounts, <what was left out>
Kept:    <pattern>, <n> outliers on <n> accounts, <x %> against <y %> of ordinary videos
Example: <link>, <multiplier>, what it does in the first 3 s
Ours:    <same form, our subject, our proof>, and what we do differently
Tests:   A <reference version> | B <one thing changed> | C <one other thing changed>
Decide:  after <n> days, on <retention at 3 s, or completion, against our usual>
```

One change per test, or the result says nothing. After publishing, read the user's own curve:
from the tenth video, it is worth more than any study of others.
