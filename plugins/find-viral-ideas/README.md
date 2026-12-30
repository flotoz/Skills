# Find Viral Ideas

Starts from your video or idea: finds what sets viral videos of its niche apart, which
trends and music of the moment fit, and what to change before you post.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `find-viral-ideas-v*`

## Skills

| Skill                                                | What it does                                                                                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [find-viral-ideas](skills/find-viral-ideas/SKILL.md) | Finds dated trends, memes, sounds and formats for a theme and a network, turns them into ideas, reviews your video or post, and checks monetization and rights |

## Prerequisites

- **Web access** (search and page reading) in your agent. Without it, the skill
  names no current trend; it can still review a video or a script.
- **Optional**: a browser your agent can use, for trend pages that need
  JavaScript or a login. Otherwise it asks you for one capture.
- **Optional**: [Node.js](https://nodejs.org) 18+ for the two scripts, which have no
  dependency, and [FFmpeg](https://ffmpeg.org) to look at a video file.
- **Optional**: `YOUTUBE_API_KEY` in your environment, to list popular YouTube
  videos through the official API.

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install find-viral-ideas@flotoz-skills
```

Any agent, macOS / Linux / Git Bash (installs into `~/.agents/skills`, plus
`~/.claude/skills` when Claude Code is detected):

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/find-viral-ideas/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/find-viral-ideas/install.ps1 | iex
```

Advanced options (`--agent`, `--project`, `--ref`): see the
[repository README](https://github.com/flotoz/Skills#advanced-options).

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill find-viral-ideas -g
```

claude.ai: download `find-viral-ideas.zip` from the latest `find-viral-ideas-v*`
[release](https://github.com/flotoz/Skills/releases) and upload it in the
Skills settings.

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update find-viral-ideas@flotoz-skills` and restart Claude Code. For the
other install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/find-viral-ideas what is trending on TikTok for a student cooking account in France?
/find-viral-ideas review my-clip.mp4: what do viral videos of this niche do that mine does not?
/find-viral-ideas can I monetize film clip compilations on YouTube Shorts?
```

- **Refocuses first**: if the theme, network, goal or format is unclear, it asks up
  to four short questions, with a recommended answer. Say "you choose" to skip them.
- **Studies your niche**: from your video or idea, compares the videos that took off with the
  ordinary ones of the same accounts, and says what yours has or lacks.
- **Sorts trends and sounds**: stage, dated proof, fit with you, rights; then ride, adapt or skip.
- **Writes ideas you can film or draw**: first 3 seconds, format, sound, effort, money.
- **Reviews your work**: looks at the frames, gives at most three fixes with their time.
- **Reads your statistics** to find the likely reason a post stayed flat.
- **Checks money and rights** per network, on official pages with their date.
- Covers TikTok, Instagram, YouTube, Facebook, Snapchat, Pinterest, X and LinkedIn. What
  it can read of each depends on your agent and your accounts, and it says what it missed.

Limits: it never predicts views or gives a viral score, because nobody can. It does not
scrape networks, download other people's videos, publish, or edit your file. To make
the video, use [create-video](../create-video/README.md). Rights and revenue notes are
educational, not legal advice.

## License

[MIT](LICENSE)
