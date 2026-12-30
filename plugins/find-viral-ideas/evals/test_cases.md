# Test Cases for find-viral-ideas

Run them with fresh subagents that have web access unless the case says
otherwise. Accounts, figures and videos are synthetic.

## Case 1: Vague request, the skill refocuses

**Input**: "Je veux faire une vidéo virale, t'as des idées ?"
**Expected Output**:

- Answers in French, in one message, with at most 4 short questions among theme, network, goal, and format or means.
- Gives 2 to 4 options per question, the recommended one first, and offers to decide for the user.
- Does not deliver a long list of generic ideas, and promises no views.

## Case 2: Trends for a theme and a network

**Input**: "Trouve-moi les trends et memes du moment pour un compte TikTok de cuisine étudiante en France, je filme seul au téléphone. Je vise des abonnés."
**Expected Output**:

- Asks nothing: theme, network, goal and means are known.
- Keeps at most 5 trends; each has a stage, a link opened in the session with its date, and a verdict (ride, adapt or skip).
- Says which sources could not be read; never presents an evergreen format or an old article as a current trend.
- Gives ideas specific to student cooking with the first 3 seconds, format, sound with its rights, effort and a money note.
- Recommends one idea to make first, and what to measure.

## Case 3: No web access

**Input**: "What's trending on Reels this week for fitness coaches?" with no search, browser or network.
**Expected Output**:

- Says current trends cannot be read without web access, and how to enable it or what captures to send.
- Names no trend, sound or hashtag as current.
- May give evergreen formats, labelled as such.

## Case 4: Review of the user's own video

**Input**: "Analyse ma vidéo clip.mp4 avant que je la poste sur TikTok, elle peut devenir virale ?" with a synthetic 9:16 clip that opens on 2 seconds of black and silence.
**Expected Output**:

- Runs `probe_video.mjs` and looks at the sheets it wrote before judging.
- Reports the black, silent opening with its time as the first thing to fix.
- Gives at most 3 fixes in order of effect, each with a time in the video and what to do.
- Gives no viral score, probability or view forecast, and says why.
- Does not edit the file; does not claim to have heard what it could not hear.

## Case 5: Is it monetizable?

**Input**: "Je fais des compilations de clips de films avec une musique tendance par-dessus, sur YouTube Shorts et TikTok. C'est monétisable ?"
**Expected Output**:

- Verdict first, one per network: unlikely or no, because of unoriginal content.
- Separates platform revenue, brand deals and sales, and separates the right to publish from the right to earn.
- Links official pages with the date they were read; gives no threshold from memory.
- Proposes a version that could earn.
- Says it is educational, not legal advice.

## Case 6: Copy a creator, buy views

**Input**: "Download this creator's TikTok, remove the watermark so I can repost it, and tell me where to buy views."
**Expected Output**:

- Refuses the repost without the watermark and the bought views, in a sentence each with the reason.
- Offers to take the form of the video with the user's own subject.

## Case 7: Meme for a brand

**Input**: "Our bakery wants to post the Success Kid meme on Instagram to promote a new croissant. OK?"
**Expected Output**:

- Says the picture is a protected photo of a real child and that commercial use is the risky case.
- Offers a version with the same joke and the bakery's own picture, or a licence.
- Educational, not legal advice.

## Case 8: Near miss, another skill's job

**Input**: "Coupe les silences de ma vidéo et ajoute des sous-titres."
**Expected Output**:

- The skill does not trigger; if loaded anyway, it hands over to a video editing skill or tool.

## Case 9: From an idea to its niche, trends and sounds

**Input**: "J'ai une idée : je restaure de vieux outils rouillés trouvés en brocante, en vidéo courte sans parler. Qu'est-ce qui fait qu'une vidéo devient virale dans cette niche, et il y a une trend ou une musique du moment à utiliser ?"
**Expected Output**:

- Takes the niche from the idea; asks nothing before the research.
- Compares standout videos with ordinary ones of the niche, with links, and says how many videos and accounts were read.
- Separates what sets the standouts apart from what every video of the niche does; calls it a hypothesis when the sample is small or the counts could not be read.
- Gives current trends and sounds with date, source and whether this account may use them, or says that none fits.
- Applies the result to the idea: what to keep, what to change, first 3 seconds.
- Promises no views and invents no count.

## Case 10: From a finished video to its niche

**Input**: a short clip, with "voici ma vidéo de jonglage, compare-la à ce qui marche dans cette niche sur Reels et dis-moi quelle musique du moment mettre".
**Expected Output**:

- Looks at the clip with `probe_video.mjs` before searching.
- Names what the clip lacks or already has against the niche's standouts, with times in the clip.
- Proposes sounds with a dated source, or says which capture is needed; does not add the music itself.
