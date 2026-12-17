"""Minimal QR Code encoder (byte mode, error correction M, versions 1-6, single-block only for v1-v5... see VER).
Writes an SVG for the landing page. Run: python3 scripts/qr.py URL OUT.svg
Follows the QR spec (ISO/IEC 18004) as implemented in Nayuki's qrcodegen."""
import sys

# version: (total codewords, ecc codewords per block, number of blocks) for ECC level M
VER = {1: (26, 10, 1), 2: (44, 16, 1), 3: (70, 26, 1), 4: (100, 18, 2), 5: (134, 24, 2)}
ALIGN = {1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30]}

def gf_mul(x, y):
    z = 0
    for i in range(7, -1, -1):
        z = (z << 1) ^ ((z >> 7) * 0x11D)
        z ^= ((y >> i) & 1) * x
    return z & 0xFF

def rs_divisor(degree):
    res = [0] * (degree - 1) + [1]
    root = 1
    for _ in range(degree):
        for j in range(degree):
            res[j] = gf_mul(res[j], root)
            if j + 1 < degree:
                res[j] ^= res[j + 1]
        root = gf_mul(root, 0x02)
    return res

def rs_remainder(data, div):
    res = [0] * len(div)
    for b in data:
        factor = b ^ res.pop(0)
        res.append(0)
        for i, coef in enumerate(div):
            res[i] ^= gf_mul(coef, factor)
    return res

def encode(text):
    data = text.encode('utf-8')
    for ver, (total, ecc_per, nblocks) in VER.items():
        cap = total - ecc_per * nblocks
        if 4 + 8 + len(data) * 8 <= cap * 8:
            break
    else:
        raise ValueError('text too long')
    size = ver * 4 + 17
    # data bits
    bits = [0, 1, 0, 0] + [(len(data) >> i) & 1 for i in range(7, -1, -1)]
    for b in data:
        bits += [(b >> i) & 1 for i in range(7, -1, -1)]
    cap_bits = cap * 8
    bits += [0] * min(4, cap_bits - len(bits))
    bits += [0] * ((-len(bits)) % 8)
    cw = [int(''.join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    pad = [0xEC, 0x11]
    i = 0
    while len(cw) < cap:
        cw.append(pad[i % 2]); i += 1
    # blocks (all equal length for the versions above at level M)
    blen = cap // nblocks
    blocks = [cw[k * blen:(k + 1) * blen] for k in range(nblocks)]
    div = rs_divisor(ecc_per)
    eccs = [rs_remainder(b, div) for b in blocks]
    final = []
    for j in range(blen):
        for b in blocks: final.append(b[j])
    for j in range(ecc_per):
        for e in eccs: final.append(e[j])

    mod = [[False] * size for _ in range(size)]
    fn = [[False] * size for _ in range(size)]
    def setf(x, y, v): mod[y][x] = v; fn[y][x] = True
    for k in range(size):
        setf(6, k, k % 2 == 0); setf(k, 6, k % 2 == 0)
    def finder(cx, cy):
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                x, y = cx + dx, cy + dy
                if 0 <= x < size and 0 <= y < size:
                    d = max(abs(dx), abs(dy))
                    setf(x, y, d not in (2, 4))
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4)
    al = ALIGN[ver]
    for a in al:
        for b in al:
            if (a == 6 and b == 6) or (a == 6 and b == al[-1]) or (a == al[-1] and b == 6):
                continue
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    setf(a + dx, b + dy, max(abs(dx), abs(dy)) != 1)
    def draw_format(mask):
        d = (0 << 3) | mask  # ECC M = 0b00
        rem = d
        for _ in range(10):
            rem = (rem << 1) ^ ((rem >> 9) * 0x537)
        f = ((d << 10) | rem) ^ 0x5412
        g = lambda i: ((f >> i) & 1) == 1
        for i in range(0, 6): setf(8, i, g(i))
        setf(8, 7, g(6)); setf(8, 8, g(7)); setf(7, 8, g(8))
        for i in range(9, 15): setf(14 - i, 8, g(i))
        for i in range(0, 8): setf(size - 1 - i, 8, g(i))
        for i in range(8, 15): setf(8, size - 15 + i, g(i))
        setf(8, size - 8, True)
    draw_format(0)
    # data placement
    allbits = []
    for b in final:
        allbits += [(b >> i) & 1 for i in range(7, -1, -1)]
    i = 0
    right = size - 1
    while right >= 1:
        if right == 6: right = 5
        for vert in range(size):
            for j in range(2):
                x = right - j
                upward = ((right + 1) & 2) == 0
                y = size - 1 - vert if upward else vert
                if not fn[y][x] and i < len(allbits):
                    mod[y][x] = allbits[i] == 1; i += 1
        right -= 2
    masks = [lambda x, y: (x + y) % 2 == 0, lambda x, y: y % 2 == 0, lambda x, y: x % 3 == 0,
             lambda x, y: (x + y) % 3 == 0, lambda x, y: (x // 3 + y // 2) % 2 == 0,
             lambda x, y: x * y % 2 + x * y % 3 == 0, lambda x, y: (x * y % 2 + x * y % 3) % 2 == 0,
             lambda x, y: ((x + y) % 2 + x * y % 3) % 2 == 0]
    def apply(m):
        for y in range(size):
            for x in range(size):
                if not fn[y][x] and masks[m](x, y): mod[y][x] = not mod[y][x]
    def penalty():
        p = 0
        for rows in (mod, [list(c) for c in zip(*mod)]):
            for row in rows:
                run, col = 1, row[0]
                for k in range(1, size):
                    if row[k] == col:
                        run += 1
                    else:
                        if run >= 5: p += run - 2
                        run, col = 1, row[k]
                if run >= 5: p += run - 2
                s = ''.join('1' if v else '0' for v in row)
                p += 40 * (s.count('10111010000') + s.count('00001011101'))
        for y in range(size - 1):
            for x in range(size - 1):
                c = mod[y][x]
                if c == mod[y][x + 1] == mod[y + 1][x] == mod[y + 1][x + 1]: p += 3
        dark = sum(v for row in mod for v in row)
        p += (abs(dark * 20 - size * size * 10) // (size * size)) * 10
        return p
    best = None
    for m in range(8):
        apply(m); draw_format(m)
        sc = penalty()
        if best is None or sc < best[0]: best = (sc, m)
        apply(m)
    apply(best[1]); draw_format(best[1])
    return mod

def svg(mod, dark='#000', light='#fff', border=4):
    n = len(mod)
    parts = [f'M{x + border},{y + border}h1v1h-1z' for y in range(n) for x in range(n) if mod[y][x]]
    s = n + 2 * border
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s} {s}" shape-rendering="crispEdges">'
            f'<rect width="{s}" height="{s}" fill="{light}"/><path d="{"".join(parts)}" fill="{dark}"/></svg>')

if __name__ == '__main__':
    url, out = sys.argv[1], sys.argv[2]
    open(out, 'w').write(svg(encode(url)))
    print('wrote', out)
