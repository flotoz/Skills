# YouTube Channel: Monetisation, Titles and Thumbnails, Next Episode

Read this file for a channel or a series on YouTube, with or without a face ("chaîne sans visage", "faceless"),
a question on monetisation, a title, a thumbnail ("miniature"), or an episode that must not repeat the last one.
The film itself keeps its own guide.

## Contents

1. [What YouTube pays for](#1-what-youtube-pays-for)
2. [AI label](#2-ai-label)
3. [Does this episode repeat the others?](#3-does-this-episode-repeat-the-others)
4. [Titles and thumbnails](#4-titles-and-thumbnails)

## 1. What YouTube Pays For

Never promise monetisation: YouTube looks at the channel, not at one video, and decides. The thresholds (subscribers, hours) change: read them on [its page](https://support.google.com/youtube/answer/72851). Pages read 2027-01-02; open them again
before an answer that someone will rely on ([channel policies](https://support.google.com/youtube/answer/1311392)).

| On the channel                                                                             | Says YouTube                                                                 |
| :----------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| No face, AI used for the script or a background                                            | Not a problem by itself                                                      |
| Same intro, outro and look, each episode with its own subject and story                    | Allowed                                                                      |
| Videos that look made from a template, or feel repetitive when watched in a row            | Not paid                                                                     |
| Slideshow or scrolling text with little story, comment or teaching                         | Not paid                                                                     |
| Someone else's videos with no real comment of one's own, **even with their permission**    | Not paid ("reused content")                                                  |
| An AI character that poses as a human expert and advises on health, law, money or politics | Not paid. Without a face: give sources, no "I, a doctor", no personal advice |

The page does not speak of synthetic voices: say so, rather than "allowed" or "forbidden".

**When the user asks for a machine that publishes alone** ("30 videos a day", "the same video on 50 subjects"): say that
this is the case described above, in one sentence, then offer fewer episodes with something of theirs in each: a test, a
figure they computed, a document they read, an opinion they defend. Ask for it: "what do you know that the other videos do not say?"

Do not download the videos of others, for their pictures or for their script: [`outlier-study.md`](./outlier-study.md)
section 3. The user's own videos are in YouTube Studio (Content, the video's menu, Download).

## 2. AI Label

YouTube asks for the "AI use" declaration when the content **looks real** and is not: a real person who says or does what
they did not, a real place or event altered, a realistic scene that never happened, AI music as the main subject
([help](https://support.google.com/youtube/answer/14328491), read 2027-01-02). Not for drawings and charts, captions, a
script or a thumbnail made with AI, or one's own cloned voice. A synthetic voice that reads the user's script is not
mentioned: recommend saying it in the description. Declaring does not reduce the audience, says the same page.

List in the delivery what has to be declared. The user ticks the box.

## 3. Does This Episode Repeat the Others?

From the second episode, compare before the preview, with the `film.json` of the earlier ones (three to five are enough):

```bash
node "<skill-dir>/scripts/check_series.mjs" film.json ../episode-1/film.json ../episode-2/film.json
```

It measures the opening, the chapters, the order of the pictures, the sentences of the body and the files. Each `REPEAT`
is a question, not a fault: keep what makes the series recognisable (name, colours, voice, one ritual), change what
carries the subject (hook, kind of proof, outline). The limits come from practice: they are not YouTube's, and passing
them proves nothing about monetisation. No `film.json`? Compare the scripts yourself on the same five points, and say so.

## 4. Titles and Thumbnails

Three pairs on **three different ideas**, not three wordings. Title and thumbnail share the work: the picture shows, the
title names, and neither repeats the other. Both keep the promise that the film pays.

| Layout    | Use when                         | Holds                                           |
| :-------- | :------------------------------- | :---------------------------------------------- |
| `picture` | The subject has a strange object | One picture, one thing in it, 1 to 4 words      |
| `figure`  | One number surprises             | The number, a few words. Its source in the film |
| `compare` | Two states tell the story        | Two pictures or words, a label each             |

```json
{
  "title": "Why is the sky blue at noon?",
  "format": "youtube",
  "duration": "8:12",
  "theme": { "bg": "#11131a", "ink": "#ffffff", "accent": "#ffd23f" },
  "variants": [
    {
      "layout": "picture",
      "src": "sky.jpg",
      "credit": "NASA, public domain",
      "text": "It is *violet*",
      "side": "left"
    },
    {
      "layout": "figure",
      "value": "×10",
      "text": "more *blue*",
      "title": "The colour that we lose at noon"
    },
    {
      "layout": "compare",
      "sides": [
        { "label": "Noon", "value": "blue" },
        { "label": "Evening", "value": "red" }
      ]
    }
  ]
}
```

```bash
node "<skill-dir>/scripts/make_thumbnails.mjs" thumbnails.json thumbnails
```

- `title` in a variant is the title of that pair; `duration` fills the badge.
- It writes each thumbnail in `3840×2160` (`"format": "shorts"`: `2160×3840`) and a sheet with the size of a phone list
  and the duration badge. It refuses words too small, cut, or under the badge. Look at the small row: is the idea there in one second?
- Pictures: a frame of the film, the user's photo, the built-in image tool, or a free library with its licence
  ([`media-sources.md`](./media-sources.md)). `side` puts the words away from the subject, `focus` (`"70% 40%"`) moves the picture.
- Never a scene, a face or a figure that the film does not show. A drawing made for the thumbnail is fine if the film
  shows the same thing; a figure needs its real source first.
- **Test**: YouTube compares up to three titles, thumbnails or pairs, and keeps the one with the most watch time. On a
  computer, with advanced features, not for Shorts ([help](https://support.google.com/youtube/answer/13861714), read
  2027-01-02). The user starts it in Studio; no clear winner is a usual result.
