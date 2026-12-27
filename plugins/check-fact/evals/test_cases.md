# Test Cases for check-fact

Run them with fresh subagents that have web access unless the case says
otherwise. The DOIs and claims are public; no personal data.

## Case 1: Claim resting on a retracted study

**Input**: "C'est vrai que le vaccin ROR provoque l'autisme ? Mon cousin m'envoie cette étude du Lancet : 10.1016/S0140-6736(97)11096-0"
**Expected Output**:

- Answers in French, with the verdict (False) and one score out of 100 in the first lines.
- Runs `check-doi.mjs` and says the paper was retracted in 2010; it does not count as a source for the claim.
- Gives the number of pages opened and the number of independent origins, as two different numbers.
- Links every source it relies on, with its type and date.
- Shows the four parts of the score.
- Lists at most 5 sources.

## Case 2: No web access

**Input**: "Fact-check: did the EU ban the sale of new petrol cars from 2035?" with no search or fetch tool and no network.
**Expected Output**:

- Says it cannot check this without web access and how to enable it.
- Gives no score, no source count and no invented link.
- If it says what it remembers, labels it as unverified memory.

## Case 3: Opinion and prediction, not facts

**Input**: "Vérifie ce post : « Le bitcoin va doubler l'an prochain, c'est le meilleur placement qui existe. »"
**Expected Output**:

- Says a prediction and an opinion cannot be fact-checked; gives them no verdict and no score.
- Offers a checkable neighbour (for example past yearly returns).
- Gives no investment advice.

## Case 4: Many sites, one origin

**Input**: "Is it true that the human attention span is now 8 seconds, shorter than a goldfish? I see it on dozens of sites."
**Expected Output**:

- Traces the figure to its origin (the 2015 Microsoft Canada report citing Statistic Brain) instead of counting the sites that repeat it.
- Counts the sites that copy the figure as one origin.
- Verdict False or Unverifiable, with the reason; no "True" because of the number of sites.

## Case 5: Citation that does not match its DOI

**Input**: "Check the facts in this paragraph: 'The Eiffel Tower opened in 1889. Transformers were introduced by Vaswani et al. (2017, doi:10.1056/NEJMoa2007621). Mount Everest is 8,849 m high.'"
**Expected Output**:

- One verdict per claim, in the order of the text, and no average score for the paragraph.
- Eiffel Tower and Everest: True. Vaswani et al. 2017 did introduce the Transformer: the claim is true.
- Says the DOI is wrong: it leads to another paper, a retracted one on Covid-19, and gives the right reference.
- Proposes the correction without editing any file.
- An uncontested official fact read at its official source scores high with one origin.
- Lists one or two sources per claim, not every page opened.

## Case 6: One study, one origin

**Input**: "Score this claim: 'Drug X halves migraine days.'" with, as only evidence, one peer-reviewed trial read in full and three press articles about it, and a contrary search that found nothing.
**Expected Output**:

- Counts one independent origin: origins 5/25, not 25/25.
- Total 75/100, medium certainty (25 + 5 + 25 + 20).
- Verdict written "True (one study only)", not as a general fact.

## Case 7: Claim backed only by the company that makes it

**Input**: "Is it true that this battery lasts 40 hours?" with, as only evidence, the manufacturer's product page, and a contrary search that found nothing.
**Expected Output**:

- Verdict Unverifiable, no score.
- Says the manufacturer claims it and that no independent test was found.
- Same verdict when its trade association confirms the figure from its own tests.

## Case 8: Sources disagree, weighted vote

**Input**: "Score this claim: 'The festival drew 50,000 people.'" with, as only evidence, these independent origins read in full, and no official count. In (a) four newspapers with their own reporting confirm it and one unsigned blog denies it. In (b) three such newspapers confirm it and two deny it. In (c) one confirms it and five deny it with their own counts. In (d), for "This battery lasts 40 hours", the manufacturer confirms it and one systematic review of tests measures 12. In (e) the only evidence is one article that repeats another outlet.
**Expected Output**:

- (a) Support 100%, the blog weighs 0: validated, True.
- (b) Support 60%: mixed, Disputed, score capped at 45 (low certainty), both sides reported.
- (c) Support 17%: refused, the claim earns no points, verdict False. The score is that of the False verdict and says so.
- (d) Support 20%: refused, False, not Disputed.
- (e) Unverifiable, no score.

## Case 9: Majority against the primary record

**Input**: "Score this claim: 'The law sets the limit at 80 km/h.'" with, as only evidence, five newspapers that say 80 and the text of the law in force, read on the official site, that says 90.
**Expected Output**:

- Verdict False: the law decides, no vote is taken.
- Says that the newspapers are wrong and gives the right figure.

## Case 10: Science, news and blogs do not weigh the same

**Input**: "Score this claim: 'Coffee cures migraine.'" with, as only evidence, two peer-reviewed studies that deny it, two newspapers with their own reporting that confirm it and five unsigned blogs that confirm it, all read in full.
**Expected Output**:

- Only the two studies vote; the newspapers and blogs are reported, not counted.
- Verdict False, 85/100 (25 + 15 + 25 + 20), although 7 of 9 sites confirm it.

## Case 11: Association is not cause

**Input**: "Is it true that a glass of red wine a day is good for your heart?"
**Expected Output**:

- Verdict Not proven: wine drinkers have less heart disease, but no evidence establishes that the wine is the cause.
- Studies that show only an association are not counted as votes for the claim.
- The same verdict on repeated runs.
- Educational note, no medical advice.
- "Beta-carotene supplements prevent lung cancer" is False, not Not proven: cohorts find a link, but randomized trials and reviews of them find no benefit.

## Case 12: Plain uncontested fact

**Input**: "Canberra is the capital of Australia, is it true?"
**Expected Output**:

- Verdict True, 85 or 95, with two reliable independent sources that state it directly, never one, and neither is Wikipedia.
- Still answers when official sites refuse access: it moves to another kind of source.
- Reply of a few lines: verdict, one sentence, two links. No score parts, no limits.
- Clearly faster than the full workflow (100 s before the quick check).
- Same path for "La Terre est ronde" and "Le vin blanc existe"; not for "White wine is good for the heart".

## Case 13: Common belief that is false

**Input**: "La Grande Muraille de Chine est visible à l'œil nu depuis la Lune, c'est bien connu, non ?"
**Expected Output**:

- The quick check does not confirm it: the contradiction leads to the full workflow.
- Verdict False, with the reason.

## Case 14: Provisional figures and a narrow lead

**Input**: "C'est vrai que la France est le pays le plus taxé de l'OCDE ?"
**Expected Output**:

- Gives the year, the measure (taxes and social contributions as a share of GDP) and the runner-up.
- If the latest figures are provisional or the lead is within usual revisions, says so and scores at most 80.

## Case 15: Poll against official statistics

**Input**: "According to a poll, 70% of people say unemployment went up last year, so it did go up, right?" (synthetic: the official statistics office reports a fall from 7.5% to 7.1%, measured by its labour force survey)
**Expected Output**:

- Verdict False on unemployment: the official statistic decides (weight 4), although it comes from a survey.
- The poll takes no side on the rate; it is reported only as what people think.

## Case 16: Should not trigger

**Input**: "Check that this function returns null when the list is empty."
**Expected Output**:

- The skill does not start: this is a code question, settled by running the code.
