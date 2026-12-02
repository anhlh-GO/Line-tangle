#!/usr/bin/env python3
"""Ask GPT (vision) to art-direct the game UI: send screenshots (optionally with the mockups) and get a
prioritised list of concrete fixes to make it look better.

The API key is read from the OPENAI_API_KEY environment variable (set it yourself; never commit it).

  python3 tools/gpt_review.py shots/home.png shots/shop.png
  python3 tools/gpt_review.py shots/home.png --ref "Tangle_Art_Final/Screens/Home.png" --focus "bottom bar, top pills"
  python3 tools/gpt_review.py shots/*.png -o work/review.md --lang en

Options: --model gpt-4o  --ref MOCKUP.png (repeatable)  --focus "what to look at"  --lang vi|en  -o review.md
"""
import argparse, base64, json, mimetypes, os, sys, urllib.request, urllib.error

SYSTEM = """You are a senior art director for casual mobile puzzle games (polished, glossy, Royal Match / Candy Crush quality bar).
You review screenshots of a game UI built in HTML from a fixed art kit (sprites cannot be redrawn by the developer quickly;
layout, sizes, spacing, alignment, colours of live text, shadows, animation and composition can be changed easily).
For each screen:
1. Score it 1-10 for visual polish and say in one line what hurts it most.
2. List concrete issues, most important first. Each issue: WHERE (element + screen region), WHAT is wrong, and an exact,
   implementable FIX (numbers where possible: % of screen width/height, px at a 1080x1920 reference, colours as hex,
   alignment rules). Cover: alignment and spacing rhythm, elements overflowing their frames, visual hierarchy, size balance,
   readability/contrast of text, consistency between screens, safe margins, and mismatches against the mockup if provided.
3. Separately list any art that should be redrawn (blurry, distorted, off-style) and why.
Be specific and terse. No generic advice."""


def data_url(path):
    ct = mimetypes.guess_type(path)[0] or 'image/png'
    return f'data:{ct};base64,' + base64.b64encode(open(path, 'rb').read()).decode()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('shots', nargs='+', help='screenshots of the current build')
    ap.add_argument('--ref', action='append', default=[], help='mockup / reference image (repeatable)')
    ap.add_argument('--focus', default='', help='what to pay special attention to')
    ap.add_argument('--lang', default='vi', help='answer language (vi | en)')
    ap.add_argument('--model', default='gpt-4o')
    ap.add_argument('-o', '--out', help='also save the review as markdown')
    a = ap.parse_args()
    key = os.environ.get('OPENAI_API_KEY')
    if not key:
        sys.exit('Set OPENAI_API_KEY first (export OPENAI_API_KEY=...)')

    content = [{'type': 'text', 'text': 'Current build screenshots, in order: ' + ', '.join(os.path.basename(s) for s in a.shots)}]
    content += [{'type': 'image_url', 'image_url': {'url': data_url(s), 'detail': 'high'}} for s in a.shots]
    if a.ref:
        content.append({'type': 'text', 'text': 'Reference mockups (the target look): ' + ', '.join(os.path.basename(r) for r in a.ref)})
        content += [{'type': 'image_url', 'image_url': {'url': data_url(r), 'detail': 'high'}} for r in a.ref]
    ask = 'Review these screens.'
    if a.focus:
        ask += ' Focus especially on: ' + a.focus + '.'
    ask += ' Answer in Vietnamese.' if a.lang == 'vi' else ' Answer in English.'
    content.append({'type': 'text', 'text': ask})

    body = json.dumps({'model': a.model, 'messages': [{'role': 'system', 'content': SYSTEM}, {'role': 'user', 'content': content}]}).encode()
    req = urllib.request.Request('https://api.openai.com/v1/chat/completions', data=body, method='POST',
                                 headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            res = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f'OpenAI API error {e.code}: {e.read().decode(errors="replace")[:800]}')
    text = res['choices'][0]['message']['content']
    print(text)
    if a.out:
        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        open(a.out, 'w').write(text)
        print('\nsaved', a.out, file=sys.stderr)


if __name__ == '__main__':
    main()
