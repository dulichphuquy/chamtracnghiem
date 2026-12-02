# Tạo mẫu đề Word có sẵn phiếu ở cuối (mỗi mẫu phiếu 1 file) + file hướng dẫn chèn phiếu.
# Chạy sau node tai_ve.js:  python3 tai_ve.py   (cần python-docx; libreoffice để xuất PDF hướng dẫn)
import json, glob, os, subprocess
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

OUT = 'tai_ve'
RED = RGBColor(0xC0, 0x1E, 0x1E)

def base_doc():
    d = Document()
    s = d.sections[0]
    s.page_width, s.page_height = Cm(21), Cm(29.7)
    s.left_margin = s.right_margin = s.bottom_margin = Cm(1.5); s.top_margin = Cm(1.5)
    s.header_distance = s.footer_distance = Cm(0.8)
    st = d.styles['Normal']; st.font.name = 'Times New Roman'; st.font.size = Pt(13)
    st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Times New Roman')
    st.paragraph_format.space_after = Pt(2); st.paragraph_format.space_before = Pt(0)
    return d

def para(d, text='', bold=False, italic=False, size=None, color=None, align=None, after=None):
    p = d.add_paragraph()
    if text:
        r = p.add_run(text); r.bold = bold; r.italic = italic
        if size: r.font.size = Pt(size)
        if color: r.font.color.rgb = color
    if align is not None: p.alignment = align
    if after is not None: p.paragraph_format.space_after = Pt(after)
    return p

def no_borders(tbl):
    tblPr = tbl._tbl.tblPr; b = OxmlElement('w:tblBorders')
    for e in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        x = OxmlElement('w:' + e); x.set(qn('w:val'), 'nil'); b.append(x)
    tblPr.append(b)

def cell_lines(cell, lines):
    cell.paragraphs[0].text = ''
    for i, (t, b) in enumerate(lines):
        p = cell.paragraphs[0] if i == 0 else cell.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER; r = p.add_run(t); r.bold = b; p.paragraph_format.space_after = Pt(0)

def add_sheet(d, png):
    # phiếu: ảnh rộng 18 cm, nằm cùng dòng (In Line with Text), không tách trang
    p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4); p.paragraph_format.keep_together = True
    p.add_run().add_picture(png, width=Cm(18))
    return p

def word_template(meta, png):
    d = base_doc()
    t = d.add_table(rows=1, cols=2); no_borders(t); t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.columns[0].width = Cm(7.5); t.columns[1].width = Cm(10.5)
    cell_lines(t.cell(0, 0), [('SỞ GD&ĐT ……………', False), ('TRƯỜNG ……………', True)])
    cell_lines(t.cell(0, 1), [('ĐỀ KIỂM TRA ……………', True), ('Môn: …………  Lớp: ……', False), ('Thời gian làm bài: …… phút', False)])
    para(d, 'Mã đề: ……', bold=True, align=WD_ALIGN_PARAGRAPH.RIGHT, after=6)
    para(d, '[Xoá đoạn chữ đỏ này] Dán nội dung đề vào đây, ngay phía trên phiếu. Không đổi lề trang (trái, phải, dưới 1,5 cm). '
         'Phiếu ở cuối đã đặt sẵn rộng 18 cm, kiểu In Line with Text – không kéo giãn, không cắt ảnh. '
         'Nếu phiếu bị đẩy sang trang sau, bớt dòng trống hoặc để phiếu nằm trọn ở đầu trang sau. '
         f'Khi chấm, chọn mẫu: {meta["name"]}.', italic=True, size=11, color=RED, after=6)
    para(d, 'Câu 1. ……………………………………………………………………')
    para(d, 'A. ……        B. ……        C. ……        D. ……', after=8)
    para(d, '------------- HẾT -------------', align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
    add_sheet(d, png)
    fn = f'{OUT}/mau_de_{meta["id"]}.docx'; d.save(fn); return fn

def guide(metas):
    d = base_doc()
    para(d, 'HƯỚNG DẪN CHÈN PHIẾU TRẢ LỜI VÀO CUỐI ĐỀ', bold=True, size=15, align=WD_ALIGN_PARAGRAPH.CENTER, after=2)
    para(d, 'dùng cho app Chấm trắc nghiệm bỏ túi', italic=True, align=WD_ALIGN_PARAGRAPH.CENTER, after=10)
    H = lambda t: para(d, t, bold=True, size=13.5, after=3)
    L = lambda t: d.add_paragraph(t, style='List Number')
    B = lambda t: d.add_paragraph(t, style='List Bullet')
    H('1. Các file tải về (Thiết lập → bước 2 → chọn mẫu phiếu)')
    B('Phiếu in A4 (PDF): một tờ A4 có sẵn 2–4 phiếu, in rồi cắt theo đường nét đứt để phát cho học sinh làm bài riêng.')
    B('Mẫu đề Word có sẵn phiếu (.docx): khung đề, cuối trang đã đặt sẵn phiếu đúng cỡ – chỉ cần dán nội dung đề.')
    B('1 phiếu (ảnh PNG): để tự chèn vào cuối đề Word đang có.')
    H('2. Cách nhanh nhất: dùng mẫu đề Word có sẵn phiếu')
    L('Mở file mau_de_<mẫu>.docx, dán nội dung đề vào chỗ chữ đỏ (xoá chữ đỏ).')
    L('Không đổi lề trang, không kéo giãn hay cắt ảnh phiếu.')
    L('Xem trước khi in (Ctrl + P): phiếu phải nằm trọn trên một trang, thấy đủ 4 ô vuông đen ở 4 góc.')
    H('3. Tự chèn phiếu vào đề Word đang có')
    L('Đặt lề trang: Layout → Margins → Custom Margins: Trái 1,5 cm; Phải 1,5 cm; Dưới 1,5 cm (lề trên tuỳ đề). Vùng chữ rộng 18 cm.')
    L('Đặt con trỏ ở cuối đề (dòng trống riêng) → Insert → Pictures → This Device → chọn file phieu_<mẫu>_1phieu.png.')
    L('Bấm vào ảnh → Picture Format → Size → bấm mũi tên góc nhóm Size: tích Lock aspect ratio, đặt Width = 18 cm (tối thiểu 17 cm).')
    L('Wrap Text → In Line with Text. Không để chữ, khung, số trang đè lên phiếu hay sát 4 ô vuông đen.')
    L('Nếu phiếu bị cắt ngang giữa hai trang: thêm ngắt trang (Ctrl + Enter) ngay trước ảnh để phiếu nằm trọn trang sau.')
    L('Không dùng Crop, không xoay, không đổi màu/độ sáng ảnh; không dán ảnh chụp màn hình phiếu (bị mờ).')
    H('4. Khi in')
    B('In đúng cỡ: Actual size / Scale 100% (không chọn Fit to page / Shrink). Tắt chế độ in tiết kiệm mực, in đen trắng rõ nét.')
    B('Phiếu A4 (PDF) in một mặt; cắt đúng đường nét đứt, không cắt vào 4 ô vuông đen.')
    B('Photo nhiều bản: dùng bản gốc rõ nét, không phóng to/thu nhỏ.')
    H('5. Khi học sinh làm bài và khi chấm')
    B('Tô kín ô bằng bút chì 2B hoặc bút bi/bút mực đậm; sửa thì tẩy sạch. Ghi và tô đủ số thứ tự (STT), mã đề.')
    B('Không gấp, không viết vẽ lên 4 ô vuông đen và vùng ô tô.')
    B('Trong app chọn đúng mẫu phiếu đã in. Chụp phiếu đặt phẳng, đủ sáng, thấy cả 4 ô vuông đen.')
    H('6. Mẫu 6 – Phiếu chuẩn của Bộ (thi TN THPT 2025)')
    B('Tải file phieu_bo25_A4.pdf, in nguyên tờ A4, đúng cỡ 100%; in màu hoặc photo đen trắng đều được. Không thu nhỏ, không cắt mép giấy.')
    B('App tìm phiếu nhờ các vạch đen ở 4 góc, mép phải và mép dưới – không viết, không dán đè lên các vạch này.')
    B('Học sinh tô số thứ tự (STT trong danh sách lớp) vào 6 cột Số báo danh, căn phải: STT 23 → 000023 (hoặc chỉ tô 2 cột cuối). Mã đề tô đủ 3 cột.')
    B('Tô bằng bút chì đen hoặc bút mực xanh/đen; không dùng bút đỏ (app đọc phiếu hồng trên kênh màu đỏ nên nét đỏ sẽ không thấy).')
    B('Khi chụp: đặt phiếu phẳng trên bàn, thấy đủ 4 góc tờ giấy. Phiếu cong/nhăn nhiều app sẽ báo vuốt phẳng rồi chụp lại.')
    H('7. Các mẫu phiếu')
    tb = d.add_table(rows=1, cols=3); tb.style = 'Table Grid'
    for c, t in zip(tb.rows[0].cells, ['Mẫu phiếu', 'Số phiếu/A4', 'Cỡ khi chèn Word']):
        c.text = ''; c.paragraphs[0].add_run(t).bold = True
    for m in metas:
        r = tb.add_row().cells; r[0].text = m['name'].replace(f" ({m['per']} phiếu/A4)", ''); r[1].text = str(m['per'])
        r[2].text = f"rộng 18 cm, cao ≈ {m['hmm'] * 180 / m['wmm'] / 10:.1f} cm".replace('.', ',')
    for row in tb.rows:
        for c, w in zip(row.cells, (9.5, 3, 5.5)): c.width = Cm(w)
    para(d, '', after=4)
    para(d, 'Ví dụ một trang đề có phiếu ở cuối (mẫu 1 – 20 câu):', italic=True, after=2)
    add_sheet(d, f'{OUT}/phieu_tn20_4_1phieu.png')
    fn = f'{OUT}/Huong_dan_chen_phieu_vao_cuoi_de.docx'; d.save(fn); return fn

from PIL import Image
for f in glob.glob(f'{OUT}/phieu_*_1phieu.png'): Image.open(f).convert('L').save(f, optimize=True, dpi=(300, 300))
metas = [json.load(open(f)) for f in sorted(glob.glob(f'{OUT}/phieu_*_1phieu.json'))]
order = ['tn20_4', 'tn40_3', 'p3_2', 'tnds_3', 'tnl_2']; metas.sort(key=lambda m: order.index(m['id']))
for m in metas: print(word_template(m, f'{OUT}/phieu_{m["id"]}_1phieu.png'))
g = guide(metas); print(g)
subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', OUT, g], check=True, capture_output=True)
for f in glob.glob(f'{OUT}/phieu_*_1phieu.json'): os.remove(f)
print('ok')
