# Sinh ảnh giả lập cho các mẫu phiếu mới (tô ngẫu nhiên, chụp nghiêng, có/không cắt rời)
import cv2, numpy as np, json, random, os, sys
tid, OUT, N = sys.argv[1], sys.argv[2], int(sys.argv[3])
seed = int(os.environ.get('SEED', 1)); random.seed(seed); np.random.seed(seed)
os.makedirs(OUT, exist_ok=True)
K = 10  # px/mm
T = json.load(open(f'tpl/{tid}.json'))
base = cv2.imread(f'tpl/{tid}.png', 0)
SH, SW = base.shape


def fill(img, b, kind='full'):
    x, y, r = b['x'] * K, b['y'] * K, b['r'] * K
    rr = r * random.uniform(0.85, 1.05)
    col = {'full': random.randint(25, 85), 'light': random.randint(140, 170), 'erased': random.randint(178, 205)}[kind]
    ov = img.copy()
    cv2.ellipse(ov, (int(x + random.uniform(-1.5, 1.5)), int(y + random.uniform(-1.5, 1.5))), (int(rr), int(rr * random.uniform(.85, 1))), random.randint(0, 180), 0, 360, col, -1)
    m = ov != img
    img[m] = np.clip(ov[m].astype(int) + np.random.randint(-15, 15, img.shape)[m], 0, 255)


def fill_sheet(s, opt):
    tr = {'p1': [], 'p2': [], 'p3': [], 'doubt': []}
    stt = random.randint(1, 45); tr['stt'] = stt
    if stt >= 10 or random.random() < 0.3: fill(s, T['stt'][0][stt // 10])
    fill(s, T['stt'][1][stt % 10])
    def num(cols, v):  # tô số v theo cột; đôi khi bỏ trống các số 0 bên trái (vẫn hợp lệ)
        ds = str(v).zfill(len(cols)); skip = random.random() < 0.2
        for k, ch in enumerate(ds):
            if skip and ch == '0' and all(c == '0' for c in ds[:k + 1]): continue
            fill(s, cols[k][int(ch)])
    tr['ma'] = random.choice([random.randint(1, 999), random.choice([101, 102, 103, 104, 201, 305, 12, 7])]); num(T['ma'], tr['ma'])
    tr['lop'] = random.randint(1, 99); num(T['lop'], tr['lop'])
    for i, q in enumerate(T['p1']):
        r = random.random()
        if r < 0.9: j = random.randint(0, 3); fill(s, q[j]); tr['p1'].append(j)
        elif r < 0.95: tr['p1'].append(-1)
        elif r < 0.98: js = random.sample(range(4), 2); [fill(s, q[j]) for j in js]; tr['p1'].append(-2)
        else: js = random.sample(range(4), 2); fill(s, q[js[0]]); fill(s, q[js[1]], 'erased'); tr['p1'].append(js[0]); tr['doubt'].append('p1_%d' % i)
    for q in T['p2']:
        row = []
        for it in q:
            j = random.randint(0, 1) if random.random() < 0.95 else -1
            if j >= 0: fill(s, it[j])
            row.append(j)
        tr['p2'].append(row)
    for q in T['p3']:
        if random.random() < 0.1: tr['p3'].append(''); continue
        v = random.choice([str(random.randint(0, 9999)), str(random.randint(0, 99)), '-' + str(random.randint(1, 99)), '%d,%d' % (random.randint(0, 9), random.randint(0, 99)), '-%d,%d' % (random.randint(0, 9), random.randint(0, 9)), '0,%d' % random.randint(1, 99)])
        chars = list(v)
        if len(chars) > 4: v = v[:4]; chars = list(v)
        if v.endswith(','): v = v[:-1]; chars = list(v)
        # đặt ký tự vào cột hợp lệ
        ok = True
        for j, ch in enumerate(chars):
            col = q[j]
            labs = [b['l'] for b in col]
            sym = '−' if ch == '-' else ch
            if sym not in labs: ok = False; break
        if not ok: tr['p3'].append(''); continue
        for j, ch in enumerate(chars):
            sym = '−' if ch == '-' else ch
            fill(s, [b for b in q[j] if b['l'] == sym][0])
        tr['p3'].append(v)
    return tr


def make(idx, opt):
    per = round(297 / T['H'])
    page = np.full((2970, 2100), 255, np.uint8)
    target = random.randint(0, per - 1)
    truth = None
    for k in range(per):
        s = base.copy()
        tr = fill_sheet(s, opt)
        y0 = int(k * SH)
        page[y0:y0 + SH, 0:SW] = s[:min(SH, 2970 - y0)]
        if k: cv2.line(page, (0, y0), (2100, y0), 160, 2)
        if k == target: truth = tr
    if opt.get('cut'):  # đã cắt rời: chỉ còn tờ đích trên nền bàn
        y0 = target * SH
        desk = np.full_like(page, opt.get('desk', 70)); desk[y0:y0 + SH] = page[y0:y0 + SH]; page = desk
    y0 = target * SH
    m = opt.get('margin', random.uniform(0.04, 0.25))
    x0, x1 = -SW * m, SW * (1 + m); ya, yb = y0 - SH * m * 1.5, y0 + SH * (1 + m * 1.5)
    FW, FH = opt.get('frame', (1920, 1440))
    cx, cy, ww, hh = (x0 + x1) / 2, (ya + yb) / 2, x1 - x0, yb - ya
    if ww / hh > FW / FH: hh = ww * FH / FW
    else: ww = hh * FW / FH
    src = np.float32([[cx - ww / 2, cy - hh / 2], [cx + ww / 2, cy - hh / 2], [cx + ww / 2, cy + hh / 2], [cx - ww / 2, cy + hh / 2]])
    j = opt.get('jitter', 0.07)
    dst = np.float32([[random.uniform(0, j) * FW, random.uniform(0, j) * FH], [FW - random.uniform(0, j) * FW, random.uniform(0, j) * FH], [FW - random.uniform(0, j) * FW, FH - random.uniform(0, j) * FH], [random.uniform(0, j) * FW, FH - random.uniform(0, j) * FH]])
    img = cv2.warpPerspective(page, cv2.getPerspectiveTransform(src, dst), (FW, FH), borderValue=80)
    if opt.get('rot180'): img = cv2.rotate(img, cv2.ROTATE_180)
    if opt.get('rot90'): img = cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE)
    h, w = img.shape
    img = img * np.linspace(random.uniform(.65, 1), random.uniform(.8, 1.05), w)[None, :] * np.linspace(random.uniform(.8, 1), 1, h)[:, None]
    if opt.get('shadow'):
        mask = np.ones_like(img); cv2.ellipse(mask, (int(w * .4), int(h * .5)), (int(w * .3), int(h * .25)), 20, 0, 360, 0.6, -1)
        img = img * cv2.GaussianBlur(mask, (151, 151), 0)
    img = cv2.GaussianBlur(img.astype(np.float32), (0, 0), opt.get('blur', random.uniform(0.6, 1.5)))
    img = np.clip(img + np.random.normal(0, 4, img.shape), 0, 255).astype(np.uint8)
    ok, enc = cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 82]); img = cv2.imdecode(enc, 0)
    name = f'{OUT}/{tid}_{idx:03d}'
    cv2.imwrite(name + '.jpg', img); img.tofile(name + '.gray')
    json.dump({'w': w, 'h': h, 'tpl': tid, **truth, 'opt': opt}, open(name + '.json', 'w'))


opts = [{'cut': True}] * 6 + [{}] * 6 + [{'cut': True, 'rot180': True}] * 2 + [{'rot90': True, 'cut': True}] + [{'shadow': True, 'cut': True}] * 2 + [{'frame': (1280, 960), 'cut': True}] * 2 + [{'margin': 0.5}]
for i in range(N): make(i, dict(opts[i % len(opts)]))
print(tid, N)
