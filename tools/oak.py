# Nahtlos kachelbare Eichendielen (acht Dielen breit) als WebP. Aufruf: python oak.py <Ziel.webp>
import sys, numpy as np; from PIL import Image
N, K = 1536, 8; g = np.random.default_rng(12); w = N // K
def fbm(nx, ny, oct, W, H):
    out = np.zeros((H, W)); a = 1.
    for o in range(oct): f = 2 ** o; out += a * np.asarray(Image.fromarray((lambda s: np.pad(s, 2, mode='wrap'))(g.random((ny * f, nx * f))).astype(np.float32)).resize((W * (nx * f + 4) // (nx * f), H * (ny * f + 4) // (ny * f)), Image.BICUBIC))[H * 2 // (ny * f):, W * 2 // (nx * f):][:H, :W]; a *= .55
    return (out - out.min()) / np.ptp(out)
img = np.zeros((N, N, 3)); a, b, c = [np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]) for h in ('8f7455', 'c3a681', 'd8c09d')]
for p in range(K):
    y = np.arange(N)[:, None] / N; x = np.linspace(-1, 1, w)[None, :]; big = fbm(2, 3, 3, w, N); fine = fbm(24, 6, 3, w, N); pore = fbm(48, 24, 2, w, N); c0 = g.uniform(-.7, .7)
    ring = np.sqrt((x - c0) ** 2 * 6 + (.35 * np.sin(2 * np.pi * (y + g.random())) + .5) ** 2 * 2.2) * 9 + big * 5; grain = (.5 + .5 * np.sin(ring * 2.6)) ** 1.5 * .38 + fine * .5 + big * .3; grain = np.clip(grain + g.uniform(-.14, .16), 0, 1.2)[..., None]
    q = np.where(grain < .5, a + (b - a) * grain * 2, b + (c - b) * (grain - .5) * 2); q *= 1 - .22 * (pore[..., None] > .72) * (fine[..., None] < .55); cut = int(g.integers(0, N)); joint = np.abs((np.arange(N) - cut + N // 2) % N - N // 2); q *= g.uniform(.93, 1.05)
    alt = g.uniform(.9, 1.08); q[np.arange(N) < cut] *= alt; edge = np.minimum(np.arange(w), np.arange(w)[::-1]); m = np.minimum(np.clip(edge / 3., .25, 1)[None, :], np.clip(joint / 3., .25, 1)[:, None])[..., None]; img[:, p * w:(p + 1) * w] = q * (.35 + .65 * m)
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(sys.argv[1], quality=82, method=6)
