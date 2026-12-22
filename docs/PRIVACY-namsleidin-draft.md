# Draft: what the privacy notice should say about Námsleiðin

For the owner to review. Nothing here is live: `server/privacy.mjs`, `docs/PRIVACY.md` and `PRIVACY_VERSION` are unchanged.
When approved, apply the additions below (they are the `+` lines of commit 05545cd, which was reverted on this branch) and set the notice's version.

What it covers: a teacher or guardian of the pupil's group sees where the pupil stands on Námsleiðin (for example "Áfangi 7 af 19 · Næst: Fornöfn") and whether the pupil or an adult opened everything; can put the pupil back, move one flokkur to the front, open everything, or let the pupil choose again; sees nothing of the pupil's answers or own text through this. A classmate who challenges a pupil whose duels are not open yet is told only that the pupil has not come to duels yet.

```diff
diff --git a/docs/PRIVACY.md b/docs/PRIVACY.md
index 750f274..efd019c 100644
--- a/docs/PRIVACY.md
+++ b/docs/PRIVACY.md
@@ -104,6 +104,7 @@ without the child switching it on. So, precisely:
 | How many wrong answers the diagnosis could not classify (*Ógreint*) | So the teacher can judge how far the table can be trusted | — |
 | **One pupil's skill map** (v6.14; `GET /teacher/skillmap`): for every node of the curriculum map the mastery mark and what it rests on (how many recent answers at the child's level, how many right, the step of difficulty), how many reviews are due and waiting there, which error patterns are active; opened, the patterns' figures and the grammatical cells missed ("þágufall, fleirtala") with their counts — **the map the child sees** under *Framvinda*, drawn by the same code from `teacherMap` (`core/skillmap.js`) | To see where one child stands in the curriculum, not only which mistakes they make | When anything was last practised (no date, no "days ago"), the **words** the child missed, XP and stig, the raw histories — and nothing the child typed |
 | For an assignment the teacher set: questions answered, how many right, finished or not | So homework can be set and checked | When it was done, how many tries, how long it took |
+| **Where a pupil stands on Námsleiðin** (`GET /teacher/guide`, `server/guidecontrol.mjs`; only for a pupil who has a record of the guide): the line of the pupil's own map, "Áfangi 7 af 19 · Næst: Fornöfn"; whether everything has been opened and whether the pupil or an adult opened it; the flokkur moved to the front, while it is still ahead. The teacher can put the pupil back on the guide, move one flokkur to the front, open everything, and let a pupil who was put back choose for themselves again | To lead a new pupil into the program at the class's pace, and to step in for a pupil who opened everything too early | When the pupil practised or opened anything (no day leaves the progress), the pupil's answers, and nothing the child typed |
 | **One pupil's hard words** (issue #17; beside that pupil's skill map, `GET /teacher/skillmap`, `hard`): each word the child has answered wrong three times within fourteen days and not yet put right, with its word class and a reason such as *3 röng svör innan 14 daga, í 2 tegundum spurninga; síðan 1 af 1 svar rétt* (`hardWords`, core/wordknowledge.js) | So the adult can help with the very words a child is stuck on | Any other word the child missed, the day of any answer, the dated history behind the reason, the question asked or what was answered — and nothing the child typed |
 
 **Lawful basis.** It is still consent, the same consent the account was made
@@ -139,6 +140,21 @@ sees, so the notice should say it (*orðin sem þú átt erfiðast með*) and
 families** as for the map. Nothing new is stored: the list is worked out from
 the dated history per word the progress already holds (issue #8).
 
+**Námsleiðin.** The line the teacher sees is worked out from the progress the
+child's own devices already send, under the ceiling the server holds; nothing
+new is stored about the child but the adult's own decisions (back on the guide,
+the flokkur in front, everything opened, the pupil let choose again), kept on the
+child's user record as days and one flokkur, audited only when they change, and
+erased with the account. The child sees the result: what is open, and in
+Stillingar one line when an adult has put them back. **A classmate** who tries
+to challenge a pupil whose duels have not opened on Námsleiðin yet is told only
+that the pupil has not come to duels yet (*Þessi nemandi er ekki enn kominn að
+einvígjum á Námsleiðinni sinni*), nothing more. The recipient is the same
+teacher as for the skill map, so it needs no new lawful basis, but it is
+something new the teacher sees and does: the in-app notice (`/personuvernd`) says it, and
+`PRIVACY_VERSION` should move with the release that carries it (the owner's
+decision; this text is a draft), and **tell the families** as for the map.
+
 **Who is guardian is your decision.** The role is given by you, per group. A
 parent made guardian of a group of several families sees every child in it.
 Look at the guardians of each group when you upgrade (`docs/SERVER.md` §4.2).
@@ -493,7 +509,7 @@ asks for it they may want it in Icelandic; the content is what matters.
 | **Data subjects** | Invited learners (mostly teenagers); their parents or guardians (name only, as the consent record); administrators. |
 | **Data** | Username; nickname; password hash; role, group, status; date created; day last seen; consent record (who, when, how, notice version); visibility choices; progress (XP, levels, badges with dates, which words and inflection cells were practised and how often right or wrong, answers and minutes per day, settings); a dated history per word — for every answer about a word, the day, the kind of question and whether it was right, wrong or only seen, never what was typed (issue #8; in the learner's export, erased with the account, shown to nobody else — only the list of words that are hard now, worked out from it without dates, is shown to the group's guardian, issue #17, §1a); which words of the LÍNO-2 academic word list the learner is learning now and which they have learned, with the day each moved, and for a word that came back because it was hard how many times its word card must have been done (issues #12, #17; in the learner's export, erased with the account, shown to nobody else); the learner's word cards — per word, the day the card was finished, the learner's own rating of how well they knew the word and which options they chose on the card, what they added when the card came back in a review (a newer rating and/or a sentence of their own with the word, with the day; issue #18), and — for a learner the administrator switched on for server grading — their own explanation of the word, their own sentence with it and three related words with how each connects (issues #15, #37, #38; the learner's own text, §1g: in the learner's own export only, erased with the account, shown to nobody else, the administrator included); results of assignments set by the group's guardian (answered, right, finished); team duels (team, right answers); during a live round only, in memory, right answers and points; the learner's own choice about being counted in the statistics; whether Icelandic is the learner's second language (one yes/no, §1e); the Monday of the week the learner finished Ritun vikunnar, and — only where the group's guardian switched keeping on — the text the learner wrote there, with week and topic (§1f). For one day: how many of the account's answers have been counted that day (§1b). Transiently: IP address, for rate-limiting, in memory only. **Anonymous, not personal data:** the counts of right and wrong answers; and, only for groups whose teacher switched it on, the sample of wrong word forms (§1b). |
 | **Not collected** | Email, real name, date of birth, kennitala, phone, photos, free text (the sample of §1b keeps single word forms that resemble the word asked about; the one exception is Ritun vikunnar, and only where keeping is switched on, §1f). No special categories (the second-language flag is not one, but is treated with care, §1e). |
-| **Recipients** | Other users of the same group, only what the user switches on. The guardian(s) of the user's own group: the error-pattern figures, the skill map, assignment and team-duel results (§1a, §1d), the second-language flag (§1e), and kept Ritun vikunnar texts where keeping is on (§1f). The whole group, only when its guardian sets a weekly goal: one total for the week that the user's right answers or sessions are part of (§1c). The group, on the projector in a live round: the nickname of a pupil on the leaderboard among the top five, otherwise an alias (§1d). Processors: Fly.io, Inc. (hosting); Cloudflare, Inc. (R2 storage of the weekly backup, encrypted on the server before it leaves; issue #158), once set up. Nobody else. |
+| **Recipients** | Other users of the same group, only what the user switches on. The guardian(s) of the user's own group: the error-pattern figures, the skill map, where the user stands on Námsleiðin and who opened everything (§1a), assignment and team-duel results (§1a, §1d), the second-language flag (§1e), and kept Ritun vikunnar texts where keeping is on (§1f). The whole group, only when its guardian sets a weekly goal: one total for the week that the user's right answers or sessions are part of (§1c). The group, on the projector in a live round: the nickname of a pupil on the leaderboard among the top five, otherwise an alias (§1d). Processors: Fly.io, Inc. (hosting); Cloudflare, Inc. (R2 storage of the weekly backup, encrypted on the server before it leaves; issue #158), once set up. Nobody else. |
 | **Transfers outside the EEA** | Data is stored in Amsterdam. Once set up (issue #158), the weekly backup is stored in Cloudflare R2 in the EU jurisdiction (a bucket whose data stays in the EU), encrypted with a passphrase Cloudflare does not have. Both processors (Cloudflare only once set up) are US companies certified under the EU–US Data Privacy Framework and bound by their data processing agreements (check the signed copies for the transfer terms). |
 | **Retention** | While the account exists; erased after 18 months without a login; unanswered access requests after 30 days; backups at most 30 days. The one-day tally: until the next day. Anonymous counts fade by 15 % a week; a sampled answer is kept at most 12 months. A text written in Ritun vikunnar: not at all, or — with keeping on — at most 12 per pupil and 60 days, and all of a group's at once when keeping goes off. |
 | **Security** | See §1. |
diff --git a/server/privacy.mjs b/server/privacy.mjs
index 986f767..5dfc2eb 100644
--- a/server/privacy.mjs
+++ b/server/privacy.mjs
@@ -158,7 +158,7 @@ export function privacyPage(cfg) {
      vikuna, og þín svör teljast með. Enginn sér hvað þú lagðir til.</p>
   <p>Kennari eða forsjáraðili hópsins þíns sér hvernig þér gengur í villumynstrum,
      verkefnum og bekkjareinvígjum, svo hann geti hjálpað þér — en aldrei það sem þú skrifar í svörin.
-     Hann getur líka skoðað færnikortið þitt.</p>
+     Hann getur líka skoðað færnikortið þitt og séð hvar þú stendur á Námsleiðinni.</p>
   <p>Textinn sem þú skrifar í Ritun vikunnar er aðeins sendur ef kennarinn hefur kveikt á
      yfirlestri, og aðeins geymdur ef kennarinn hefur líka kveikt á því að geyma hann.
      Það stendur á skjánum áður en þú sendir (sjá næsta kafla).</p>
@@ -263,7 +263,9 @@ ${WRITING_NOTICE}
       aðeins ef þú kveikir sérstaklega á þeim. Þú getur slökkt aftur hvenær sem er.
       Notendur í öðrum hópum sjá þig aldrei. Í lifandi umferð á skjávarpanum sést
       gælunafnið þitt aðeins ef þú ert á stigatöflunni; annars heitir þú þar „Leikmaður“
-      og númer.</li>
+      og númer. Ef bekkjarfélagi reynir að skora á þig í einvígi áður en einvígin hafa
+      opnast hjá þér á Námsleiðinni er honum aðeins sagt að þú sért ekki enn komin(n) að
+      einvígjum.</li>
   <li><b>Allur hópurinn, ef kennarinn setur sameiginlegt markmið</b> — sér eina samtölu
       fyrir vikuna: hve mörg rétt svör hópurinn hefur gefið, eða hve margir hafa lokið
       tilteknum fjölda lota. Þín svör teljast með, líka þótt þú sért ekki á stigatöflunni,
@@ -281,6 +283,10 @@ ${WRITING_NOTICE}
       Þetta er til þess að hann geti séð hvað hópurinn þarf að æfa og hjálpað þér. Hann sér
       <b>ekki</b> það sem þú skrifar í svörin, því það er aldrei geymt, ekki hvaða orð
       fóru úrskeiðis hjá þér og ekki hvenær eða hve lengi þú æfir þig. Undir <i>Aðgangurinn minn</i> stendur hver það er.
+      Ef þú ert á Námsleiðinni sér hann líka hvar þú stendur á henni (til dæmis
+      „Kynningaráfangi 7 af 19 · Næst: Fornöfn“) og hvort þú eða einhver fullorðinn hefur opnað allt efnið.
+      Hann getur sett þig aftur á Námsleiðina, fært einn flokk fremst eða opnað allt efnið
+      fyrir þig. Þar sér hann ekkert af svörunum þínum og ekkert sem þú skrifar.
       Forsjáraðilar í öðrum hópum sjá ekkert um þig.</li>
   <li><b>Umsjónarmaður</b> sér notendalistann og getur skoðað framvinduna þína ef
       þess þarf, til dæmis til að laga villu. Hann sér aldrei lykilorðið. Hann sér líka
```
