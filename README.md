# chamtracnghiem

App chấm phiếu trắc nghiệm bằng camera điện thoại (một file `index.html`, đưa lên GitHub Pages).

## Ra bản mới
1. Sửa `version.json`: tăng `version` (vd 2.0.0 → 2.0.1), ghi ngày và các dòng `notes` (nội dung thay đổi, hiện cho giáo viên).
2. `python3 build.py` → tạo lại `index.html`.
3. Commit cả `index.html` và `version.json`, gộp vào `main`.

App đang mở sẽ đọc `version.json` mỗi lần mở/quay lại app; thấy số phiên bản lớn hơn thì hiện thông báo kèm nội dung thay đổi và nút "Cập nhật ngay".
