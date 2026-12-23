# Clips, Images, Music and Generated Shots

Read this file to find or make what the rushes lack.

## Contents

1. [Choose the origin](#1-choose-the-origin)
2. [Search with licences](#2-search-with-licences)
3. [Libraries](#3-libraries)
4. [Generate a missing shot](#4-generate-a-missing-shot)
5. [Keep the proof](#5-keep-the-proof)

## 1. Choose the Origin

Take the first line that gives an honest picture:

1. The user's footage, photos, screens and documents. Ask for them: "3 seconds of your hands
   on the machine" beats any library.
2. A real screen or document, captured and framed on the useful line, when its reuse is allowed.
3. A figure, diagram or interface drawn with this skill's templates.
4. A library clip (section 3), for a place, a gesture or a texture.
5. A generated shot (section 4), for what cannot be filmed or found.

Libraries and generated shots illustrate an idea. They never stand for a real event, customer,
place or result: label them when a viewer could believe it. Avoid the generic handshake and the
glowing brain; search the precise object of the sentence ("bakery oven opening", not "success").

## 2. Search with Licences

```bash
node "<skill-dir>/scripts/find_media.mjs" "bakery oven" --type video --limit 5
```

It searches Wikimedia Commons, NASA, Internet Archive and Openverse without a key, and Pexels and
Pixabay when the user has set `PEXELS_API_KEY` or `PIXABAY_API_KEY` in the environment. It prints
the author, the licence, the duty that follows from it, and the page. It downloads nothing.

- Send only general words: never the name of a client, a person or a secret project.
- English words find more. Try several precise phrases: the object, the gesture, the machine, the place.
  A source marked "failed" was not searched: run it again a minute later.
- A request for media only needs the script, the format and the use, nothing else. Without a script,
  search the theme first and ask for it with the results.
- Without a Pexels or Pixabay key, recent clips are rare: offer the user to set a free key, or to
  search their sites with words you give and send you the files.
- A title is not a picture: say which files you have not looked at.
- Show 2 or 3 candidates per missing shot with their pages, and download after the user's yes.
- Open the page of each chosen file: the licence printed there decides, not this summary. An
  uploader can be wrong, above all for films, television and music.
- Do not get around a site that blocks automated access: ask the user to download the file.

## 3. Libraries

Licences read on the official pages on 2026-12-24, except the two marked "not checked". They change:
open them again.

| Source                                                                                            | Good for                          | What the licence asks                                                                                                       |
| :------------------------------------------------------------------------------------------------ | :-------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| [Pexels](https://www.pexels.com/license/)                                                         | Modern clips, photos              | Free, credit optional. No sale of unaltered copies, no implied endorsement, no trademark. Its API asks for a link to Pexels |
| [Pixabay](https://pixabay.com/service/license-summary/)                                           | Clips, photos, music, effects     | Free, credit optional. No standalone resale; limits on visible brands and people                                            |
| [Coverr](https://coverr.co/license)                                                               | Short clips, some vertical        | Free, credit optional for files taken on the site; API use needs a credit                                                   |
| [Mixkit](https://mixkit.co/license/)                                                              | Clips, music, effects             | One licence per kind of item; some videos are "Restricted": read the label of each one                                      |
| [Unsplash](https://unsplash.com/license)                                                          | Photos                            | Free, credit optional. No sale without real changes                                                                         |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) | Places, science, history, sounds  | One licence per file, often credit, sometimes share-alike                                                                   |
| [NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/)                                  | Space, Earth, technology          | Usually no copyright in the United States; name NASA, no endorsement; logos, people and third-party images excluded         |
| [Internet Archive](https://archive.org/details/prelinger)                                         | Old films, adverts, archives      | One licence per item, sometimes wrong or missing                                                                            |
| [Openverse](https://openverse.org/)                                                               | Search across open images, sounds | Not checked: open the original page, its licence decides                                                                    |
| [Library of Congress, free to use](https://www.loc.gov/free-to-use/)                              | Historical photos, posters        | Not checked: read the rights note of the item                                                                               |
| [unDraw](https://undraw.co/license)                                                               | Flat illustrations                | Free without credit; automated search or download is forbidden: the user picks them                                         |
| [Lucide](https://lucide.dev/license)                                                              | Interface icons                   | ISC licence: keep the notice with the files                                                                                 |
| [Freesound](https://freesound.org/help/faq/)                                                      | Effects, ambiences                | One licence per sound: CC0, credit, or non-commercial                                                                       |
| [YouTube Audio Library](https://support.google.com/youtube/answer/3376882)                        | Music, effects                    | In YouTube Studio, with the user's account; some tracks need a credit                                                       |
| [Incompetech](https://incompetech.com/music/royalty-free/licenses/)                               | Instrumental music                | Free with the credit text it gives, or a paid licence                                                                       |

- "Royalty free" is not "no conditions". Non-commercial or no-derivatives files do not fit an
  edited video for a business. Share-alike can bind the finished work: ask the user first.
- Popular songs, films, series, sport and other creators' videos need permission. Trend sounds
  offered inside a social application are not cleared for a file exported from here, and business
  accounts often have fewer rights: the user adds them inside the application.
- A free file can still trigger an automatic copyright claim. Keep the proof (section 5).

## 4. Generate a Missing Shot

Follow the engine choice of `SKILL.md`: the agent's own image or video tool first
([`native-generation.md`](./native-generation.md)), then the local templates, then an external
service only after the user agreed to its cost and to the data it receives
([`generative-and-storyboard.md`](./generative-and-storyboard.md)).

| Missing                               | Make it with                                                      |
| :------------------------------------ | :---------------------------------------------------------------- |
| Figure, comparison, progress          | `overlay-metrics.html`, or the studio template for the key moment |
| Process, architecture, map            | HTML/SVG scene that builds itself, one element per sentence       |
| Product or object that is not filmed  | Real photo with a slow zoom, or a Blender or studio scene         |
| Presenter                             | `creator-explainer.html`                                          |
| Mood, metaphor, place, past or future | Native image, then a slow move; native video if the tool exists   |
| Screen that is messy or private       | Clean rebuild with invented data, labelled as a reconstruction    |

- Write a generated shot like a shot list: subject, action, frame, lens, light, movement,
  duration, format, what must not appear. Give the last frame of the shot before as a reference.
- Match it to the rushes: same direction of light, same height of camera, same frame rate, then
  grade and grain together. A shot that stays foreign is worse than a clear illustration.
- Make 2 to 4 s of useful action per shot. Check hands, text, logos and faces on frames.
- No readable text, figure or interface inside a generated picture: lay it over.
- Models that run on the user's own graphics card have different licences: some forbid regions or
  large companies. Read the licence of the exact weights before a commercial use.

## 5. Keep the Proof

Write `CREDITS.md` next to the edit, one line per added file: file, title, author, page, licence,
date, where it is used. Put the required credits in the description of the video. For generated
shots, note the tool and the date, and follow the platform's disclosure rule for realistic ones.
