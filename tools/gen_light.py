#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Qelvaris light-theme generator.
Imported CSS files padhta hai, har hardcoded dark rang ko light palette me badalta hai,
aur har rule `html[data-theme="light"]` ke andar likhta hai. Dark ko kuch nahi hota.
Usage: python3 gen_light.py <src-folder> <output.css>
"""
import re, sys, os, colorsys

SRC = sys.argv[1]; OUT = sys.argv[2]

# ---------------------------------------------------------------- 1. kaunsi CSS imported hai
def imported_css(src):
    seen, css, stack = set(), [], []
    entry = os.path.join(src, 'main.jsx')
    stack.append(entry)
    rx = re.compile(r'''(?:import\s+(?:[^'"]*?from\s+)?|import\(\s*|export\s+[^'"]*?from\s+)["']([^"']+)["']''')
    while stack:
        f = stack.pop()
        if f in seen or not os.path.isfile(f):
            continue
        seen.add(f)
        if f.endswith('.css'):
            css.append(f); continue
        try:
            s = open(f, encoding='utf-8', errors='ignore').read()
        except Exception:
            continue
        for spec in rx.findall(s):
            if not spec.startswith('.'):
                continue
            base = os.path.normpath(os.path.join(os.path.dirname(f), spec.split('?')[0]))
            cands = [base] + [base + e for e in ('.js', '.jsx')] + [os.path.join(base, 'index' + e) for e in ('.js', '.jsx')]
            for c in cands:
                if os.path.isfile(c):
                    stack.append(c); break
    return sorted(css)

# ---------------------------------------------------------------- 2. rang ka mapping
NAMED = {'white': (255, 255, 255), 'black': (0, 0, 0)}
HEXRX = r'#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])'
FUNCRX = r'rgba?\([^()]*\)|hsla?\([^()]*\)'
COLORRX = re.compile(f'({FUNCRX})|({HEXRX})|\\b(white|black)\\b')


def parse_color(tok):
    t = tok.strip().lower()
    if t in NAMED:
        return (*NAMED[t], 1.0)
    if t.startswith('#'):
        h = t[1:]
        if len(h) in (3, 4):
            h = ''.join(c * 2 for c in h)
        r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return (r, g, b, a)
    m = re.match(r'(rgba?|hsla?)\((.*)\)', t)
    if not m:
        return None
    kind, body = m.group(1), m.group(2)
    parts = re.split(r'[\s,/]+', body.strip())
    parts = [p for p in parts if p]
    if len(parts) < 3:
        return None
    def num(p, scale):
        if p.endswith('%'):
            return float(p[:-1]) / 100 * scale
        return float(p)
    a = 1.0
    if len(parts) >= 4:
        a = float(parts[3][:-1]) / 100 if parts[3].endswith('%') else float(parts[3])
    if kind.startswith('rgb'):
        return (num(parts[0], 255), num(parts[1], 255), num(parts[2], 255), a)
    h = float(parts[0].replace('deg', '')) / 360
    s = float(parts[1].rstrip('%')) / 100
    l = float(parts[2].rstrip('%')) / 100
    r, g, b = colorsys.hls_to_rgb(h, l, s)
    return (r * 255, g * 255, b * 255, a)


def fmt(r, g, b, a):
    r, g, b = [max(0, min(255, int(round(v)))) for v in (r, g, b)]
    if a >= 0.995:
        return '#%02x%02x%02x' % (r, g, b)
    return 'rgba(%d,%d,%d,%s)' % (r, g, b, ('%.3f' % a).rstrip('0').rstrip('.'))


def hls(l, h=38, s=0.3):
    r, g, b = colorsys.hls_to_rgb(h / 360, max(0, min(1, l)), s)
    return (r * 255, g * 255, b * 255)


def map_color(r, g, b, a, ctx):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    hd = h * 360
    if a <= 0.001:
        return (r, g, b, a)
    # ---- shadows: hamesha halka warm
    if ctx == 'shadow':
        if l < 0.35 or (s > 0.4 and l > 0.45):
            return (80, 55, 15, a * 0.42)
        return (138, 86, 20, a * 0.8)
    # ---- gold / accent (teal / cyan bhi: palette me sirf brown accent hai)
    if (22 <= hd <= 58 and s > 0.45 and l > 0.35) or (150 <= hd <= 205 and s > 0.3 and l > 0.38):
        if ctx == 'text' or ctx == 'border':
            return (122, 74, 12, a) if l > 0.7 else (138, 86, 20, a)
        return (154, 100, 24, a) if l > 0.66 else (138, 86, 20, a)
    # ---- bluish / lavender text (palette me blue nahi): muted brown
    if ctx == 'text' and 200 <= hd <= 300 and l > 0.45:
        return (101, 87, 63, a) if l > 0.6 else (122, 106, 76, a)
    # ---- baaki saturated rang (teal, green, red, blue, pink...)
    if s > 0.4 and l > 0.45:
        # green / red ko palette ke naam wale rang
        if 95 <= hd <= 165:
            return (38, 112, 74, a)
        if hd >= 340 or hd <= 14:
            return (168, 63, 43, a)
        nl = 0.31 + (l - 0.45) * 0.12
        r2, g2, b2 = hls(nl, hd, min(s, 0.6))
        return (r2, g2, b2, a)
    # ---- saturated par dark (blue/navy surfaces): neutral cream me
    # ---- light neutrals
    if l > 0.80:
        if ctx == 'text':
            return (35, 26, 14, a) if l > 0.92 else (58, 46, 31, a)
        if a < 0.999:   # white overlay tint
            return (90, 65, 20, a * 0.9)
        return (255, 250, 241, a)
    # ---- mid neutrals
    if l >= 0.35:
        if ctx == 'text':
            return (101, 87, 63, a) if l > 0.6 else (122, 106, 76, a)
        if ctx == 'border':
            return hls(0.95 - 0.5 * l, 38, 0.28) + (a,)
        return hls(1.0 - 0.55 * l - 0.05, 38, 0.3) + (a,)
    # ---- dark neutrals / dark surfaces
    if ctx == 'text':
        return (255, 250, 241, a)
    if ctx == 'border':
        return hls(max(0.62, 0.93 - 0.9 * l), 38, 0.3) + (a,)
    return hls(max(0.78, 0.985 - 0.55 * l), 40, 0.42) + (a,)


def ctx_for(prop):
    p = prop.strip().lower()
    if p.startswith('--'):
        if re.search(r'(shadow)', p): return 'shadow'
        if re.search(r'(line|edge|border|stroke|outline)', p): return 'border'
        if re.search(r'(text|ink|muted|faint|gold|accent|cyan|teal|good|bad|green|red|pink|warn|info|sky|blue|violet|purple|amber|mute|dim|brilliant)', p): return 'text'
        return 'surface'
    if 'shadow' in p or p == 'filter' or p == 'backdrop-filter': return 'shadow'
    if p.startswith('border') or p.startswith('outline') or p in ('column-rule',): return 'border'
    if p.startswith('background') or p == 'mask-image': return 'surface'
    return 'text'


def map_value(prop, val):
    ctx = ctx_for(prop)
    def sub(m):
        tok = m.group(0)
        c = parse_color(tok)
        if not c:
            return tok
        r, g, b, a = map_color(*c, ctx)
        return fmt(r, g, b, a)
    return COLORRX.sub(sub, val)

# ---------------------------------------------------------------- 3. CSS parser (chhota, par nested-safe)
def strip_comments(s):
    return re.sub(r'/\*.*?\*/', '', s, flags=re.S)


def split_top(s, sep):
    out, depth, cur, q = [], 0, [], None
    i = 0
    while i < len(s):
        c = s[i]
        if q:
            cur.append(c)
            if c == '\\' and i + 1 < len(s):
                cur.append(s[i + 1]); i += 1
            elif c == q: q = None
        elif c in '"\'':
            q = c; cur.append(c)
        elif c in '([':
            depth += 1; cur.append(c)
        elif c in ')]':
            depth -= 1; cur.append(c)
        elif c == sep and depth == 0:
            out.append(''.join(cur)); cur = []
        else:
            cur.append(c)
        i += 1
    out.append(''.join(cur))
    return out


def parse_blocks(s):
    """list of (prelude, body, is_block). body = inner text of {...}."""
    items, i, n = [], 0, len(s)
    while i < n:
        # prelude tak
        j, depth, q = i, 0, None
        while j < n:
            c = s[j]
            if q:
                if c == '\\': j += 1
                elif c == q: q = None
            elif c in '"\'': q = c
            elif c in '([': depth += 1
            elif c in ')]': depth -= 1
            elif depth == 0 and c in '{;': break
            j += 1
        prelude = s[i:j].strip()
        if j >= n:
            break
        if s[j] == ';':
            i = j + 1
            continue
        # block body
        d, k, q = 1, j + 1, None
        while k < n and d:
            c = s[k]
            if q:
                if c == '\\': k += 1
                elif c == q: q = None
            elif c in '"\'': q = c
            elif c == '{': d += 1
            elif c == '}': d -= 1
            k += 1
        items.append((prelude, s[j + 1:k - 1]))
        i = k
    return items


LIGHT = 'html[data-theme="light"]'


def prefix_selector(sel):
    sel = sel.strip()
    if not sel:
        return None
    m = re.match(r'^html(?![\w-])', sel)
    if m:
        return LIGHT + sel[4:]
    if sel.startswith(':root'):
        return 'html[data-theme="light"]' + sel
    return LIGHT + ' ' + sel


def process(css, stats):
    out = []
    for prelude, body in parse_blocks(strip_comments(css)):
        if prelude.startswith('@'):
            name = prelude.split()[0].lower()
            if name in ('@media', '@supports', '@container', '@layer'):
                inner = process(body, stats)
                if inner.strip():
                    out.append(prelude + '{\n' + inner + '}\n')
            continue   # keyframes, font-face, import: chhodo
        decls = []
        for d in split_top(body, ';'):
            if ':' not in d:
                continue
            prop, val = d.split(':', 1)
            prop = prop.strip(); val = val.strip()
            if not prop or prop.startswith('@'):
                continue
            if prop.lower() in ('transition', 'animation', 'animation-name', 'content', 'font-family', 'src'):
                continue
            if 'url(' in val and not re.search(r'gradient', val):
                continue
            if not COLORRX.search(val):
                continue
            imp = ''
            if re.search(r'!\s*important\s*$', val, re.I):
                imp = ' !important'; val = re.sub(r'!\s*important\s*$', '', val, flags=re.I).strip()
            new = map_value(prop, val)
            if new != val:
                decls.append(f'  {prop}: {new}{imp};')
                stats['decl'] += 1
        if decls:
            sels = [prefix_selector(s) for s in split_top(prelude, ',')]
            sels = [s for s in sels if s]
            out.append(',\n'.join(sels) + ' {\n' + '\n'.join(decls) + '\n}\n')
            stats['rules'] += 1
    return ''.join(out)


TOKENS = '''/* ===== 1. Light tokens: palette.png ke exact values ===== */
html[data-theme="light"]:root:root {
  color-scheme: light;

  --bg: #f5eee0;
  --frame: #fbf6ea;
  --surface: #fffaf1;
  --surface-2: #f8f1e1;
  --surface-3: #efe4d0;
  --border: #dccfb4;
  --border-strong: #8f7d52;
  --line: #dccfb4;
  --line2: #8f7d52;

  --text: #231a0e;
  --muted: #65573f;
  --faint: #7a6a4c;

  --accent: #8a5614;
  --accentTx: #7a4a0c;
  --accent-ink: #fffaf1;
  --onAccent: #fffaf1;
  --accent-soft: rgba(138, 86, 20, .12);

  --warn: #8a5614;
  --bad: #a83f2b;
  --red: #a83f2b;
  --good: #26704a;
  --green: #26704a;
  --info: #3d5a8a;
  --brilliant: #1f7a72;

  --board-light: #efe7d3;
  --board-dark: #7fa070;
  --board-highlight: rgba(138, 86, 20, .42);

  --gl-cyan: #1f7a72;
  --gl-edge: rgba(143, 125, 82, .30);
  --gl-edge-soft: rgba(143, 125, 82, .18);
  --gl-glass: linear-gradient(145deg, #fffaf1, #fbf4e4);
}

html[data-theme="light"],
html[data-theme="light"] body { background: #f5eee0; color: #231a0e; }

'''


def main():
    files = imported_css(SRC)
    stats = {'decl': 0, 'rules': 0}
    parts = []
    files = [f for f in files if os.path.basename(f) != 'theme-light.css']
    for f in files:
        raw = open(f, encoding='utf-8', errors='ignore').read()
        body = process(raw, stats)
        if body.strip():
            parts.append(f'/* ----- {os.path.relpath(f, SRC)} ----- */\n' + body)
    header = ('/* =====================================================================\n'
              '   QELVARIS LIGHT THEME (auto-generated)\n'
              '   Har rule `html[data-theme="light"]` ke andar hai: dark theme ko kuch nahi hota.\n'
              '   Light tab lagta hai jab <html data-theme="light"> ho (Settings > Appearance).\n'
              f'   Source: {len(files)} imported CSS files, {stats["rules"]} rules, {stats["decl"]} colour overrides.\n'
              '   Dobara banane ke liye: python3 gen_light.py src theme-light.css\n'
              '   ===================================================================== */\n\n')
    open(OUT, 'w', encoding='utf-8').write(header + TOKENS + '/* ===== 2. Hardcoded rang -> light (auto) ===== */\n' + '\n'.join(parts))
    print(len(files), 'css files;', stats['rules'], 'rules;', stats['decl'], 'declarations ->', OUT)
    for f in files:
        print('  ', os.path.relpath(f, SRC))


main()
