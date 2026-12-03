# chamtracnghiem

App chấm phiếu trắc nghiệm bằng camera điện thoại (một file `index.html`, đưa lên GitHub Pages).

## Ra bản mới
1. Sửa `version.json`: tăng `version` (vd 2.0.0 → 2.0.1), ghi ngày và các dòng `notes` (nội dung thay đổi, hiện cho giáo viên).
2. `python3 build.py` → tạo lại `index.html`.
3. Commit cả `index.html` và `version.json`, gộp vào `main`.

App đang mở sẽ đọc `version.json` mỗi lần mở/quay lại app; thấy số phiên bản lớn hơn thì hiện thông báo kèm nội dung thay đổi và nút "Cập nhật ngay".

## Ra bản PHÁT HÀNH đã xáo mã (bảo vệ bản quyền)
Mã gốc dễ đọc (`core.js`, `templates.js`, `app.js`, `sync.js`, `index.src.html`) KHÔNG đưa lên
kho công khai. Bản đưa lên Pages được xáo mã (đổi tên biến + giấu chuỗi) nhưng CHẠY Y HỆT:

```
npm install javascript-obfuscator@4.1.1   # một lần
node build_release.js                      # tạo dist/: index.html, sw.js, version.json + tài nguyên
```

`dist/` là bản để đưa lên kho công khai / GitHub Pages. Đã kiểm thử: `node test_app.js "$(pwd)/dist/index.html" <thư mục ảnh>` cho kết quả giống hệt bản gốc (0 lỗi), và lõi đọc phiếu vẫn chạy trong Web Worker (camera không khựng).

> Lưu ý: không bật `controlFlowFlattening`/`deadCodeInjection` (làm chậm vòng lặp xử lý ảnh). Core/templates dùng tiền tố định danh riêng (`c0`/`t0`) để Worker ghép chung không bị trùng tên hàm giải chuỗi.
