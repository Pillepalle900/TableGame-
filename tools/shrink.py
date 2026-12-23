# Stadtbilder als WebP in zwei Größen ablegen: groß für Bildschirme, -s fürs Handy und den ersten Eindruck. Aufruf: python shrink.py <PNG-Ordner> <Ziel>
import glob, os, sys; from PIL import Image
for p in sorted(glob.glob(f'{sys.argv[1]}/d*-?.png')):
    n = os.path.splitext(os.path.basename(p))[0]; I = Image.open(p).convert('RGB'); I.save(f'{sys.argv[2]}/{n}.webp', quality=80, method=6); I.resize((1280, 1280 * I.height // I.width), Image.LANCZOS).save(f'{sys.argv[2]}/{n}-s.webp', quality=78, method=6); print(n, os.path.getsize(f'{sys.argv[2]}/{n}.webp') // 1024, os.path.getsize(f'{sys.argv[2]}/{n}-s.webp') // 1024, 'KB')
