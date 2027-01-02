  // ================= HƯỚNG DẪN RIÊNG TỪNG TRANG (nút ❓ Hướng dẫn) =================
  // Mỗi trang một hướng dẫn; mỗi mục là một khối thu gọn – giáo viên bí chỗ nào mở đúng mục đó.
  const HELP = {
    tSet: { t: 'Hướng dẫn trang Thiết lập', s: [
      ['dot', 'Các bước chuẩn bị một bài kiểm tra', `<ol>
        <li>Ở <b>📋 Đợt chấm</b> bấm <b>＋ Tạo đợt chấm mới</b>. Mỗi bài kiểm tra là một đợt (VD "KT 15 phút lần 2").</li>
        <li>Đặt tên, chọn <b>mẫu phiếu</b> đúng với phiếu đã phát cho học sinh, nhập <b>điểm từng phần</b>.</li>
        <li>Nhập <b>đáp án</b> cho từng mã đề, rồi bấm <b>✔ Lưu đợt</b>.</li>
        <li>App tự mở <b>👥 Lớp &amp; danh sách</b>: tick các lớp làm bài này, bấm <b>→ Bắt đầu chấm</b>.</li></ol>`],
      ['dot', 'Đợt chấm: Chưa chấm, Đang chấm, Chấm xong', `<ul>
        <li><b>Chưa chấm</b>: đợt đã tạo, chưa có bài nào. <b>Đang chấm</b>: đã có bài. Có thể mở nhiều đợt cùng lúc (VD khối 10 và khối 11 khác đề).</li>
        <li>Mỗi đợt có nút <b>✏ Sửa</b> (tên, điểm, đáp án), <b>🗑 Xoá</b> và <b>✓ Chấm xong đợt</b>.</li>
        <li>Chấm đủ các lớp đã tick, app hỏi "Chấm xong đợt?". Đợt chấm xong chuyển sang trang <b>Lịch sử</b>, vẫn mở lại được.</li></ul>`],
      ['dot', 'Nhập đáp án: gõ, tải file hay chụp phiếu?', `<ul>
        <li><b>Gõ trực tiếp</b>: ít mã đề, mỗi dòng một mã đề, VD <code>101|ABCDABCD…</code>.</li>
        <li><b>📂 Tải file đáp án</b>: nhiều mã đề, đã có đáp án trong Excel. Bấm <b>⬇ Tải file mẫu</b> để có file đúng dạng.</li>
        <li><b>📷 Chụp phiếu đáp án</b>: thầy cô tô sẵn 1 phiếu cho mỗi mã đề (tô cả mã đề), chụp, xem lại rồi Lưu; chụp tiếp mã đề khác, xong bấm Xong.</li>
        <li>Luôn mở <b>Bảng kiểm tra đáp án</b> để soát. Đáp án còn thiếu hoặc lỗi thì đợt vẫn lưu được nhưng <b>chưa cho chấm</b>.</li>
        <li>Sửa đáp án khi đã có bài: app tự chấm lại và báo bao nhiêu em đổi điểm.</li></ul>`],
      ['dot', 'Điểm từng phần và thang điểm', `<ul>
        <li>Đặt trước <b>Thang điểm</b> (thường 10), <b>Điểm trắc nghiệm</b> (phần máy chấm, vd 7) – app tự tính <b>Điểm tự luận</b> còn lại (vd 3), hoặc gõ điểm tự luận để app tính điểm trắc nghiệm.</li>
        <li>Từng phần: số câu × điểm mỗi câu = ô <b>Tổng phần</b> (máy tự tính). Tổng các phần <b>vượt</b> điểm trắc nghiệm thì không lưu đợt được; <b>còn thiếu</b> thì app nhắc để thầy cô kiểm tra lại.</li>
        <li>Đợt sau giống đợt trước: dùng <b>Sao chép từ đợt cũ</b> để lấy mẫu, điểm, đáp án rồi sửa lại.</li>
        <li>Đợt đã có bài thì không đổi được mẫu phiếu (app chỉ giữ ảnh đã nắn theo mẫu cũ): app hỏi tạo đợt mới hay xoá bài.</li></ul>`],
      ['dot', 'In phiếu cho học sinh', `<ul><li>Trong khung tạo đợt, mở <b>Tải phiếu của mẫu này để in</b>: tải phiếu in A4 (PDF) để cắt phát cho học sinh, mẫu đề Word có sẵn phiếu ở cuối, hoặc 1 phiếu (ảnh PNG) để tự chèn vào đề.</li>
        <li>In đúng tỉ lệ 100%, không co giãn; giữ nguyên 4 ô vuông đen ở góc.</li></ul>`],
      ['lop', 'Thêm lớp và danh sách học sinh', `<ol>
        <li>Mở <b>➕ Thêm lớp</b>, gõ tên lớp (VD 10A2).</li>
        <li>Dán danh sách từ Excel (mỗi dòng: STT, họ tên) hoặc <b>📂 Tải file danh sách</b>. STT phải trùng số học sinh tô trên phiếu.</li>
        <li>Bấm <b>Lưu lớp</b>. Lớp mới tự được tick cho đợt đang chọn.</li></ol>
        <p>Danh sách lớp dùng chung cho cả năm học, chỉ nhập một lần.</p>
        <p><b>⬇ Tải file mẫu</b> có 2 loại: <b>Danh sách lớp</b> (STT, Họ và tên) và <b>Danh sách kì thi</b> (STT, SBD, Họ và tên, Lớp, Phòng thi) cho kì thi chung chấm bằng phiếu Bộ. File của trường có cột <b>Các môn</b> thì app hỏi đợt này chấm môn nào và chỉ giữ thí sinh các phòng thi môn đó.</p>`],
      ['lop', 'Tick lớp cho từng đợt', `<ul>
        <li>Chọn đợt ở ô <b>Lớp chấm trong đợt</b>, tick các lớp làm bài kiểm tra này. Ô Lớp ở trang Chấm bài chỉ hiện các lớp đã tick.</li>
        <li>Lớp đã có bài trong đợt thì không bỏ tick được. Thêm lớp giữa chừng: tick thêm lúc nào cũng được.</li></ul>`],
      ['lop', 'Sửa danh sách, mã lớp, xoá lớp', `<ul>
        <li>Bấm vào tên lớp rồi <b>✏ Sửa danh sách</b> để thêm, sửa, xoá tên. Lớp đã có bài thì app <b>không đánh lại STT</b>: em bị xoá để trống STT, em mới nhận STT tiếp theo.</li>
        <li><b>Mã lớp</b> (2 số, VD 02 = 10A2): nếu phiếu có ô mã lớp, app báo khi gặp bài lớp khác lẫn vào.</li>
        <li>Xoá lớp: bài đã chấm của lớp đó vẫn giữ trong các đợt cũ.</li></ul>`],
      ['', 'Năm học, sao lưu, đồng bộ', `<ul>
        <li>Năm học tự tính, sang năm mới từ 1/8. Lần đầu sang năm mới app hỏi có chép danh sách lớp năm trước không.</li>
        <li><b>⚙ Tuỳ chọn, cài app, sao lưu</b>: cài app vào màn hình chính, sao lưu/khôi phục, bật tắt âm báo, lưu nhanh.</li>
        <li>Đăng nhập tài khoản (góc phải trên cùng) để đợt, đáp án, lớp, điểm tự đồng bộ giữa điện thoại và máy tính.</li></ul>`]] },
    tCham: { t: 'Hướng dẫn trang Chấm bài', s: [
      ['', 'Các bước chấm', `<ol>
        <li>Chọn <b>Năm học → Đợt chấm → Lớp</b>. Dải xanh "Đang chấm" cho biết bài sẽ lưu vào đợt và lớp nào.</li>
        <li>Bấm <b>📷 Bật camera chấm nhanh</b>, đưa phiếu vào khung.</li>
        <li>App hiện bài: kiểm tra học sinh, mã đề, các câu tô màu vàng/đỏ, rồi bấm <b>✔ Lưu</b>. Camera tự chấm tờ tiếp theo.</li>
        <li>Chấm xong cả lớp, chọn lớp khác ở ô Lớp.</li></ol>
        <p>Không bấm được nút camera? Thường do đợt chưa có đáp án đủ hoặc chưa tick lớp – app sẽ chỉ chỗ cần sửa.</p>`],
      ['', 'Nên chụp kiểu nào?', `<table class="ht"><tr><th>Cách</th><th>Dùng khi</th></tr>
        <tr><td><b>Liên tục</b></td><td>Chấm cả xấp, nhanh nhất. Cầm máy yên trên xấp bài, rút từng tờ ra: app tự chấm, tự lưu, hiện tên và điểm. Dải xanh: xong. Dải cam: đã lưu, có câu cần xem lại ở Rà soát lỗi. Dải xám: phiếu đã chấm rồi. Sai tên thì chạm vào dải để sửa. Chưa rõ học sinh, mã đề hoặc trùng bài thì app dừng lại hỏi.</td></tr>
        <tr><td><b>Từng bài</b></td><td>App tự chụp, hiện bài cho thầy cô xem, bấm Lưu mới lưu. Dùng khi muốn kiểm từng em.</td></tr>
        <tr><td><b>Bấm nút</b></td><td>Phiếu nhàu, cong, chỗ tối, tờ A4 chưa cắt rời, hoặc app mãi không tự chụp. Khung xanh hiện thì bấm nút tròn; không thấy góc thì chạm 4 góc trên ảnh.</td></tr>
        <tr><td><b>🖼 Chọn ảnh có sẵn</b></td><td>Ảnh học sinh gửi qua Zalo, ảnh scan, hoặc đã chụp hàng loạt bằng camera điện thoại để chấm sau. Chọn nhiều ảnh một lần.</td></tr></table>
        <p>Đổi Liên tục / Từng bài / Bấm nút ngay trên màn hình camera (góc trên bên trái).</p>`],
      ['', 'Nét tô và Tự chụp chốt khi…', `<ul>
        <li><b>Nét tô Mặc định</b>: học sinh tô bút bi, bút chì đậm. <b>Nhạt (bút chì)</b>: bút chì mờ, app hay báo "bỏ trống" dù em có tô. <b>Rất nhạt</b>: chỉ dùng khi Nhạt vẫn sót; dễ nhận nhầm vết tẩy.</li>
        <li><b>Tự chụp chốt khi – Nhanh</b>: người đã quen tay. <b>Giữ yên 0,5–1 giây</b>: tay hay rung, hoặc app chụp lúc tờ còn đang đặt xuống. <b>2 giây</b>: chỗ thiếu sáng.</li></ul>`],
      ['', 'Mẹo chụp nhanh và đúng', `<ul>
        <li>Đặt phiếu trên mặt phẳng, đủ sáng, thấy <b>đủ 4 ô vuông đen</b>. Không để bóng tay, bóng điện thoại đè lên phiếu.</li>
        <li><b>Chạm vào màn hình</b> để lấy nét chỗ đó; tối thì bật <b>🔦 Đèn</b>.</li>
        <li>Tờ A4 có nhiều phiếu chưa cắt: đưa phiếu cần chấm vào <b>giữa màn hình</b>.</li>
        <li>Lưu xong cứ đặt tờ mới đè lên tờ cũ, app tự chụp tiếp; tờ cũ để yên không bị chụp lại.</li></ul>`],
      ['', 'App báo đỏ, báo vàng', `<ul>
        <li><b>Mã đề không có trong đợt</b>: em tô sai mã đề, hoặc đợt thiếu đáp án mã đó (vào Thiết lập › Sửa đợt).</li>
        <li><b>Bài lớp khác</b>: mã lớp trên phiếu khác lớp đang chấm – kiểm tra rồi chuyển lớp nếu cần.</li>
        <li><b>Trùng STT</b>: em này đã có bài, app hỏi thay bài cũ hay không. Mỗi em chỉ giữ 1 bài.</li>
        <li><b>Câu vàng</b> (tô mờ, vết tẩy) và <b>đỏ</b> (tô nhiều ô): chạm vào câu trong bảng đáp án để sửa trước khi Lưu.</li></ul>`],
      ['', 'Chấm ảnh scan và rà soát', `<ul>
        <li>Bấm <b>🖼 Chọn ảnh bài làm</b>, chọn cả thư mục ảnh scan. App chấm liền một mạch rồi báo: chấm được bao nhiêu ảnh, bao nhiêu bài cần xem lại.</li>
        <li>Bấm <b>▶ Rà soát lần lượt</b>: app mở từng bài cần xem. Sửa xong bấm <b>Lưu</b> là sang bài tiếp; hoặc dùng <b>‹ Bài trước / Bài tiếp ›</b>.</li>
        <li><b>Không đọc được SBD</b> (em không tô hoặc tô sai): gõ SBD ghi trên phiếu (hoặc vài chữ trong tên) vào ô <b>Sửa SBD</b>, chạm đúng em để gán bài.</li>
        <li><b>Trả lời ngắn</b> đọc sai: chạm ô TL trong bảng, gõ số (vd 600, -1,5; nút ± đổi dấu) rồi bấm ✔. Phía trên ô gõ là số app đọc từ ảnh; số gõ khác ô học sinh đã tô thì app <b>hỏi lại</b>. Bấm <b>Theo ảnh</b> để bỏ số đã sửa.</li>
        <li><b>Ảnh chưa định vị được</b> (app không tự tìm được 4 góc phiếu) hiện dưới nút chọn ảnh và là mục đầu trong khung <b>Rà soát lỗi</b>, kèm lý do: <b>Xem</b> ảnh, <b>✋ Chọn 4 góc</b> (chạm 4 vạch góc phiếu; phiếu scan nằm ngang thì bấm <b>⟳ Xoay</b> cho đứng thẳng trước) để chấm, hoặc <b>Bỏ</b>. Danh sách được lưu trên máy, tải lại trang vẫn còn; bài lưu xong thì ảnh tự ra khỏi danh sách.</li>
        <li>Bài đã đọc nhưng ảnh bị nghiêng, vòng tô lệch khỏi ô: mở bài, bấm <b>✋ Định vị lại 4 góc</b>, chạm 4 vạch đen ở góc phiếu rồi bấm Lưu. Chưa bấm Lưu thì bài cũ vẫn còn nguyên.</li>
        <li><b>Khung Rà soát lỗi</b> (Chấm bài › Xem &amp; sửa): mỗi loại lỗi một mục kèm số bài, xếp theo thứ tự nên sửa (chưa rõ học sinh → trùng → mã đề → tô nhiều ô, tô mờ). Chạm mục để xem các bài: tô nhiều ô/tô mờ có ảnh cắt đúng câu và nút A B C D Trống để sửa ngay, hoặc <b>Giữ nguyên như máy đọc</b>; chưa rõ học sinh có ô gõ SBD. Trả lời ngắn có ảnh cả cột ô tô và ô gõ số để sửa tại chỗ. Câu <b>tô nhạt</b>, câu <b>bỏ trống</b> ở phần I, II cũng nằm trong khung này, xem rồi bấm giữ nguyên một lần cho cả nhóm. Mục nào xong thì tự ẩn. Nút <b>▶ Mở lần lượt</b> mở từng bài, Lưu là sang bài tiếp.</li>
        <li>Một em có 2 bài (tô trùng SBD với bạn): mở bài trùng, khung đỏ dưới tên hiện <b>đủ các bài cùng SBD</b> kèm ảnh cắt vùng SBD và mã đề. So số tô trên phiếu, bài nào app đọc sai thì gõ SBD đúng ở bài đó rồi bấm <b>Đổi</b> – bài còn lại hết trùng.</li>
        <li>Hai ảnh giống hệt nhau (phiếu bị scan 2 lần): app ghi rõ và có nút <b>🗑 Xoá bản thừa</b>.</li></ul>`],
      ['', 'Chấm lại, xem lại bài đã chấm', `<ul>
        <li>Cuối trang là <b>Các lớp đã chấm trong đợt này</b>. Bấm <b>Xem &amp; sửa</b> ở một lớp để mở danh sách theo tên.</li>
        <li>Lọc <b>Cần xem lại</b> (bài có lỗi, tô nhiều ô), <b>Chưa rõ học sinh</b>, <b>Bài trùng</b>, <b>Chưa có bài</b> (để biết em nào còn thiếu: <b>📷 Chấm</b> bằng camera, <b>📁 Ảnh</b> chọn ảnh scan của đúng em đó, hoặc đánh dấu Vắng), <b>✎ Đã sửa tay</b>.</li>
        <li>Mọi bài đều có một dòng; bài thầy cô đã sửa tay có dấu <b>✎</b> – chạm câu có dấu ✎ để xem app đọc gì, sửa lúc nào, ở máy nào. Excel có cột <b>Sửa tay</b> và trang <b>Nhat ky sua</b>.</li>
        <li>Từng em: <b>Xem</b> bài, <b>Chấm lại</b>. Nhiều em: <b>Chọn nhiều em</b>, tick rồi Chấm lại (camera đếm số em còn lại) hoặc Xoá bài.</li>
        <li><b>↻ Chấm lại cả lớp</b>: khi chấm nhầm đợt/lớp hoặc muốn chụp lại từ đầu.</li></ul>`]] },
    tKq: { t: 'Hướng dẫn trang Kết quả', s: [
      ['', 'Xem điểm', `<ul><li>Chọn <b>Năm học</b>, <b>Đợt chấm</b> và <b>Lớp</b> (hoặc <b>Tất cả lớp</b>). Bảng hiện điểm từng em; bấm vào một em để xem lại ảnh bài, sửa đáp án đã đọc.</li></ul>`],
      ['', 'SBD tô sai một số', `<ul><li>Phiếu tô SBD không có trong danh sách hoặc trùng em khác: app gợi ý các em <b>còn thiếu bài</b> có SBD chỉ lệch một số. Đối chiếu tên trên phiếu rồi bấm vào tên để gán bài.</li></ul>`],
      ['', 'Ghi đúng, tô sai', `<ul>
        <li>App chấm theo <b>ô tô</b>. Em nào ghi đúng số mà tô nhầm ô thì câu đó chưa có điểm. Mục <b>Ghi đúng, tô sai?</b> ở cuối khung Rà soát lỗi gom các câu trả lời ngắn tô sai, kèm ảnh số em ghi; câu tô chỉ lệch đáp án một ô xếp lên đầu.</li>
        <li>Từng câu: <b>Cho điểm</b> hoặc <b>Giữ nguyên</b>. Cả nhóm: <b>Chấp nhận hết</b> mở bảng xem nhanh để tick từng câu rồi mới cộng điểm; <b>Bỏ qua hết nhóm này</b> thì điểm giữ nguyên. Cả hai đều có nút <b>Hoàn tác</b>.</li>
        <li>Câu được cộng có ghi trong nhật ký sửa và Excel: “GV chấp nhận theo số ghi”. Mục này không bắt buộc, và chỉ có ở phiếu Bộ (mẫu có ô ghi số).</li></ul>`],
      ['', 'Rà soát lỗi trước khi xuất', `<ul>
        <li>Ô <b>Rà soát lỗi</b> đếm từng loại: STT lỗi, trùng STT, mã đề lỗi, câu nghi ngờ, tô nhiều ô… Ô đỏ nên sửa hết; ô vàng nên xem qua.</li>
        <li>Bấm vào một loại để chỉ hiện các bài đó, rồi bấm từng bài để sửa.</li>
        <li>Có nút <b>Dọn bài trùng</b> khi một em có nhiều bài: app cho xem trước, mỗi em giữ bài chấm sau cùng.</li></ul>`],
      ['', 'Xuất Excel và ảnh', `<ul>
        <li><b>Excel</b>: bấm một lần, tải về 1 file .zip gồm file chung cả đợt và thư mục <b>Tung lop</b> có mỗi lớp 1 file riêng (đợt chỉ một lớp thì tải thẳng file Excel). Trên máy tính, bấm chuột phải vào file .zip, chọn <b>Giải nén (Extract All)</b> rồi mới mở và nhập điểm, mở thẳng trong file nén thì có thể không lưu được.</li>
        <li><b>File chung cả đợt</b> gồm: <b>Tong hop</b> (số câu đúng và điểm từng phần, Ghi chú, Nhắc học sinh, tên ảnh), <b>Thong ke</b> (bảng so sánh các lớp, đồ thị mức điểm và phổ điểm, danh sách em chưa có bài), <b>Can xem lai</b> (bài còn cảnh báo, cột Đã xem để đánh dấu), mỗi lớp 1 trang chi tiết từng câu, cuối trang có bảng thống kê của lớp, <b>Dap an</b> (đáp án các mã + cách tính điểm), <b>Phan tich cau</b>.</li>
        <li>Đề có tự luận (trắc nghiệm dưới 10 điểm): trang Tong hop có cột vàng <b>Điểm tự luận</b> để thầy cô điền, cột <b>Tổng</b>, trang từng lớp và trang Thống kê tự tính lại. Chỉ nhập ở trang Tong hop, trang từng lớp tự hiện theo.</li>
        <li>Cột <b>Nhắc học sinh</b> ghi câu em tô nhiều ô, bỏ trống, tô nhạt, tẩy chưa sạch, để nhắc trước kì thi sau.</li>
        <li><b>File từng lớp</b> để gửi giáo viên lớp đó, không có điểm lớp khác; kì thi chung chia theo lớp thật của học sinh. Đề có tự luận thì nhập điểm tự luận ngay trong file của lớp, không tự lấy từ file chung.</li>
        <li>Trong trang từng lớp, ô đáp án tô xanh (đúng), đỏ (sai, tô nhiều ô), cam (bỏ trống).</li>
        <li><b>Mức điểm trong thống kê</b> tự theo điểm tối đa của đợt: 10 điểm chia Giỏi, Khá, Trung bình, Yếu, Kém (8 – 6,5 – 5 – 3,5); 7 điểm chia 7 – 5 – 3,5; điểm tối đa khác thì quy theo tỉ lệ, đạt là từ một nửa. Đợt có tự luận: nhập điểm vào cột vàng ở <b>Tong hop</b>, thống kê tổng điểm cả bài tự tính.</li>
        <li><b>Ảnh bài</b>: file .zip, cả đợt thì mỗi lớp một thư mục. Danh sách kì thi chung (có cột Lớp) thì ảnh chia theo lớp thật của học sinh (10A1, 10A2…), bài chưa rõ học sinh ở thư mục riêng; Excel cũng có trang Ca khoi và mỗi lớp thật một trang. Trên iPhone, chọn Lưu vào Tệp hoặc gửi Zalo ở bảng chia sẻ.</li></ul>`],
      ['', 'Chấm xong đợt', `<ul><li>Cuối trang có nút <b>✓ Chấm xong đợt</b>. Bấm vào, app tóm tắt: số bài, em chưa có bài, em vắng, bài còn trong Rà soát lỗi, ảnh chưa định vị được. Bấm <b>✓ Chấm xong đợt</b> để chuyển đợt vào Lịch sử, hoặc <b>Chưa, chấm tiếp</b> để đóng lại.</li><li>Chấm mỗi ngày một lớp thì cứ để đợt mở, chấm hết các lớp rồi mới bấm. Lỡ bấm nhầm: vào Lịch sử bấm Mở lại.</li></ul>`]] },
    tPt: { t: 'Hướng dẫn trang Phân tích', s: [
      ['', 'Đọc trang phân tích', `<ul>
        <li>Chọn <b>Năm học</b>, <b>Đợt</b>, <b>Lớp</b> (hoặc Tất cả lớp) và <b>Mã đề</b>. Đầu trang là số bài, điểm trung bình, cao nhất, thấp nhất, tỉ lệ đạt; tiếp theo là phổ điểm và xếp loại.</li>
        <li><b>Phổ điểm</b> có 2 kiểu xem, bấm nút phía trên biểu đồ để đổi (máy nhớ lựa chọn): <b>Từng mức 0,25</b> – mỗi cột một mức điểm, thấy rõ từng điểm cụ thể (chia như phổ điểm của Bộ: trên 4,25 đến 4,5 là một cột); <b>10 khoảng</b> – gộp thành 10 khoảng đều nhau, gọn để so sánh. Chạm vào cột để xem số bài. File Excel có cả hai bảng và bảng từng điểm cụ thể.</li>
        <li>Chọn <b>Tất cả lớp</b> để có bảng <b>So sánh giữa các lớp</b> (lớp điểm TB cao nhất tô xanh, thấp nhất tô đỏ).</li></ul>`],
      ['', 'Từng câu: câu nào cần giảng lại?', `<ul>
        <li>Thanh <b>xanh</b> là đáp án đúng, thanh <b>cam</b> là phương án sai được chọn nhiều nhất – chỗ học sinh hay hiểu nhầm. Câu dưới 40% đúng có viền đỏ.</li>
        <li>Chọn <b>Câu khó nhất lên đầu</b> để thấy ngay các câu cần giảng lại.</li>
        <li>Câu gần như cả lớp sai: kiểm tra lại đáp án đã nhập (Thiết lập › Sửa đợt).</li>
        </ul>`],
      ['', 'Xuất phân tích: Excel, HTML', `<ul>
        <li><b>Excel</b>: trình bày như trên app. Trang <b>Phan tich</b> là chung cả đợt, <b>So sanh lop</b> xếp các lớp theo điểm trung bình, mỗi lớp một trang <b>PT 10A1</b>…, mỗi mã đề một trang <b>Ma 101</b>…, trang <b>So lieu</b> là số liệu để làm báo cáo. Muốn có đủ các lớp thì chọn <b>Tất cả lớp</b> trước khi xuất.</li>
        <li><b>PDF</b>: nên dùng khi gửi cho người khác qua Zalo, bấm vào là xem được. Ở hộp in của máy, chọn <b>Lưu dưới dạng PDF</b> rồi bấm Lưu.</li>
        <li><b>HTML</b>: một file mở bằng trình duyệt, không cần mạng, có thẻ Chung cả đợt, So sánh các lớp, từng lớp, từng câu. Trên 6 lớp thì các lớp gom vào thẻ <b>Từng lớp</b>: bấm để mở, bấm lần nữa để thu gọn. Bấm <b>In / lưu PDF</b> để in thẻ đang xem. Báo cáo không có tên học sinh. Zalo hiện file này dạng mã nên người nhận dễ ngại, gửi cho người khác thì dùng PDF.</li>
        <li>Phần trăm từng câu của một lớp chỉ tính khi có từ 5 bài làm cùng mã đề.</li>
        <li>Đợt đã chấm xong: vào <b>Lịch sử</b> xuất lại, không phải chấm lại, xoá ảnh rồi vẫn xuất được.</li></ul>`]] },
    tLs: { t: 'Hướng dẫn trang Lịch sử', s: [
      ['', 'Tìm lại đợt đã chấm xong', `<ul>
        <li>Đợt đã bấm <b>✓ Chấm xong đợt</b> nằm ở đây. Chọn <b>Năm học</b>, rồi chọn một <b>Đợt kiểm tra</b> để xem bảng từng lớp.</li>
        <li>Mỗi đợt: <b>⬇ Excel</b> (file chung có cả phần phân tích, kèm mỗi lớp 1 file), <b>⬇ PDF</b>, <b>⬇ HTML</b>, <b>⬇ Ảnh cả đợt</b>, <b>📂 Mở lại</b> (đưa về Đang chấm để chấm thêm, sửa), <b>🗑 Xoá đợt</b>.</li></ul>`],
      ['', 'Lấy lại bài lỡ xoá', `<ul>
        <li>Cuối trang có <b>🗑 Thùng rác</b>: bài bị xoá trên máy này, kể cả do máy khác xoá rồi đồng bộ sang, được giữ 30 ngày. Bấm <b>↩ Lấy lại</b> để đưa bài về đúng đợt, đúng lớp; nếu đợt cũng đã xoá thì app dựng lại cả đợt, có đáp án.</li>
        <li>Bài được chấm lại thì bản cũ vào Thùng rác chỉ còn điểm, không còn ảnh. <b>Xoá hẳn</b> thì không lấy lại được nữa.</li></ul>`],
      ['', 'Giải phóng bộ nhớ, sao lưu', `<ul>
        <li>Ảnh bài chiếm nhiều bộ nhớ. <b>🖼 Xoá ảnh, giữ điểm</b>: bỏ ảnh nhưng điểm và bài làm vẫn còn. Nên tải ảnh (.zip) trước nếu cần giữ.</li>
        <li><b>💾 Sao lưu cả năm học</b>: file gồm lớp, đáp án, điểm mọi đợt (không kèm ảnh). Khôi phục ở Thiết lập › ⚙ Tuỳ chọn.</li></ul>`]] },
    cam: { t: 'Hướng dẫn chụp', s: [
      ['', 'Liên tục, Từng bài hay Bấm nút?', `<ul>
        <li><b>Liên tục</b>: chấm cả xấp. Cầm máy yên, rút từng tờ; app tự lưu, hiện tên và điểm.</li>
        <li><b>Từng bài</b>: app tự chụp, hiện bài để xem, bấm Lưu mới lưu. Lưu xong thì đặt tờ tiếp theo vào khung; muốn chụp lại chính tờ đó thì bấm Chấm lại.</li>
        <li><b>Bấm nút</b>: phiếu nhàu, cong, chỗ tối, tờ A4 chưa cắt, hoặc app mãi không tự chụp. Khung xanh hiện thì bấm nút tròn.</li></ul>`],
      ['', 'App không bắt được phiếu', `<ul>
        <li>Lùi điện thoại ra cho thấy <b>đủ 4 ô vuông đen</b>, giữ máy song song mặt giấy.</li>
        <li><b>Chạm màn hình</b> để lấy nét; tối thì bật <b>🔦 Đèn</b>; tránh bóng tay đè lên phiếu.</li>
        <li>Vẫn không được: chuyển <b>Bấm nút</b>, chụp rồi chạm 4 góc trên ảnh.</li></ul>`],
      ['', 'Sau khi chụp', `<ul><li>App hiện bài: kiểm tra học sinh, mã đề, câu vàng/đỏ, bấm <b>✔ Lưu</b>. Camera tự bật lại; đặt tờ mới đè lên là chấm tiếp.</li>
        <li>Bấm <b>✕ Tắt</b> để thoát camera.</li></ul>`]] }
  };
  function openHelp(k) {
    const h = HELP[k]; if (!h) return;
    const seg = k === 'tSet' ? SEG : '';
    let first = true;
    $('#helpBody').innerHTML = `<h3>❓ ${h.t}</h3><p class="help">Bấm vào mục thầy cô đang cần.</p>` + h.s.map(([g, t, b]) => {
      const op = first && (!seg || g === seg); if (op) first = false;
      return `<details class="hs" ${op ? 'open' : ''}><summary>${t}</summary><div>${b}</div></details>`;
    }).join('');
    $('#helpModal').classList.add('show'); $('#helpModal .im').scrollTop = 0;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-help]'); if (b) { e.preventDefault(); return openHelp(b.dataset.help); }
    if (e.target.id === 'helpModal' || e.target.closest('[data-hclose]')) $('#helpModal').classList.remove('show');
  });
