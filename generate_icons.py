import struct, zlib, os

def create_png(w, h, px):
    def chunk(t, d):
        c = t + d
        return struct.pack('>I', len(d)) + c + struct.pack('>I', zlib.crc32(c) & 0xFFFFFFFF)
    raw = b''
    for y in range(h):
        raw += b'\x00'
        for x in range(w):
            i = (y * w + x) * 4
            raw += bytes(px[i:i+4])
    hdr = b'\x89PNG\r\n\x1a\n'
    ihdr = chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
    idat = chunk(b'IDAT', zlib.compress(raw))
    iend = chunk(b'IEND', b'')
    return hdr + ihdr + idat + iend

def draw(s):
    px = [0] * (s * s * 4)

    def sp(x, y, r, g, b, a=255):
        if 0 <= x < s and 0 <= y < s:
            i = (y * s + x) * 4
            px[i] = r
            px[i+1] = g
            px[i+2] = b
            px[i+3] = a

    def fr(x1, y1, x2, y2, r, g, b):
        for yy in range(max(0, y1), min(s, y2)):
            for xx in range(max(0, x1), min(s, x2)):
                sp(xx, yy, r, g, b)

    # Dark background
    fr(0, 0, s, s, 30, 30, 46)

    # Color bars representing ANSI colors
    bw = max(2, s * 2 // 3)
    bh = max(1, s // 6)
    gap = max(1, s // 12)
    colors = [(204, 0, 0), (78, 154, 6), (52, 101, 164), (196, 160, 0)]
    total_h = len(colors) * (bh + gap) - gap
    sy = (s - total_h) // 2
    bx = (s - bw) // 2
    for i, (cr, cg, cb) in enumerate(colors):
        by = sy + i * (bh + gap)
        fr(bx, by, bx + bw, by + bh, cr, cg, cb)

    return px

base = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'icons')
os.makedirs(base, exist_ok=True)
for sz in [16, 48, 128]:
    p = draw(sz)
    d = create_png(sz, sz, p)
    path = os.path.join(base, 'icon{}.png'.format(sz))
    with open(path, 'wb') as f:
        f.write(d)
    print('Created icon{}.png ({} bytes)'.format(sz, len(d)))

print('Done!')
