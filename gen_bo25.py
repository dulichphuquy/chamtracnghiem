# Sinh ảnh chụp giả lập phiếu của Bộ (Mẫu 6): python3 gen_bo25.py <ảnh gốc phiếu (raw.png từ PDF)> <thư mục ra> N
# Tô ngẫu nhiên SBD, mã đề, 40 TN, 8 Đ/S, 6 TLN; in màu hồng hoặc photo đen trắng; chụp nghiêng, ánh sáng lệch, có thể cong giấy.
import cv2, numpy as np, json, random, os, sys, subprocess
src, OUT, N = sys.argv[1], sys.argv[2], int(sys.argv[3])
seed = int(os.environ.get('SEED', 1)); random.seed(seed); np.random.seed(seed)
os.makedirs(OUT, exist_ok=True)
T = json.loads(subprocess.check_output(['node', '-e', "require('./templates.js'); process.stdout.write(JSON.stringify(TPL.get('bo25')))"]))
K = 10
raw = cv2.imread(src)
base = cv2.resize(raw, (round(T['W'] * K), round(T['H'] * K)), interpolation=cv2.INTER_AREA)


def fill(img, b, kind='full'):
    x, y, r = b['x'] * K, b['y'] * K, b['r'] * K
    rr = r * random.uniform(0.8, 1.0)
    col = {'full': random.randint(25, 90), 'light': random.randint(120, 150), 'erased': random.randint(185, 210)}[kind]
    ov = img.copy()
    cv2.ellipse(ov, (int(x + random.uniform(-2, 2)), int(y + random.uniform(-2, 2))), (int(rr), int(rr * random.uniform(.85, 1))), random.randint(0, 180), 0, 360, (col, col, col), -1)
    m = (ov != img).any(axis=2)
    img[m] = np.clip(ov[m].astype(int) + np.random.randint(-12, 12, (m.sum(), 1)), 0, 255)


def fill_sheet(s):
    tr = {'p1': [], 'p2': [], 'p3': [], 'doubt': []}
    sbd = os.environ.get('SBD') or '%06d' % random.randint(0, 999999); tr['sbd'] = sbd
    for k, ch in enumerate(sbd): fill(s, T['sbd'][k][int(ch)])
    ma = int(os.environ.get('MA') or random.choice([101, 102, 203, 304, 415, 512])); tr['ma'] = ma
    for k, ch in enumerate('%03d' % ma): fill(s, T['ma'][k][int(ch)])
    for i, q in enumerate(T['p1']):
        r = random.random()
        if r < 0.86: j = random.randint(0, 3); fill(s, q[j]); tr['p1'].append(j)
        elif r < 0.9: j = random.randint(0, 3); fill(s, q[j], 'light'); tr['p1'].append(j); tr['doubt'].append('p1_%d' % i)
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
        v = random.choice(['%d' % random.randint(0, 9999), '%d' % random.randint(0, 99), '-%d' % random.randint(1, 99), '%d,%d' % (random.randint(0, 9), random.randint(0, 99)), '-%d,%d' % (random.randint(0, 9), random.randint(0, 9)), '0,%d' % random.randint(1, 99), ''])
        v = v[:4].rstrip(',')
        ok = all(('−' if ch == '-' else ch) in [b['l'] for b in q[j]] for j, ch in enumerate(v))
        if not ok: v = ''
        for j, ch in enumerate(v): sym = '−' if ch == '-' else ch; fill(s, [b for b in q[j] if b['l'] == sym][0])
        tr['p3'].append(v)
    return tr


def make(idx, opt):
    s = base.copy()
    if opt.get('bw'):  # photo đen trắng: hồng → xám
        g = cv2.cvtColor(s, cv2.COLOR_BGR2GRAY); g = np.clip((g.astype(int) - 40) * 1.25, 0, 255).astype(np.uint8); s = cv2.cvtColor(g, cv2.COLOR_GRAY2BGR)
    tr = fill_sheet(s)
    SH, SW = s.shape[:2]
    pad = 300; page = np.full((SH + 2 * pad, SW + 2 * pad, 3), opt.get('desk', 70), np.uint8); page[pad:pad + SH, pad:pad + SW] = s
    if opt.get('curl'):  # giấy cong: dịch dọc theo hình sin ngang trang
        A = opt['curl'] * SH; ys, xs = np.mgrid[0:page.shape[0], 0:page.shape[1]].astype(np.float32)
        page = cv2.remap(page, xs, ys + A * np.sin(np.pi * (xs - pad) / SW).astype(np.float32), cv2.INTER_LINEAR, borderValue=(70, 70, 70))
    m = opt.get('margin', random.uniform(0.03, 0.12))
    FW, FH = opt.get('frame', (1440, 1920))
    x0, x1, y0, y1 = pad - SW * m, pad + SW * (1 + m), pad - SH * m, pad + SH * (1 + m)
    cx, cy, ww, hh = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
    if ww / hh > FW / FH: hh = ww * FH / FW
    else: ww = hh * FW / FH
    srcp = np.float32([[cx - ww / 2, cy - hh / 2], [cx + ww / 2, cy - hh / 2], [cx + ww / 2, cy + hh / 2], [cx - ww / 2, cy + hh / 2]])
    j = opt.get('jitter', 0.06)
    dst = np.float32([[random.uniform(0, j) * FW, random.uniform(0, j) * FH], [FW - random.uniform(0, j) * FW, random.uniform(0, j) * FH], [FW - random.uniform(0, j) * FW, FH - random.uniform(0, j) * FH], [random.uniform(0, j) * FW, FH - random.uniform(0, j) * FH]])
    img = cv2.warpPerspective(page, cv2.getPerspectiveTransform(srcp, dst), (FW, FH), borderValue=(70, 70, 70)).astype(np.float32)
    if opt.get('rot180'): img = cv2.rotate(img, cv2.ROTATE_180)
    if opt.get('rot90'): img = cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE)
    h, w = img.shape[:2]
    img = img * (np.linspace(random.uniform(.7, 1), random.uniform(.85, 1.05), w)[None, :] * np.linspace(random.uniform(.8, 1), 1, h)[:, None])[:, :, None]
    img = img * np.array([random.uniform(.9, 1), 1, random.uniform(1, 1.08)])[None, None, :]  # ánh sáng vàng/xanh nhẹ
    img = cv2.GaussianBlur(img, (0, 0), opt.get('blur', random.uniform(0.6, 1.4)))
    img = np.clip(img + np.random.normal(0, 4, img.shape), 0, 255).astype(np.uint8)
    name = f'{OUT}/bo25_{idx:03d}'
    cv2.imwrite(name + '.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 85])
    json.dump({'w': w, 'h': h, 'tpl': 'bo25', **tr, 'opt': opt}, open(name + '.json', 'w'))


opts = [{'curl': float(os.environ['CURL']), 'bw': i % 2 == 1} for i in range(4)] if os.environ.get('CURL') else [{}] * 4 + [{'bw': True}] * 3 + [{'rot180': True}, {'rot90': True, 'frame': (1920, 1440)}, {'frame': (1080, 1440)}, {'curl': 0.004}, {'curl': 0.004, 'bw': True}, {'margin': 0.3}]
for i in range(N): make(i, dict(opts[i % len(opts)]))
print('bo25', N)
