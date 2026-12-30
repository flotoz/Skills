# Trend Sources

## Contents

1. Where to look, by network
2. Search that finds recent things
3. Read the stage of a trend
4. Decode a meme, a sound or a word
5. Connected tools

Access checked on 2026-12-30. Pages change: if one fails, note it and go on.

## 1. Where to look, by network

| Network         | First source                                                                                                | Access                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| TikTok          | [Creative Center, Trends](https://ads.tiktok.com/business/creativecenter/inspiration/popular/hashtag/pc/en) | Needs JavaScript, and a login for the detail: browser or capture |
| Instagram       | In the app: professional dashboard, trending audio; the arrow next to a sound in Reels                      | App only, not in every country: capture                          |
| YouTube, Shorts | [Charts](https://charts.youtube.com/); the Data API list `mostPopular` through `fetch_trends.mjs`           | Charts need JavaScript; the API needs the user's key             |
| Pinterest       | [Pinterest Trends](https://trends.pinterest.com/)                                                           | JavaScript, business account. Good for seasons, weeks ahead      |
| X, Reddit       | Explore tab; the communities of the theme, sorted by top of the week                                        | Often closed to agents: browser, connector or capture            |
| Snapchat        | Spotlight, in the app                                                                                       | Capture                                                          |
| LinkedIn        | Posts of the field's accounts, with the date                                                                | Login: capture                                                   |
| All             | [Google Trends](https://trends.google.com/trending), Wikipedia most read: `fetch_trends.mjs`                | Open. News and search, **not** what is trending on a network     |

Take two sources of different kinds: one from the network, one outside it (press,
forum, search interest). When the network itself cannot be read, say it plainly:
the list then rests on what others wrote about it.

A page that needs a browser or a login: ask for **one** capture, with its address and
the filters to set (country, field, last 7 days), and work on the rest meanwhile.

## 2. Search that finds recent things

- Search in the language of the audience and in English: many formats arrive from
  English weeks before.
- Put the month and year in the query: `<network> trend <theme> <month> <year>`,
  `"<sound or phrase>" trend meaning`, `<theme> meme <month> <year>`.
- Weekly trend posts (social media tools, agencies) are useful leads. Open them, check
  the date of the **update**, and confirm each trend elsewhere: many recycle old lists.
- Look outside the theme too. A form that is common in a neighbouring field and still
  absent from the user's is the best find.
- Add the calendar: holidays, releases, matches, school dates in the next 2 to 6 weeks.
  It is the only trend one can prepare.

## 3. Read the stage of a trend

| Stage         | Signs                                                           | What to do                           |
| ------------- | --------------------------------------------------------------- | ------------------------------------ |
| **Emerging**  | Few accounts, one community, no article yet                     | Cheap test now                       |
| **Rising**    | Several fields take it up, variants differ from each other      | Best moment: ride within days        |
| **Peak**      | Explained in the press, brands use it, variants look alike      | Only with a real twist               |
| **Fading**    | People mock it, parodies of parodies, brands arrive late        | Skip, or make the joke about its end |
| **Evergreen** | Comes back each year or never left (before/after, ranking, POV) | Always usable; never call it a trend |

Give the sign you saw, not only the word. One capture shows a level, not a direction:
two dates are needed to say "rising"; otherwise write "stage unclear".

## 4. Decode a meme, a sound or a word

Answer in this order: what it means today, where it comes from (first known post, date,
person), how the use changed, its stage, who can use it without looking wrong, and its rights.

Look for the origin on a meme encyclopedia, the press and Wikipedia; several refuse
automated reading, so try another. Always search `<meme> origin controversy`: a harmless
picture may come from a hate group, a victim or a child. Origin not found: say so.

## 5. Connected tools

If the user has a social listening, analytics or data connector, prefer it for counts
and name it as the source. Do not ask them to buy one, and do not install or run a
scraper: network terms commonly forbid automated collection. A paid call on their account
needs their agreement first.

YouTube key: the user creates it in Google Cloud and sets `YOUTUBE_API_KEY` in their own
environment. Never ask for it in the chat.
