# Sinh ảnh giả lập chụp phiếu bằng điện thoại để kiểm thử lõi nhận dạng
import cv2, numpy as np, json, random, os, sys
random.seed(int(os.environ.get("SEED",7))); np.random.seed(int(os.environ.get("SEED",7)))
OUT = sys.argv[1] if len(sys.argv) > 1 else 'tests'
os.makedirs(OUT, exist_ok=True)
sheet = cv2.imread(os.environ.get('SHEET', 'phieu20_cu.png'), 0)
SH, SW = sheet.shape
R = 21
cp = (1947 - 120 - 70) / 20
Q = [[(190 + cp * (i + .5), 484 + 78 * j) for j in range(4)] for i in range(20)]
STT = [[(430 + 62 * c, 250 + 70 * k) for c in range(10)] for k in range(2)]
MA = [(1145 + 116 * i, 260) for i in range(4)]


def fill(img, x, y, kind):
    # kind: 'full' | 'light' | 'erased' | 'partial'
    rr = R * random.uniform(0.85, 1.05)
    ov = img.copy()
    col = {'full': random.randint(25, 80), 'light': random.randint(140, 175), 'erased': random.randint(175, 205), 'partial': random.randint(30, 70)}[kind]
    if kind == 'partial':
        cv2.ellipse(ov, (int(x), int(y)), (int(rr * .8), int(rr * .5)), random.randint(0, 180), 0, 360, col, -1)
    else:
        cv2.ellipse(ov, (int(x + random.uniform(-2, 2)), int(y + random.uniform(-2, 2))), (int(rr), int(rr * random.uniform(.85, 1))), random.randint(0, 180), 0, 360, col, -1)
    noise = np.random.randint(-15, 15, img.shape)
    m = ov != img
    img[m] = np.clip(ov[m].astype(int) + noise[m], 0, 255)


def make(idx, opt):
    s = sheet.copy()
    truth = {'ans': [], 'stt': None, 'ma': None, 'doubt': []}
    stt = opt.get('stt', random.randint(1, 45))
    truth['stt'] = stt
    tens, units = divmod(stt, 10)
    if tens or opt.get('tens0'):
        fill(s, *STT[0][tens], 'full')
    fill(s, *STT[1][units], 'full')
    mi = opt.get('ma', random.randint(0, 3))
    if mi is not None:
        fill(s, *MA[mi], 'full'); truth['ma'] = [101, 102, 103, 104][mi]
    for i in range(20):
        r = random.random()
        kind = opt.get('force', {}).get(i)
        if kind is None:
            kind = 'one' if r < 0.88 else ('blank' if r < 0.94 else ('multi' if r < 0.97 else 'one_erased'))
        if kind == 'one':
            j = random.randint(0, 3); fill(s, *Q[i][j], 'full'); truth['ans'].append('ABCD'[j])
        elif kind == 'blank':
            truth['ans'].append('')
        elif kind == 'multi':
            js = random.sample(range(4), 2); [fill(s, *Q[i][j], 'full') for j in js]; truth['ans'].append('*')
        elif kind == 'one_erased':  # tô 1 ô + 1 ô tẩy chưa sạch -> chấp nhận ok hoặc doubt
            js = random.sample(range(4), 2); fill(s, *Q[i][js[0]], 'full'); fill(s, *Q[i][js[1]], 'erased'); truth['ans'].append('ABCD'[js[0]]); truth['doubt'].append(i)
        elif kind == 'light':
            j = random.randint(0, 3); fill(s, *Q[i][j], 'light'); truth['ans'].append('?' + 'ABCD'[j]); truth['doubt'].append(i)
    # đặt phiếu vào trang A4 (phần dưới trang 2) có chữ phía trên
    page = np.full((3508, 2480), 255, np.uint8)
    for k in range(40):
        y = 150 + k * 60
        txt = ''.join(random.choice('abcdefghij klmnopqrstuvwxyz ') for _ in range(random.randint(30, 70)))
        cv2.putText(page, txt, (236, y), cv2.FONT_HERSHEY_SIMPLEX, 1.3, 0, 2)
    ox, oy = 236, 3508 - 180 - SH
    page[oy:oy + SH, ox:ox + SW] = s
    # vùng camera nhìn thấy: quanh phiếu (có thể cả trang)
    zoom = opt.get('zoom', random.uniform(0.0, 1.0))
    x0 = ox - 100 - zoom * 150; y0 = oy - 150 - zoom * 900; x1 = ox + SW + 100 + zoom * 150; y1 = oy + SH + 120
    FW, FH = opt.get('frame', (1920, 1440))
    # giữ đúng tỉ lệ khung hình như camera thật
    cxr, cyr = (x0 + x1) / 2, (y0 + y1) / 2; ww, hh = x1 - x0, y1 - y0
    if ww / hh > FW / FH: hh = ww * FH / FW
    else: ww = hh * FW / FH
    x0, x1, y0, y1 = cxr - ww / 2, cxr + ww / 2, cyr - hh / 2, cyr + hh / 2
    src = np.float32([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])
    j = opt.get('jitter', 0.06)
    dst = np.float32([[random.uniform(0, j) * FW, random.uniform(0, j) * FH], [FW - random.uniform(0, j) * FW, random.uniform(0, j) * FH],
                      [FW - random.uniform(0, j) * FW, FH - random.uniform(0, j) * FH], [random.uniform(0, j) * FW, FH - random.uniform(0, j) * FH]])
    Hm = cv2.getPerspectiveTransform(src, dst)
    img = cv2.warpPerspective(page, Hm, (FW, FH), borderValue=90)
    if opt.get('rot180'): img = cv2.rotate(img, cv2.ROTATE_180)
    if opt.get('rot90'): img = cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE)
    h, w = img.shape
    # ánh sáng không đều + bóng
    gx = np.linspace(opt.get('light0', random.uniform(.6, 1)), opt.get('light1', random.uniform(.75, 1.05)), w)[None, :]
    gy = np.linspace(random.uniform(.8, 1), random.uniform(.8, 1.05), h)[:, None]
    img = np.clip(img * gx * gy, 0, 255)
    if opt.get('shadow'):
        cv2.circle(img, (int(w * .3), int(h * .6)), int(w * .25), 0.55, -1) if False else None
        mask = np.ones_like(img); cv2.ellipse(mask, (int(w * .35), int(h * .55)), (int(w * .3), int(h * .25)), 20, 0, 360, 0.6, -1)
        img = img * cv2.GaussianBlur(mask, (151, 151), 0)
    img = cv2.GaussianBlur(img.astype(np.float32), (0, 0), opt.get('blur', random.uniform(0.5, 1.6)))
    img = np.clip(img + np.random.normal(0, opt.get('noise', 4), img.shape), 0, 255).astype(np.uint8)
    ok, enc = cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 80]); img = cv2.imdecode(enc, 0)
    name = f'{OUT}/t{idx:03d}'
    cv2.imwrite(name + '.jpg', img)
    img.tofile(name + '.gray'); json.dump({'w': img.shape[1], 'h': img.shape[0], **truth, 'opt': {k: v for k, v in opt.items() if k != 'force'}}, open(name + '.json', 'w'))


cases = []
for i in range(30): cases.append({})
cases += [{'rot180': True} for _ in range(5)]
cases += [{'rot90': True} for _ in range(3)]
cases += [{'shadow': True} for _ in range(4)]
cases += [{'light0': .45, 'light1': .7} for _ in range(3)]
cases += [{'blur': 2.2} for _ in range(3)]
cases += [{'stt': random.randint(1, 9)} for _ in range(4)]
cases += [{'stt': 5, 'tens0': True}]
cases += [{'ma': None}]
cases += [{'force': {3: 'light', 11: 'light'}}, {'force': {5: 'one_erased'}}]
cases += [{'jitter': 0.14} for _ in range(4)]
cases += [{'zoom': 1.0, 'frame': (1080, 1920)} for _ in range(3)]
if os.environ.get('HARD'):
    cases = [{'frame': (1280, 960), 'blur': random.uniform(1, 2.5), 'noise': 8, 'jitter': 0.12, 'zoom': random.uniform(0, 1), 'rot180': random.random() < .3, 'shadow': random.random() < .4} for _ in range(40)]
    cases += [{'frame': (720, 1280), 'zoom': 1.0, 'blur': 1.2, 'noise': 6} for _ in range(10)]
for i, c in enumerate(cases): make(i, c)
print(len(cases), 'ảnh')
