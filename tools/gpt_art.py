#!/usr/bin/env python3
"""Generate or redraw UI art with the OpenAI Images API (gpt-image-1).

The API key is read from the OPENAI_API_KEY environment variable (set it yourself; never commit it).

Redraw an existing asset at high resolution, keeping its style (the source PNG is sent as the reference):
  python3 tools/gpt_art.py edit assets/art/Shared/Bottom_Green_Button_Blank.png \
      "Glossy green pill button, blank, no text, same style" -o work/art/Bottom_Green_Button_Blank.png

Several references at once (style guide + the asset):
  python3 tools/gpt_art.py edit ref1.png ref2.png "prompt" -o out.png

Brand-new asset from a prompt:
  python3 tools/gpt_art.py gen "Cute glossy 3D treasure chest icon, game UI, transparent background" -o out.png

Options: --size 1024x1024|1536x1024|1024x1536|auto  --quality low|medium|high  --model gpt-image-1  -n 1
Output keeps a transparent background. With -n > 1, files are suffixed _1, _2, ...
"""
import argparse, base64, json, mimetypes, os, sys, uuid, urllib.request, urllib.error

API = 'https://api.openai.com/v1/images/'


def post(endpoint, body, ctype, key):
    req = urllib.request.Request(API + endpoint, data=body, method='POST',
                                 headers={'Authorization': 'Bearer ' + key, 'Content-Type': ctype})
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f'OpenAI API error {e.code}: {e.read().decode(errors="replace")[:800]}')


def multipart(fields, files):
    b = uuid.uuid4().hex
    out = []
    for k, v in fields.items():
        out += [f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()]
    for k, path in files:
        ct = mimetypes.guess_type(path)[0] or 'image/png'
        name = os.path.basename(path)
        out += [f'--{b}\r\nContent-Disposition: form-data; name="{k}"; filename="{name}"\r\nContent-Type: {ct}\r\n\r\n'.encode(),
                open(path, 'rb').read(), b'\r\n']
    out.append(f'--{b}--\r\n'.encode())
    return b''.join(out), 'multipart/form-data; boundary=' + b


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('mode', choices=['gen', 'edit'])
    ap.add_argument('args', nargs='+', help='gen: PROMPT | edit: REF.png [REF2.png ...] PROMPT')
    ap.add_argument('-o', '--out', required=True)
    ap.add_argument('--size', default='1024x1024')
    ap.add_argument('--quality', default='high')
    ap.add_argument('--model', default='gpt-image-1')
    ap.add_argument('-n', type=int, default=1)
    a = ap.parse_args()
    key = os.environ.get('OPENAI_API_KEY')
    if not key:
        sys.exit('Set OPENAI_API_KEY first (export OPENAI_API_KEY=...)')
    prompt = a.args[-1]
    common = {'model': a.model, 'prompt': prompt, 'size': a.size, 'quality': a.quality, 'n': a.n, 'background': 'transparent'}
    if a.mode == 'gen':
        res = post('generations', json.dumps(common).encode(), 'application/json', key)
    else:
        refs = a.args[:-1]
        if not refs:
            sys.exit('edit needs at least one reference image before the prompt')
        body, ct = multipart({k: str(v) for k, v in common.items()}, [('image[]', r) for r in refs])
        res = post('edits', body, ct, key)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    root, ext = os.path.splitext(a.out)
    for i, d in enumerate(res.get('data', [])):
        path = a.out if a.n == 1 else f'{root}_{i + 1}{ext or ".png"}'
        open(path, 'wb').write(base64.b64decode(d['b64_json']))
        print('saved', path)
    if 'usage' in res:
        print('usage', json.dumps(res['usage']))


if __name__ == '__main__':
    main()
