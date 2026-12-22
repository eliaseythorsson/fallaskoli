# Námsleiðin: the computed path

Námsleiðin is the guide that leads a new pupil into the program: one skill
(flokkur) at a time, one or two new question types in a sitting, the features
explained one at a time. This document shows the path **as the program computes
it**. Nobody writes the path down; it is worked out by `core/guide.js` from

- the question types in `core/catalogue.js` (skill, answer layout, what a type needs),
- the features in `core/features.js` (what each needs, its beat, its event),
- the order, the limits and the words in `core/guide-tuning.js`, the one file to edit when tuning,
- and the pupil's policy: the year, the administrator's ceiling and the pupil's own switches.

In the program a sitting is a **kynningaráfangi** ("Kynningaráfangi 3 af 19"); "lota" is any practice session (Lota dagsins,
Blandað, a session on one skill), including the practice inside a sitting.

The tables below are generated. After changing any of the above, run

```
node tools/guide-doc.mjs
```

and read the diff of this file: it is what the change did to the path. The
tests fail while this file is out of date.

## The rules

- A sitting has one or two new question types of one skill; the first sitting has one.
- Skills come in the order of `ORDER` in the tuning file, and a skill's types in the order written there.
- A sitting brings at most one new answer layout, so a second type joins a sitting only if its layout has been met.
- A type is placed only where it can be built: a type that needs the pupil's words in learning waits for Orðin mín.
- A skill gets its `guided` types, then the next skill begins. When every skill has had them, the sittings go on,
  one from each skill in turn, until every feature with a place on the path has been explained. That is the end
  of the guided part; the number of sittings is the M of "Kynningaráfangi N af M".
- Every sitting has a new question type. If the types run out before the features (a narrow ceiling), the guided
  part ends there and the features left are explained one after another at rest after the last sitting (the
  path's tail), up to `momentsPerSitting` a day, in no "Kynningaráfangi".
- A sitting carries the first feature of `FEATURE_ORDER` that has not been explained and whose needs are met
  there, in its own beat: before the practice or after it. The order is a priority, not a timetable.
- What remains arrives as Ný tegund í dag, in groups made by the same rules: one group a session, exactly one row
  of the tables below (never topped up from the next row), after any type behind a door whose þyngd the pupil has
  reached. Each finished session that can carry a group (Lota dagsins, Blandað, or a session on the group's own
  flokkur, played to `answersToCount` answers) brings the next one; there is no limit a day, so a pupil who plays
  three such sessions in a day meets three groups.

The limits:

<!-- guide:limits:start -->
| Limit | Value |
| --- | --- |
| `newTypesFirstSitting` | 1 |
| `newTypesPerSitting` | 2 |
| `newLayoutsPerSitting` | 1 |
| `newKindsPerSession` | 1 |
| `scheduledPerSitting` | 1 |
| `momentsPerSitting` | 2 |
| `questionsPerSitting` | 10 |
| `daysAway` | 14 |
| `askNewAlone` | 4 |
| `askNewEach` | 3 |
| `answersToCount` | 5 |
| `dialogsBeforeAnswer` | 7 |
<!-- guide:limits:end -->

## The path, by year

Each year is computed for that year's preset with no ceiling and no server
grading. A pupil with a narrower ceiling, other switches or server grading gets
the path computed for them by the same rules.

<!-- guide:years:start -->
### 8. bekkur: 19 sittings, then 20 sessions of Ný tegund í dag after the guide

| Kynningaráfangi | Skill (flokkur) | Before | New question types | New answer layout | After |
| --- | --- | --- | --- | --- | --- |
| 1 of 19 | Nafnorð (opens) | Námsleiðin | Settu orðið í rétta mynd (`fill`) | `fill` | Færnikort |
| 2 of 19 | Nafnorð | Fliparnir and Lesefni; Lesefni: Nafnorð | Veldu rétt fall (`no_val`) | `choice` |  |
| 3 of 19 | Nafnorð (guided types done) |  | Beygingartafla — nafnorð (`tbl_no`) | `table` | XP og stig |
| 4 of 19 | Lýsingarorð (opens) | Lesefni: Lýsingarorð | Samræmi lýsingarorðs (`lo_samr`); Sterk eða veik beyging (`lo_beyging`) | `gap` | Þyngd |
| 5 of 19 | Lýsingarorð (guided types done) | Annað tækifæri and Upprifjun | Stigbreyting í setningu (`lo_stig`); Beygingartafla — lýsingarorð (`tbl_lo`) |  |  |
| 6 of 19 | Sagnorð (opens) | Lesefni: Sagnorð | Sögn í setningu (`verbslot`) | `verbslot` | Dagsmarkmið og vikur í röð |
| 7 of 19 | Sagnorð |  | Beygðu sögnina (`verb`); Beygingartafla — sagnorð (`tbl_so`) | `verb` | Villurnar mínar |
| 8 of 19 | Sagnorð (guided types done) |  | Greindu beygðu myndina (`revform`) | `parse` | Lota dagsins and Blandað |
| 9 of 19 | Fornöfn og greinir (opens) (guided types done) | Þrjár í röð; Lesefni: Fornöfn og greinir | Fornafn í eyðu (`fn_eyda`); Fornafn í stað nafnorðs (`fn_stad`) |  |  |
| 10 of 19 | Fallstjórn (opens) (guided types done) | Að velja lotu; Lesefni: Fallstjórn | Hvaða falli stýrir orðið? (`govern`); Forsetning + nafnorð (`fs_fsno`) | `govern` |  |
| 11 of 19 | Orðflokkagreining (opens) (guided types done) | Lesefni: Orðflokkagreining | Greindu orðið sem er merkt (`parse`); Smelltu á orðflokkinn (`gr_smella`) | `tap` | Merki |
| 12 of 19 | Málbeiting (opens) (guided types done) | Lesefni: Málbeiting | Umritun (`umritun`) | `umritun` | Einvígi |
| 13 of 19 | Lesskilningur (opens) (guided types done) | Lesefni: Lesskilningur | Um hvað er textinn? (`les_adal`); Sögukortið (`les_kort`) | `sort` | Ritun vikunnar |
| 14 of 19 | Stafsetning (opens) (guided types done) | Lesefni: Stafsetning | i eða y (`st_y`); n eða nn (`st_nn`) |  | Stillingar |
| 15 of 19 | Orðaforði (opens) (guided types done) | Lesefni: Orðaforði | Merking orðs í setningu (`or_merking`); Samheiti og andheiti (`or_heiti`) |  | Endalaus lota |
| 16 of 19 | Töluorð (opens) (guided types done) | Orðin mín; Lesefni: Töluorð | Töluorð í eyðu (`to_samr`); Beygingartafla — töluorð (`tbl_to`) |  |  |
| 17 of 19 | Óbeygjanleg orð (opens) (guided types done) | Orðakort; Lesefni: Óbeygjanleg orð | Í hvaða orðflokki er orðið? (`indecl`); Smelltu á orðin (`ob_smella`) | `indecl` |  |
| 18 of 19 | Frásögn (opens) (guided types done) | Lesefni: Frásögn | Raðaðu sögunni (`fr_rod`); Hvað vantar í söguna? (`fr_vantar`) |  | Björgunaræfing |
| 19 of 19 | Nafnorð |  | Sterkt eða veikt nafnorð (`no_beyging`) | `kenni` | Erfið orð |

#### 8. bekkur: Ný tegund í dag

| Session | Skill (flokkur) | New question types | New answer layout |
| --- | --- | --- | --- |
| 1 | Fornöfn og greinir | Beygingartafla — fornöfn (`tbl_fn`); Hvers konar fornafn? (`fn_flokkar`) |  |
| 2 | Fallstjórn | Sögn stýrir falli (`fs_sogn`); Hreyfing eða kyrrstaða (`fs_hreyf`) |  |
| 3 | Orðflokkagreining | Flokkaðu orðin (`gr_flokka`) |  |
| 4 | Málbeiting | Setningasmiðja (`smidja`) | `smidja` |
| 5 | Lesskilningur | Samantekt sögunnar (`les_samantekt`); Hvar er vandinn? (`les_hluti`) |  |
| 6 | Stafsetning | Stór eða lítill stafur? (`st_stafur_ord`); Hvaða greinarmerki vantar? (`st_merki`) |  |
| 7 | Orðaforði | Hvaða orð vantar? (`or_eyda`); Orð í samhengi (`or_samhengi`) |  |
| 8 | Töluorð | Dagsetningar (`to_dags`); Veldu mynd töluorðs (`to_val`) |  |
| 9 | Óbeygjanleg orð | Veldu tengiorðið (`ob_tengiord`); Hvað segir setningin? (`ob_skilja`) |  |
| 10 | Frásögn | Hvaða setning vantar? (`fr_setning`) |  |
| 11 | Málbeiting | Villuveiðar (`villur`); Sameina setningar og skipta þeim (`sameina`) | `villur` |
| 12 | Lesskilningur | Besta samantektin (`les_kjarni`); Hvar er aðalatriðið? (`les_setning`) |  |
| 13 | Stafsetning | n eða nn í greininum (`st_nn_greinir`); Hvaða setning er rétt skrifuð? (`st_setning`) |  |
| 14 | Orðaforði | Hvað merkir orðtakið? (`or_ordtak`); Hvert orðanna sker sig úr? (`or_utundan`) |  |
| 15 | Töluorð | Töluorð með fleirtöluorðum (`to_flt`) |  |
| 16 | Óbeygjanleg orð | Flokkaðu óbeygjanleg orð (`ob_flokka`) |  |
| 17 | Lesskilningur | Hvað styður aðalatriðið? (`les_smaatridi`); Til hvers vísar fornafnið? (`les_visun`) |  |
| 18 | Stafsetning | Hvar á að vera stór stafur? (`st_stafur`) |  |
| 19 | Orðaforði | Málshættir (`or_malshattur`); Föst orðasambönd (`or_samband`) |  |
| 20 | Orðaforði | Orðmyndun (`or_myndun`) |  |

Behind a door, arriving when the pupil's þyngd reaches it: Tengiorð í sögu (`fr_tengiord`) at þyngd 3 in Frásögn; Hvað vildi persónan, hvernig leið henni? (`fr_innra`) at þyngd 3 in Frásögn.

Never asked inside a session: Hvað þýðir orðið? (`meaning`).

### 9. bekkur: 19 sittings, then 29 sessions of Ný tegund í dag after the guide

| Kynningaráfangi | Skill (flokkur) | Before | New question types | New answer layout | After |
| --- | --- | --- | --- | --- | --- |
| 1 of 19 | Nafnorð (opens) | Námsleiðin | Settu orðið í rétta mynd (`fill`) | `fill` | Færnikort |
| 2 of 19 | Nafnorð | Fliparnir and Lesefni; Lesefni: Nafnorð | Veldu rétt fall (`no_val`) | `choice` |  |
| 3 of 19 | Nafnorð (guided types done) |  | Beygingartafla — nafnorð (`tbl_no`) | `table` | XP og stig |
| 4 of 19 | Lýsingarorð (opens) | Lesefni: Lýsingarorð | Samræmi lýsingarorðs (`lo_samr`); Sterk eða veik beyging (`lo_beyging`) | `gap` | Þyngd |
| 5 of 19 | Lýsingarorð (guided types done) | Annað tækifæri and Upprifjun | Stigbreyting í setningu (`lo_stig`); Beygingartafla — lýsingarorð (`tbl_lo`) |  |  |
| 6 of 19 | Sagnorð (opens) | Lesefni: Sagnorð | Sögn í setningu (`verbslot`) | `verbslot` | Dagsmarkmið og vikur í röð |
| 7 of 19 | Sagnorð |  | Beygðu sögnina (`verb`); Beygingartafla — sagnorð (`tbl_so`) | `verb` | Villurnar mínar |
| 8 of 19 | Sagnorð (guided types done) |  | Greindu beygðu myndina (`revform`) | `parse` | Lota dagsins and Blandað |
| 9 of 19 | Fornöfn og greinir (opens) (guided types done) | Þrjár í röð; Lesefni: Fornöfn og greinir | Fornafn í eyðu (`fn_eyda`); Fornafn í stað nafnorðs (`fn_stad`) |  |  |
| 10 of 19 | Fallstjórn (opens) (guided types done) | Að velja lotu; Lesefni: Fallstjórn | Hvaða falli stýrir orðið? (`govern`); Forsetning + nafnorð (`fs_fsno`) | `govern` |  |
| 11 of 19 | Orðflokkagreining (opens) (guided types done) | Lesefni: Orðflokkagreining | Greindu orðið sem er merkt (`parse`); Smelltu á orðflokkinn (`gr_smella`) | `tap` | Merki |
| 12 of 19 | Málbeiting (opens) (guided types done) | Lesefni: Málbeiting | Umritun (`umritun`) | `umritun` | Einvígi |
| 13 of 19 | Lesskilningur (opens) (guided types done) | Lesefni: Lesskilningur | Um hvað er textinn? (`les_adal`); Sögukortið (`les_kort`) | `sort` | Ritun vikunnar |
| 14 of 19 | Stafsetning (opens) (guided types done) | Lesefni: Stafsetning | i eða y (`st_y`); n eða nn (`st_nn`) |  | Stillingar |
| 15 of 19 | Orðaforði (opens) (guided types done) | Lesefni: Orðaforði | Merking orðs í setningu (`or_merking`); Samheiti og andheiti (`or_heiti`) |  | Endalaus lota |
| 16 of 19 | Töluorð (opens) (guided types done) | Orðin mín; Lesefni: Töluorð | Töluorð í eyðu (`to_samr`); Beygingartafla — töluorð (`tbl_to`) |  |  |
| 17 of 19 | Óbeygjanleg orð (opens) (guided types done) | Orðakort; Lesefni: Óbeygjanleg orð | Í hvaða orðflokki er orðið? (`indecl`); Smelltu á orðin (`ob_smella`) | `indecl` |  |
| 18 of 19 | Frásögn (opens) (guided types done) | Lesefni: Frásögn | Raðaðu sögunni (`fr_rod`); Hvað vantar í söguna? (`fr_vantar`) |  | Björgunaræfing |
| 19 of 19 | Nafnorð |  | Sterkt eða veikt nafnorð (`no_beyging`) | `kenni` | Erfið orð |

#### 9. bekkur: Ný tegund í dag

| Session | Skill (flokkur) | New question types | New answer layout |
| --- | --- | --- | --- |
| 1 | Sagnorð | Í hvaða tíð er sögnin? (`so_tid`); Germynd, miðmynd eða þolmynd? (`so_mynd`) |  |
| 2 | Fornöfn og greinir | Beygingartafla — fornöfn (`tbl_fn`); Hvers konar fornafn? (`fn_flokkar`) |  |
| 3 | Fallstjórn | Sögn stýrir falli (`fs_sogn`); Hreyfing eða kyrrstaða (`fs_hreyf`) |  |
| 4 | Orðflokkagreining | Flokkaðu orðin (`gr_flokka`) |  |
| 5 | Málbeiting | Setningasmiðja (`smidja`) | `smidja` |
| 6 | Lesskilningur | Samantekt sögunnar (`les_samantekt`); Hvar er vandinn? (`les_hluti`) |  |
| 7 | Stafsetning | Stór eða lítill stafur? (`st_stafur_ord`); Hvaða greinarmerki vantar? (`st_merki`) |  |
| 8 | Orðaforði | Hvaða orð vantar? (`or_eyda`); Orð í samhengi (`or_samhengi`) |  |
| 9 | Töluorð | Dagsetningar (`to_dags`); Veldu mynd töluorðs (`to_val`) |  |
| 10 | Óbeygjanleg orð | Veldu tengiorðið (`ob_tengiord`); Forsetning eða atviksorð (`ob_fsao`) |  |
| 11 | Frásögn | Hvaða setning vantar? (`fr_setning`) |  |
| 12 | Sagnorð | Sterk eða veik sögn? (`so_beyging`); Boðháttur (`so_bodhattur`) | `slots` |
| 13 | Fornöfn og greinir | Afturbeygt eða ekki (`fn_aftur`) |  |
| 14 | Fallstjórn | Ópersónulegar sagnir (`fs_operson`) |  |
| 15 | Málbeiting | Villuveiðar (`villur`); Sameina setningar og skipta þeim (`sameina`) | `villur` |
| 16 | Lesskilningur | Besta samantektin (`les_kjarni`); Hvar er aðalatriðið? (`les_setning`) |  |
| 17 | Stafsetning | n eða nn í greininum (`st_nn_greinir`); Hvaða setning er rétt skrifuð? (`st_setning`) |  |
| 18 | Orðaforði | Hvað merkir orðtakið? (`or_ordtak`); Hvert orðanna sker sig úr? (`or_utundan`) |  |
| 19 | Töluorð | Töluorð með fleirtöluorðum (`to_flt`) |  |
| 20 | Óbeygjanleg orð | Veldu samtenginguna (`ob_st`); Hvað segir setningin? (`ob_skilja`) |  |
| 21 | Sagnorð | Samsett tíð (`so_samsett`) |  |
| 22 | Málbeiting | Talmál eða ritmál? (`mb_snid_ord`); Finndu talmálið (`mb_snid_finna`) |  |
| 23 | Lesskilningur | Hvað styður aðalatriðið? (`les_smaatridi`); Til hvers vísar fornafnið? (`les_visun`) |  |
| 24 | Stafsetning | Hvar á að vera stór stafur? (`st_stafur`) |  |
| 25 | Orðaforði | Málshættir (`or_malshattur`); Föst orðasambönd (`or_samband`) |  |
| 26 | Óbeygjanleg orð | Flokkaðu óbeygjanleg orð (`ob_flokka`); Hvers konar atviksorð? (`ob_ao_flokkur`) |  |
| 27 | Málbeiting | Hvaða málsnið hæfir? (`mb_snid`) |  |
| 28 | Orðaforði | Orðmyndun (`or_myndun`) |  |
| 29 | Óbeygjanleg orð | Inn, inni eða innan? (`ob_ao_stadur`); Stigbreyting atviksorða (`ob_ao_stig`) |  |

Behind a door, arriving when the pupil's þyngd reaches it: Tengiorð í sögu (`fr_tengiord`) at þyngd 3 in Frásögn; Hvað vildi persónan, hvernig leið henni? (`fr_innra`) at þyngd 3 in Frásögn.

Never asked inside a session: Hvað þýðir orðið? (`meaning`).

### 10. bekkur: 20 sittings, then 35 sessions of Ný tegund í dag after the guide

| Kynningaráfangi | Skill (flokkur) | Before | New question types | New answer layout | After |
| --- | --- | --- | --- | --- | --- |
| 1 of 20 | Nafnorð (opens) | Námsleiðin | Settu orðið í rétta mynd (`fill`) | `fill` | Færnikort |
| 2 of 20 | Nafnorð | Fliparnir and Lesefni; Lesefni: Nafnorð | Veldu rétt fall (`no_val`) | `choice` |  |
| 3 of 20 | Nafnorð (guided types done) |  | Beygingartafla — nafnorð (`tbl_no`) | `table` | XP og stig |
| 4 of 20 | Lýsingarorð (opens) | Lesefni: Lýsingarorð | Samræmi lýsingarorðs (`lo_samr`); Sterk eða veik beyging (`lo_beyging`) | `gap` | Þyngd |
| 5 of 20 | Lýsingarorð (guided types done) | Annað tækifæri and Upprifjun | Stigbreyting í setningu (`lo_stig`); Beygingartafla — lýsingarorð (`tbl_lo`) |  |  |
| 6 of 20 | Sagnorð (opens) | Lesefni: Sagnorð | Sögn í setningu (`verbslot`) | `verbslot` | Dagsmarkmið og vikur í röð |
| 7 of 20 | Sagnorð |  | Beygðu sögnina (`verb`); Beygingartafla — sagnorð (`tbl_so`) | `verb` | Villurnar mínar |
| 8 of 20 | Sagnorð (guided types done) |  | Greindu beygðu myndina (`revform`) | `parse` | Lota dagsins and Blandað |
| 9 of 20 | Fornöfn og greinir (opens) (guided types done) | Þrjár í röð; Lesefni: Fornöfn og greinir | Fornafn í eyðu (`fn_eyda`); Fornafn í stað nafnorðs (`fn_stad`) |  |  |
| 10 of 20 | Fallstjórn (opens) (guided types done) | Að velja lotu; Lesefni: Fallstjórn | Hvaða falli stýrir orðið? (`govern`); Forsetning + nafnorð (`fs_fsno`) | `govern` |  |
| 11 of 20 | Orðflokkagreining (opens) (guided types done) | Lesefni: Orðflokkagreining | Greindu orðið sem er merkt (`parse`); Smelltu á orðflokkinn (`gr_smella`) | `tap` | Merki |
| 12 of 20 | Málbeiting (opens) (guided types done) | Lesefni: Málbeiting | Umritun (`umritun`) | `umritun` | Einvígi |
| 13 of 20 | Setningafræði (opens) (guided types done) | Lesefni: Setningafræði | Smelltu á rétta orðið (`syntax`); Hvaða setningarhluti? (`setn_hlut`) | `syntax` | Ritun vikunnar |
| 14 of 20 | Lesskilningur (opens) (guided types done) | Lesefni: Lesskilningur | Um hvað er textinn? (`les_adal`); Sögukortið (`les_kort`) | `sort` | Stillingar |
| 15 of 20 | Stafsetning (opens) (guided types done) | Lesefni: Stafsetning | i eða y (`st_y`); n eða nn (`st_nn`) |  | Endalaus lota |
| 16 of 20 | Orðaforði (opens) (guided types done) | Lesefni: Orðaforði | Merking orðs í setningu (`or_merking`); Samheiti og andheiti (`or_heiti`) |  |  |
| 17 of 20 | Töluorð (opens) (guided types done) | Orðin mín; Lesefni: Töluorð | Töluorð í eyðu (`to_samr`); Beygingartafla — töluorð (`tbl_to`) |  |  |
| 18 of 20 | Setningagerðir (opens) (guided types done) | Orðakort; Lesefni: Setningagerðir | Hvers konar setning er þetta? (`clause`); Finndu aukasetninguna (`gerd_finna`) | `clause` |  |
| 19 of 20 | Óbeygjanleg orð (opens) (guided types done) | Lesefni: Óbeygjanleg orð | Í hvaða orðflokki er orðið? (`indecl`); Smelltu á orðin (`ob_smella`) | `indecl` | Björgunaræfing |
| 20 of 20 | Frásögn (opens) (guided types done) | Lesefni: Frásögn | Raðaðu sögunni (`fr_rod`); Hvað vantar í söguna? (`fr_vantar`) |  | Erfið orð |

#### 10. bekkur: Ný tegund í dag

| Session | Skill (flokkur) | New question types | New answer layout |
| --- | --- | --- | --- |
| 1 | Nafnorð | Sterkt eða veikt nafnorð (`no_beyging`) | `kenni` |
| 2 | Sagnorð | Í hvaða tíð er sögnin? (`so_tid`); Germynd, miðmynd eða þolmynd? (`so_mynd`) |  |
| 3 | Fornöfn og greinir | Beygingartafla — fornöfn (`tbl_fn`); Hvers konar fornafn? (`fn_flokkar`) |  |
| 4 | Fallstjórn | Sögn stýrir falli (`fs_sogn`); Hreyfing eða kyrrstaða (`fs_hreyf`) |  |
| 5 | Orðflokkagreining | Flokkaðu orðin (`gr_flokka`) |  |
| 6 | Málbeiting | Setningasmiðja (`smidja`) | `smidja` |
| 7 | Setningafræði | Flokkaðu setningarhluta (`setn_flokka`); Hvers konar liður? (`setn_lidir`) |  |
| 8 | Lesskilningur | Samantekt sögunnar (`les_samantekt`); Hvar er vandinn? (`les_hluti`) |  |
| 9 | Stafsetning | Stór eða lítill stafur? (`st_stafur_ord`); Hvaða greinarmerki vantar? (`st_merki`) |  |
| 10 | Orðaforði | Hvaða orð vantar? (`or_eyda`); Orð í samhengi (`or_samhengi`) |  |
| 11 | Töluorð | Dagsetningar (`to_dags`); Veldu mynd töluorðs (`to_val`) |  |
| 12 | Setningagerðir | Hvar hefst setningin? (`gerd_upphaf`); Hvers konar aukasetning? (`gerd_tegund`) |  |
| 13 | Óbeygjanleg orð | Veldu tengiorðið (`ob_tengiord`); Forsetning eða atviksorð (`ob_fsao`) |  |
| 14 | Frásögn | Hvaða setning vantar? (`fr_setning`) |  |
| 15 | Sagnorð | Sterk eða veik sögn? (`so_beyging`); Boðháttur (`so_bodhattur`) | `slots` |
| 16 | Fornöfn og greinir | Afturbeygt eða ekki (`fn_aftur`) |  |
| 17 | Fallstjórn | Ópersónulegar sagnir (`fs_operson`) |  |
| 18 | Málbeiting | Villuveiðar (`villur`); Sameina setningar og skipta þeim (`sameina`) | `villur` |
| 19 | Setningafræði | Finndu forsetningarliðinn (`lid_finna`); Hver gerði hvað? (`hver_gerdi`) | `hver` |
| 20 | Lesskilningur | Besta samantektin (`les_kjarni`); Hvar er aðalatriðið? (`les_setning`) |  |
| 21 | Stafsetning | n eða nn í greininum (`st_nn_greinir`); Hvaða setning er rétt skrifuð? (`st_setning`) |  |
| 22 | Orðaforði | Hvað merkir orðtakið? (`or_ordtak`); Hvert orðanna sker sig úr? (`or_utundan`) |  |
| 23 | Töluorð | Töluorð með fleirtöluorðum (`to_flt`) |  |
| 24 | Óbeygjanleg orð | Veldu samtenginguna (`ob_st`); Hvað segir setningin? (`ob_skilja`) |  |
| 25 | Sagnorð | Samsett tíð (`so_samsett`) |  |
| 26 | Málbeiting | Bein og óbein ræða (`raeda`); Talmál eða ritmál? (`mb_snid_ord`) |  |
| 27 | Lesskilningur | Hvað styður aðalatriðið? (`les_smaatridi`); Til hvers vísar fornafnið? (`les_visun`) |  |
| 28 | Stafsetning | Hvar á að vera stór stafur? (`st_stafur`) |  |
| 29 | Orðaforði | Málshættir (`or_malshattur`); Föst orðasambönd (`or_samband`) |  |
| 30 | Óbeygjanleg orð | Flokkaðu óbeygjanleg orð (`ob_flokka`); Hvers konar atviksorð? (`ob_ao_flokkur`) |  |
| 31 | Málbeiting | Finndu talmálið (`mb_snid_finna`); Hvaða málsnið hæfir? (`mb_snid`) |  |
| 32 | Orðaforði | Orðmyndun (`or_myndun`); Hvers konar samsetning? (`or_samsetning`) |  |
| 33 | Óbeygjanleg orð | Inn, inni eða innan? (`ob_ao_stadur`); Stigbreyting atviksorða (`ob_ao_stig`) |  |
| 34 | Orðaforði | Liðir samsetts orðs (`or_lidir`); Hvaða orðhluti? (`or_ordhluti`) |  |
| 35 | Orðaforði | Hvaða hljóðbreyting? (`or_hljodbreyting`); Skyld orð (`or_skylt`) |  |

Behind a door, arriving when the pupil's þyngd reaches it: Tengiorð í sögu (`fr_tengiord`) at þyngd 3 in Frásögn; Hvað vildi persónan, hvernig leið henni? (`fr_innra`) at þyngd 3 in Frásögn.

Never asked inside a session: Hvað þýðir orðið? (`meaning`).
<!-- guide:years:end -->

## The features

Sorted by their place in the order. A feature with an event is explained when
the event first happens, if that is before its place on the path.

<!-- guide:features:start -->
| Feature | id | Place in the order | Beat | Needs | Explained earlier on | Spotlight target |
| --- | --- | --- | --- | --- | --- | --- |
| Námsleiðin | `namsleidin` | at the start | before |  |  | `guide.map` |
| Færnikort | `faernikort` | 1 | after |  |  | `tab.map` |
| Lota dagsins | `lota_dagsins` | 2 | after | `skillsDone:3` |  | `practice.today` |
| Blandað | `blandad` | with Lota dagsins | after |  |  | `practice.mixed` |
| Fliparnir | `flipar` | 3 | before |  |  | `tabs` |
| Lesefni | `lesefni` | with Fliparnir | before |  |  | `tab.lessons` |
| XP og stig | `xp` | 4 | after | `feature:faernikort` |  | `summary.xp` |
| Þyngd | `thyngd` | 5 | after | `feature:xp` |  | `map.thyngd` |
| Annað tækifæri | `annad_taekifaeri` | 6 | before |  | `retry.first` | `question.retry` |
| Upprifjun | `upprifjun` | with Annað tækifæri | before |  |  | `header.due` |
| Dagsmarkmið og vikur í röð | `dagsmarkmid` | 7 | after | `feature:xp` |  | `practice.goal` |
| Villurnar mínar | `villurnar_minar` | 8 | after |  | `pattern.first` | `practice.mine` |
| Þrjár í röð | `thrjar_i_rod` | 9 | before | `feature:villurnar_minar` | `threeinrow.offered` | `question.three` |
| Að velja lotu | `lotuval` | 10 | before | `feature:lota_dagsins` |  | `practice.picker` |
| Merki | `merki` | 11 | after | `feature:flipar` | `badge.won` | `progress.badges` |
| Einvígi | `einvigi` | 12 | after | `feature:flipar`, `typesMet:3` | `challenge.incoming` | `class.duel` |
| Ritun vikunnar | `ritun_vikunnar` | 13 | after | `feature:flipar` |  | `practice.writing` |
| Stillingar | `stillingar` | 14 | after | `feature:flipar` |  | `settings.material` |
| Orðin mín | `ordin_min` | 15 | before | `skill:ordaford` |  | `progress.words` |
| Orðakort | `ordakort` | 16 | before | `feature:ordin_min` |  | `progress.wordcard` |
| Björgunaræfing | `bjorgun` | 17 | after | `feature:ordin_min` | `rescue.offered` | `practice.rescue` |
| Erfið orð | `erfid_ord` | 18 | after | `feature:ordin_min` | `hardword.first` | `question.hardword` |
| Endalaus lota | `endalaus_lota` | 19 | after | `feature:lotuval` |  | `practice.endless` |
| Bekkjareinvígi | `lidaeinvigi` | on its event only | before |  | `teamduel.started` | `practice.teamduel` |
| Lifandi umferð | `lifandi_umferd` | on its event only | before |  | `live.started` | `practice.live` |
| Verkefni | `verkefni` | on its event only | before |  | `assignment.arrived` | `practice.assign` |
| Stigatafla | `stigatafla` | on its event only | after | `feature:einvigi` | `board.shown` | `class.board` |
| Markmið hópsins | `hopmarkmid` | on its event only | after | `feature:einvigi` | `classgoal.shown` | `class.goal` |
<!-- guide:features:end -->
