from islenska import Bin
from pathlib import Path
import collections, functools, json, math
ROOT=Path(__file__).resolve().parent.parent   # the repository root, wherever this is run from
FREQ_RAW=ROOT/'sources'/'freq_raw.txt'
# Written Icelandic (issue #137): Icegrams counts of the same forms, made by
# tools/igc-forms.py so that the build needs no 215 MB model.
IGC_FORMS=ROOT/'sources'/'igc_forms.tsv'


@functools.lru_cache(None)
def _bin():
    """BÍN's look-up object, made on first use, so importing this module
    (build_lexicon.py imports form_counts) does no work."""
    return Bin()


FIX={'đ':'ð','ķ':'ó','ū':'þ','ũ':'ý','õ':'ð','ō':'ð','ô':'ð','ā':'á','ä':'á','ą':'í'}
ALT={'ķ':['ó','í','æ'],'ą':['í','á','ö'],'ā':['á','ó'],'ä':['á','ó'],'ũ':['ý','ú']}
def repair(w):
    if not any(c in FIX for c in w): return w
    g="".join(FIX.get(c,c) for c in w)
    if _bin().contains(g): return g
    bad=[c for c in set(w) if c in ALT]
    if len(bad)==1:
        for cand in ALT[bad[0]]:
            t="".join(cand if c==bad[0] else FIX.get(c,c) for c in w)
            if _bin().contains(t): return t
    return g

def form_counts(path=FREQ_RAW):
    """Repaired surface form -> occurrences. Used by build_lexicon.py to see
    which middle-voice forms the corpus attests."""
    out=collections.Counter()
    with open(path,encoding='utf-8') as f:
        for line in f:
            p=line.split()
            if len(p)==2: out[repair(p[0])]+=int(p[1])
    return out

# ---------------------------------------------------------------------------
# From subtitle frequency to a teaching rank.
#
# The corpus is OpenSubtitles: dubbed films. Its order is the order of film
# dialogue — *herra* the 3rd commonest noun, *byssa* the 38th, *hátign*,
# *ofursti* and *liðþjálfi* in the top 300 — and the app served words in that
# order. Since issue #137 it is blended with written Icelandic: Icegrams's
# counts of the same lemmas' forms (sources/igc_forms.tsv, see blend() below),
# where *rannsókn* is the 117th lemma and *herra* the 1257th. The blend alone
# takes most of the film register down: without SUBTITLE_FACTOR, 22 of its
# words were in the subtitles' first 2000 and 5 are in the blend's (#137).
# Those few are why the factor stays: *herra* is common in writing too
# (*herra forseti* in parliament), *byssa*, *stjóri* and *gaur* in the
# blend's first 1000. The blended rank is corrected by signals that are, all
# deterministic and all in the repository:
#
#   SCHOOL_FACTOR    × 3 for a word the hand-written school material uses: the
#                    sentence bank (sentences.py), the exercises (exercises.py)
#                    and the definitions written for children (definitions.py).
#                    They are what a pupil of 13–15 reads in this app's own
#                    Icelandic. A form that BÍN gives several lemmas counts for
#                    the one the corpus scores highest: *veit* lifts *vita* and
#                    not *veita*, *við* the pronoun and not *viður*.
#   lino.FACTOR      × 3 for a word on LÍNO-2, the Icelandic academic word
#                    list (lino.py, issue #9): the words a pupil meets in the
#                    textbooks of every subject. Not on top of SCHOOL_FACTOR:
#                    a word that is both is lifted once, × 3.
#   SUBTITLE_FACTOR  × 0.1 for film register: the words in
#                    vocab_filter.SUBTITLE_REGISTER (address, film ranks, guns,
#                    mild oaths …), and any word that Íslensk nútímamálsorðabók
#                    labels *niðrandi* or *gróft* in every sense it has.
#
# The key is the blended score × factors, for content words and adverbs only (closed
# classes are taken whole, and their order is BÍN's inventory). Nothing is
# added or removed here: the same words, in a different order.
SCHOOL_FACTOR=3
RERANK={'kk','kvk','hk','lo','so','ao'}
# The name as messages give it; the file is read from ROOT.
INO_XML='sources/islensk_nutimamalsordabok_2026-02.xml'
INO_COARSE=('niðrandi','gróft')

# Lists of exercises.py whose sentences attest no word. MEANING_CHOICE (the
# graded meaning question, issue #11) is two-thirds nonsense on purpose —
# *Hún hellti afleiðingu í glasið* — and what a wrong sentence "uses" is no
# sign of what a pupil reads. Leaving the list out also keeps a new question
# type's content from re-ranking the lexicon: with it in, 21 words were
# lifted and 3,140 ranks moved, and every seed-pinned test moved with them.
NOT_ATTESTING={'MEANING_CHOICE'}

def school_lemmas(best):
    """(lemma, class) pairs the hand-written school material attests.
    `best`: (lemma, class) -> corpus score, to read an ambiguous form."""
    import re, sentences, exercises, definitions
    def strings(o,out):
        if isinstance(o,str): out.append(o)
        elif isinstance(o,dict):
            for k,v in o.items(): strings(k,out); strings(v,out)
        elif isinstance(o,(list,tuple,set,frozenset)):
            for v in o: strings(v,out)
    txt=[]
    for m in (sentences,exercises,definitions):
        for k,v in sorted(vars(m).items()):
            if k.startswith('_') or callable(v) or hasattr(v,'__file__') or k in NOT_ATTESTING: continue
            strings(v,txt)
    out=set()
    for t in sorted({t for x in txt for t in re.findall('[a-záðéíóúýþæö]+',x.lower())}):
        _,ms=_bin().lookup_ksnid(t)
        ids=sorted({(m.ord,m.ofl) for m in ms if m.hluti=='alm' and m.birting=='K'})
        if ids: out.add(max(ids, key=lambda x: best.get(x,0)))   # ties: first in sorted order
    return out

def ino_coarse():
    """(lemma, class) pairs that ÍNO labels niðrandi or gróft in EVERY sense.
    One unlabelled sense (or a second, unlabelled entry of the same name and
    class) and the word is not counted: *drulla* the verb has a plain sense."""
    import xml.etree.ElementTree as ET, os
    if not os.path.exists(ROOT/INO_XML):
        raise SystemExit(f'build_freq.py: {INO_XML} is missing; the rank depends on it')
    POS={'noun':'no','verb':'so','adjective':'lo','adverb':'ao'}
    G={'m':'kk','f':'kvk','n':'hk'}
    seen=collections.defaultdict(list)
    for _,e in ET.iterparse(ROOT/INO_XML):
        if e.tag!='LexicalEntry': continue
        pos=next((f.get('val') for f in e.findall('feat') if f.get('att')=='partOfSpeech'),None)
        lem=e.find('Lemma/feat')
        g=None
        wf=e.find('WordForm')
        if wf is not None:
            g=next((f.get('val') for f in wf.findall('feat') if f.get('att')=='grammaticalGender'),None)
        c=POS.get(pos)
        if c=='no': c=G.get(g)
        senses=e.findall('Sense')
        if lem is not None and c and senses:
            seen[(lem.get('val'),c)].append(all(
                any(lab in (t.text or '') for t in s.findall('ContextualUsage/text') for lab in INO_COARSE)
                for s in senses))
        e.clear()
    return {k for k,v in seen.items() if all(v)}

def rank_key(score, meta, base=None):
    """bin_id -> the score the vocabulary is ordered by. See above.
    `score`: the subtitle score, which reads an ambiguous form of the school
    material; `base`: what the factors multiply (the blend of the two
    sources, issue #137), the subtitle score when not given."""
    base=score if base is None else base
    import vocab_filter as vf
    best={}
    for bid,(o,c) in meta.items(): best[(o,c)]=max(best.get((o,c),0),score[bid])
    school=school_lemmas(best)
    coarse=ino_coarse()
    import lino
    words=lino.load()            # [] (and a warning) until sources/lino2.csv is added
    lex={(o,c) for o,c in meta.values() if c in RERANK}
    academic=lino.boost(lex, words, school)     # (o,c) -> LINO_FACTOR (lino.FACTOR)
    key={}
    for bid,(o,c) in meta.items():
        k=base.get(bid,0)
        if c in RERANK:
            if (o,c) in school: k*=SCHOOL_FACTOR
            elif (o,c) in academic: k*=academic[(o,c)]
            if o in vf.SUBTITLE_REGISTER or (o,c) in coarse: k*=vf.SUBTITLE_FACTOR
        key[bid]=k
    low=sorted(p for p in lex if p[0] in vf.SUBTITLE_REGISTER or p in coarse)
    print('rank: %d words lifted (school material), %d lowered (film register; %d of them by ÍNO label)'
          % (len(lex & school), len(low), len(lex & coarse)))
    print('  lowered by ÍNO label:', ' '.join(sorted(o for o,c in lex & coarse)))
    print('rank: %d words lifted (LÍNO-2, not already lifted as school material)' % len(academic))
    # Every LÍNO-2 entry is accounted for: lifted here, or added by
    # build_lexicon.py (BÍN has it, the subtitles never saw it), or named here.
    gone=lino.not_in_bin(words, _bin())
    print('LÍNO-2: %d entries, %d not in BÍN\'s core in the class the list gives%s'
          % (len(words), len(gone), ':' if gone else ''))
    for r,o,c in gone: print('    %4d  %s (%s)' % (r,o,c))
    return key

def lemma_scores(pairs):
    """(form, count) pairs -> (score, forms, meta, uniq) by bin_id.

    A lemma's score is what only it can account for, plus a part of what it
    shares with other words. The shared part is capped at three times the
    unique part: without the cap *viður* was the fourth commonest
    noun in the language (every *við*), *bar* the 23rd (*bara*), *hani* the
    42nd (*hana*), and the drills asked for them accordingly.
    Content words only: a preposition or a conjunction shares nearly every
    form it has (*á*, *að*, *er*) and is not ranked by this at all.
    The same rule for both sources (issue #137): Icegrams counts forms too,
    and summed naively it put *viður*, *haf* (*hafa*) and *vörður* (*varð*)
    in the top ten."""
    uniq=collections.Counter(); share=collections.Counter()
    forms=collections.defaultdict(set); meta={}
    for w,c in pairs:
        _,ms=_bin().lookup_ksnid(w)
        ms=[m for m in ms if m.hluti=='alm' and m.birting=='K' and m.bin_id]
        ids={(m.bin_id,m.ord,m.ofl) for m in ms}
        if not ids: continue
        for bid,ord_,ofl in ids:
            meta[bid]=(ord_,ofl); forms[bid].add(w); share[bid]+=c/len(ids)
            if len(ids)==1: uniq[bid]+=c          # this form can only be this lemma
    score={bid: uniq[bid] + (min(0.3*share[bid], 3*uniq[bid]) if meta[bid][1] in CAPPED
                             else 0.3*share[bid]) for bid in meta}
    return score, forms, meta, uniq

CAPPED={'kk','kvk','hk','lo','so'}

def subtitle_pairs():
    with open(FREQ_RAW,encoding='utf-8') as f:
        for line in f:
            p=line.split()
            if len(p)!=2: continue
            w,c=repair(p[0]),int(p[1])
            if w.isalpha(): yield w,c

def igc_pairs(path=IGC_FORMS):
    """(form, count) from sources/igc_forms.tsv (tools/igc-forms.py). Warns,
    and goes on, when the file was made from another subtitle list or
    another BÍN than this build reads: forms of a lemma new to the list are
    then missing, and that lemma reads as rarer in writing than it is."""
    import hashlib
    from importlib.metadata import version
    if not path.exists():
        raise SystemExit(f'build_freq.py: {path.relative_to(ROOT)} is missing; the rank depends on it (tools/igc-forms.py)')
    head={}; out=[]
    with open(path,encoding='utf-8') as f:
        for line in f:
            if line.startswith('#'):
                p=line[1:].split()
                if len(p)==2 or p[:2]==['freq_raw.txt','sha256']: head[p[0]]=p[-1]
                continue
            w,c=line.rstrip('\n').split('\t')
            out.append((w,int(c)))
    want={'islenska':version('islenska'),
          'freq_raw.txt':hashlib.sha256(FREQ_RAW.read_bytes()).hexdigest()}
    for k,v in want.items():
        if head.get(k)!=v:
            print(f'WARNING: {path.name} was made with {k} {head.get(k)}, this build has {v}:'
                  ' run tools/igc-forms.py again (issue #137)')
    return out

def ranks(ids, score):
    """bin_id -> 1-based rank by score, ties sharing their best rank (so
    every lemma Icegrams never saw is equally last, not ordered by id)."""
    out={}; prev=None
    for i,bid in enumerate(sorted(ids, key=lambda x:(-score.get(x,0), x))):
        s=score.get(bid,0)
        if s!=prev: r=i+1; prev=s
        out[bid]=r
    return out

# The two sources are blended by the geometric mean of their ranks: a lemma
# 100th in films and 400th in writing is 200th. Ranks, not counts, because the
# corpora differ a thousandfold in size and in the shape of their tails; the
# geometric mean, not the arithmetic, because a word common in one register
# and rare in the other (*byssa*, *ríkisstjórn*) should land between the two
# on a scale of orders of magnitude, as a learner meets words. The numbers
# behind the choice are in the pull request of issue #137.
#
# The blended rank is then given back the subtitle score of that rank: the
# score the n-th lemma of the subtitle list has (between two ranks, the
# straight line between their scores). So the key is on the scale it always was,
# and the factors of rank_key (× 3, × 0.1) move a word exactly as far as they
# did before: only the order underneath them is new.
def blend(keep, score, igc):
    """bin_id -> (base score for rank_key, r_sub × r_igc).
    Only sqrt, + and × on floats (each correctly rounded by IEEE 754 on every
    machine, unlike pow), and ties broken on the integer product, so the
    container and a Mac order the words alike."""
    r_sub, r_igc = ranks(keep, score), ranks(keep, igc)
    at=sorted((score[b] for b in keep), reverse=True)
    out={}
    for bid in keep:
        prod=r_sub[bid]*r_igc[bid]
        g=math.sqrt(prod)
        lo=int(g); f=g-lo
        s0=at[lo-1]; s1=at[min(lo, len(at)-1)]
        out[bid]=(s0*(1-f) + s1*f, prod)
    return out

def main():
    score, forms, meta, uniq = lemma_scores(subtitle_pairs())
    CONTENT=CAPPED
    keep=[bid for bid in meta if (meta[bid][1] not in CONTENT)
          or (uniq[bid] > 0 and len(forms[bid]) >= 2)]
    # The second source ranks the same lemmas; it adds and removes none.
    igc,_,_,_ = lemma_scores(igc_pairs())
    both=blend(keep, score, igc)
    print('rank: %d lemmas, %d of them never seen by Icegrams (ranked last there)'
          % (len(keep), sum(1 for b in keep if not igc.get(b))))
    key=rank_key(score, meta, {b: v[0] for b, v in both.items()})
    # fixed ordering: ties (lemmas the subtitle list scores alike) break on
    # the blended rank (r_sub × r_igc), then on bin_id, so the build is reproducible
    rank=sorted(keep, key=lambda x:(-key[x], both[x][1], x))
    # [lemma, class, corpus score, rank key]. The corpus score is what it
    # always was, the subtitles' alone: the parse guard (build_sentences.py)
    # weighs readings by it and core/rarity.js turns it into a rarity tier,
    # and neither should move because a word was ranked down for teaching or
    # up for being common in writing. The ORDER of the file, and so the rank
    # `r` every word gets in build_lexicon.py, follows the key.
    with open(ROOT/'data'/'freq_lemmas.json','w',encoding='utf-8') as f:
        json.dump({str(k):[meta[k][0],meta[k][1],round(score[k]),round(key[k],1)] for k in rank},
                  f, ensure_ascii=False)
    by=collections.defaultdict(list)
    for bid in rank: by[meta[bid][1]].append(meta[bid][0])
    print('lemmas kept:',len(rank))
    for ofl in ['kk','kvk','hk','lo','so','fn','pfn','to','fs','st','ao','uh']:
        if by[ofl]: print(f'{ofl:4}{len(by[ofl]):6}  {" ".join(by[ofl][:16])}')


if __name__=='__main__':
    main()
