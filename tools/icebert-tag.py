# -*- coding: utf-8 -*-
"""Tag word lists with IceBERT-PoS (Miðeind): the model half of
tools/icebert-pos.mjs (#140). Not part of the build or of CI.

    python3 tools/icebert-tag.py --in words.json --out tags.json

`--in` holds {"sentences": [["Ég", "veit", ...], ...]}; `--out` gets
{"model": ..., "versions": {...}, "tags": [["fp1en", "sfg1en", ...], ...]},
one IFD tag (the MIM-GOLD tag set) per word, or null for a sentence the model
could not take. Sentences go to the model a few at a time (`--batch`), on the
CPU, with `--threads` threads, so it runs beside other work in about 1 GB.

Needs PyTorch and transformers (requirements/icebert.txt says how to install
them); the model is fetched from Hugging Face on the first run, at the
revision tools/icebert-pos.mjs pins. Exit code 3: they are not installed.

`--recorded FILE` reads the tags from a file instead of running the model:
{"tags": {"Ég veit ...": ["fp1en", ...]}}. It exists for the tests
(tests/fixtures/icebert-pos/recorded.json); its output says it was recorded.
"""
import argparse
import json
import sys


def recorded_tagger(path):
    with open(path, encoding='utf-8') as f:
        table = json.load(f)['tags']

    def tag(batch):
        return [table.get(' '.join(words)) for words in batch]
    return tag, {'recorded': path}


def model_tagger(model_id, revision, threads, device):
    try:
        import torch
        import transformers
        from transformers import AutoModel, AutoTokenizer
    except ImportError as e:
        sys.stderr.write('PyTorch and transformers are not installed in %s (%s).\n'
                         'See requirements/icebert.txt.\n' % (sys.executable, e))
        sys.exit(3)
    torch.set_num_threads(max(1, threads))
    # The model's own code (modeling.py on Hugging Face) is run: trust_remote_code,
    # at one pinned revision.
    tokenizer = AutoTokenizer.from_pretrained(model_id, revision=revision, trust_remote_code=True)
    model = AutoModel.from_pretrained(model_id, revision=revision, trust_remote_code=True)
    model.to(device)
    model.eval()

    def tag(batch):
        with torch.inference_mode():
            return model.predict_ifd_labels_from_text(batch, tokenizer, truncate=False)
    return tag, {'torch': torch.__version__, 'transformers': transformers.__version__}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--in', dest='inp', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--model', default='mideind/IceBERT-PoS')
    ap.add_argument('--revision', default='main')
    ap.add_argument('--batch', type=int, default=8)
    ap.add_argument('--threads', type=int, default=2)
    ap.add_argument('--device', default='cpu')
    ap.add_argument('--recorded')
    a = ap.parse_args()

    with open(a.inp, encoding='utf-8') as f:
        sentences = json.load(f)['sentences']
    if a.recorded:
        tag, versions = recorded_tagger(a.recorded)
        model = 'recorded tags (%s), not a model run' % a.recorded
    else:
        tag, versions = model_tagger(a.model, a.revision, a.threads, a.device)
        model = '%s@%s' % (a.model, a.revision[:7])

    out = []
    step = max(1, a.batch)
    for start in range(0, len(sentences), step):
        batch = sentences[start:start + step]
        try:
            tags = tag(batch)
        except Exception:   # one sentence too long, or odd: try them one by one
            tags = []
            for words in batch:
                try:
                    tags.extend(tag([words]))
                except Exception as e:
                    sys.stderr.write('  not tagged: %s (%s)\n' % (' '.join(words)[:60], e))
                    tags.append(None)
        for words, t in zip(batch, tags):
            out.append(list(t) if t is not None and len(t) == len(words) else None)
        sys.stderr.write('\r  %d / %d sentences' % (len(out), len(sentences)))
    sys.stderr.write('\n')

    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump({'model': model, 'versions': versions, 'recorded': bool(a.recorded), 'tags': out},
                  f, ensure_ascii=False)


if __name__ == '__main__':
    main()
