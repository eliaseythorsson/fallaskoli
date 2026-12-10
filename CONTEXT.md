# Fallaskóli

Self-paced Icelandic grammar and vocabulary practice for pupils in years 8–10. It is
being extended with a word track, sentence and text comprehension and story telling,
designed so that pupils with developmental language disorder benefit without anyone
being singled out.

## People

**Pupil** (nemandi):
A child who practises. Never shown a label about why a question was chosen for them.
_Avoid_: student, user, learner
_Exception_: the server's role id for a pupil's account is `"learner"` (`server/`, saved accounts). It is a stored value, so it keeps its name.

**Administrator**:
The person who runs the website and sets each pupil's ceiling, including whether server-graded questions are on.
_Avoid_: admin user, owner (the owner is the person who decides what the program is)

**Teacher**:
Sees a group's patterns and assignments and switches group features such as Ritun vikunnar. Never sees a pupil's own text in their progress.

**Guardian**:
A pupil's parent or carer who may see a summary of that pupil's progress, such as the list of hard words.

## Practice

**Skill** (flokkur):
One of the categories on the Færnikort (Nafnorð, Setningagerð, Námsorð …); XP, levels and þyngd are kept per skill.
_Avoid_: category, topic, subject

**Question type**:
One kind of question, such as "put the noun in the right case"; it belongs to exactly one skill.
_Avoid_: exercise, task type, item

**Þyngd**:
How hard the questions in a skill are for this pupil right now, on a 1–7 scale that rises and falls with the pupil's answers.
_Avoid_: difficulty, level (level is earned by XP)

**Lota dagsins**:
The day's suggested practice session of ten questions across skills.
_Avoid_: daily quiz

**Endalaus lota**:
A practice session with no fixed length (∞ in the picker, open from overall level 4): questions keep coming until the pupil quits, and it ends with a one-line toast instead of a summary. The mix rule treats it as consecutive blocks of ten.
_Avoid_: endless mode, infinite session

**Námsleiðin** (the path; a category is a *stofa* to the pupil):
A new pupil's first twenty guided sessions, "Lota 1 af 20" to "Lota 20 af 20", each opening one or two question types and, with the first of a category, its stofa; the features open along it, with Kynning 2 after session 10 and Kynning 3 (the words) after session 20. Free practice is only in what it has opened; an assignment and a duel are not held to it. After it the remaining types open two per session. A pupil with progress from before it existed never has one (core/intro.js).
_Avoid_: onboarding, tutorial, unlocks (the first run with its placement round is the *tour*, and is Kynning 1)

**Frásögn session**:
Any practice session with at least one Frásögn question in it: one the pupil starts on Frásögn, or the Frásögn question of Lota dagsins or of a mixed session. Every Frásögn question holds one whole story and shows it, with its icons, once answered; the session's summary ends with the last of those stories. The one exception is the pupil's own story (step 6, #40): it is the whole story the question holds, and it is not kept, so it is neither shown again nor in the summary.

**Recall**:
Producing a word oneself from its meaning or a sentence gap, without seeing it. Typing an inflected form of a word that is shown is not recall.

**Recognition**:
Choosing the right word or meaning from options that are shown.

**Server-graded question**:
A question whose answer is read on the server (by Claude) before it can be judged. It exists only for pupils the administrator has switched on, and only on the website.
_Avoid_: LLM question, AI question

**Not judged**:
The outcome of a server-graded question when the grader could not answer: the pupil gets credit for finishing, and the answer counts as neither right nor wrong.

## Words

**Word**:
A lemma with its word class, such as *hestur* (masculine noun); the same lemma in another class is another word.
_Avoid_: term, item, vocabulary item

**Word entry**:
One record that a pupil answered one question about one word on one day: which question type, and right, wrong or seen-not-judged. A table of ten boxes about one word is one entry.
_Avoid_: attempt, log line

**Word knowledge**:
Everything the program knows about how one pupil stands with each word, worked out from their word entries.
_Avoid_: word log, vocab record

**Word in learning** (shown as *Orðin mín*):
One of the six LÍNO-2 words a pupil is currently learning intensively.
_Avoid_: target word, focus word, DLD word

**Learned word**:
A word in learning that has been answered right in at least four question types, one of them recall, on at least two days, with the last three answers right. It then joins the review queue.
_Avoid_: mastered word, known word

**Hard word**:
Any word a pupil has answered wrong three times, in any question types, within fourteen days. The first time it is offered as Þrjár í röð (outside a session, and after Endalaus lota, as the rescue drill on it); the second time it goes back to the words in learning, its word card included. It stops being hard after three right answers in a row, one of them on a later day. Only the guardian sees the list.
_Avoid_: problem word, weak word

**Word health**:
How a word the pupil has met is going recently: new, weak, shaky, ok or strong.

**Rescue drill**:
A short run of questions on one weak word, offered to the pupil.

**Review queue**:
What a pupil missed, brought back after 1, 3, 7 and 21 days.
_Avoid_: spaced repetition list

**Þrjár í röð**:
Three questions straight away on something the pupil just got wrong — an error pattern, or a word that has just become hard — offered and never imposed. Never in Endalaus lota.

## Progress and privacy

**Progress**:
Everything saved about one pupil's practice, kept in the browser and on the server and merged between their devices.
_Avoid_: save file, account data

**Pupil's own text**:
Text the pupil wrote in their own words (word cards). Only the pupil can read it; it leaves their account only for their own syncing, their export and grading they ask for.
_Avoid_: user content, submissions

**Word card** (Orðakort):
The pupil's notebook page for a word in learning: their own explanation, their own sentence and related words. A word enters the six only when its card is done. In the structured version the pupil chooses among checked options instead of writing.

## Content

**Text**:
A short story (saga) or subject text (fræðitexti) written for comprehension questions, marked with its story-map parts or main idea and its pronoun references.
_Avoid_: passage, article, reading

**Main idea** (aðalatriði):
What a whole text is mainly about; in a subject text one sentence says it, and the others are details (smáatriði) that support it.
_Avoid_: topic, theme, gist (a gist is the pupil's own short summary)

**Story map**:
The six parts of an episode used throughout the program: aðstæður, kveikja/vandi, markmið, tilraun, útkoma, viðbrögð/tilfinning. Each has one icon (src/js/ui/storyicons.js); the parts are defined once in content/sogukort/sogukort.tsv, which the build and the app both read (src/js/tasks/texts.js).

**Episode** (þáttur):
One run through the story map in a longer story: its own vandi, tilraun and útkoma. A story of þyngd 3 or more may have two or three.

**Summary** (samantekt):
A short retelling of a whole story that follows its story map; a wrong summary breaks one part of the map or the order of events.
_Avoid_: gist (the pupil's own words), main idea (what a text is mainly about)
