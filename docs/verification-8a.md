# 8A — Ổn định nền và ngôn ngữ trước tour

Nền: `262e6b37b29a486d9fd1f6ed228df75ed301f546` (Pages 7B). Nhánh review tách riêng, đích `deploy`; chưa phát hành.

## Phạm vi
- P0: Tách phiếu mẫu và mã do người dùng nhập chưa xác thực. Không tạo mã tự phát trong lối đọc giấy thật; giữ QR/nhập mã hợp lệ, dữ liệu cũ và nguyên tắc mỗi mã một kết quả cục bộ. Nêu nguồn màu cùng giới hạn độ tươi/an toàn ngay tại thao tác quyết định.
- P1: Sửa trợ giúp theo đúng tủ, ngôn ngữ tự nhiên, phân biệt mã trống/sai/mẫu; làm rõ thống kê 0–2 ngày so với hôm nay + 6 ngày, món chưa ghi hạn, bản nháp, rung bị tạm ngừng khi giảm hiệu ứng; focus sau bỏ lọc. Giữ hình ảnh và vị trí đích bấm khi tải chậm/lỗi và báo lỗi mã.
- Giữ schema, tên mã dữ liệu, thuật toán đọc màu, HSD, camera, kho ảnh, tủ/biểu đồ, hướng vào FL18, điều khiển chuyển động và chống ghi đè. Không làm tour, AI, backend hoặc đổi chính sách khoa học.

## Cổng kiểm thử
- Kiểm cú pháp, build offline, hồi quy trên 10 viewport. Giữ các kiểm thử hành vi cũ; điều chỉnh kỳ vọng câu chữ và đường trải nghiệm tự tạo mã theo phạm vi thay đổi, bổ sung kiểm thử bảo toàn dữ liệu.
- Đo vị trí nút trước/sau ảnh trễ và lỗi (đích bấm không dịch quá 2 CSS px ở cùng viewport/vị trí cuộn; không tính chuyển cảnh chủ đích). Kiểm mã trống, mã sai, mã mẫu, QR trực tiếp; nguồn màu, cảnh báo, thống kê, trợ giúp, focus; hai tab và dữ liệu cũ.
- Tách bằng chứng máy ảo/CI khỏi điện thoại thật, người nội trợ thật và hiệu chuẩn lab. Báo đủ 48 tiêu chí theo S/P/C/N, không đếm lượt assertion làm tiêu chí đạt.
- Chỉ nghiệm thu sau khi đọc diff, build và thử độc lập đúng SHA. Bản 7B vẫn chạy trên Pages cho tới khi có quyết định phát hành.

## Bằng chứng nghiệm thu phần mềm (mốc P1)
- Nền 7B `262e6b37b29a486d9fd1f6ed228df75ed301f546`: QA độc lập chạy 3.119 lượt/10 viewport, 0 lỗi. PR #5 vẫn nháp.
- P0 `3a7f68bfb02ebde97ab1bcee29343221ad2e6277`: [CI 51603461946](https://github.com/nguyenduyhungnguyen1998-blip/FreshLeafer/actions/runs/51603461946) success, QA độc lập nhận sự kiện commit thật, tự dựng đúng head. FL-07 hủy/lưu/mở lại không đổi phiếu, nháp và dấu mã đã dùng của tủ cá nhân. Mã trống/sai/mẫu báo riêng, không dịch nút. QA phát hiện thiếu nhận diện URL mẫu và chữ cảnh báo modal 12px; đã xử lý trong P1.
- P1 `6e3d704122ee7282ce0c0d4d0d705ef8e116ce9e`: [CI 51604410803](https://github.com/nguyenduyhungnguyen1998-blip/FreshLeafer/actions/runs/51604410803) success, checkout merge ref kiểm thử `3765b801d037affc163b1c8d1bc7c944b249b62d`; không phải merge thật. Log có 3.259 assertions hồi quy ở 10 viewport, 0 lỗi, thêm các ca tích hợp QR, camera ảo, hai tab, 22 ảnh, offline. QA độc lập dựng đúng head 6e3d704, chạy lại 3.259 lượt/10 viewport, exit 0, thử trực tiếp thêm.
- Ca QR ở 10 viewport: trống, sai, mã mẫu bare/link; giữ nút trong ngưỡng 2 CSS px. Ảnh mẫu cache lạnh trễ 2 giây hoặc 404: 320 / 390 / 1366 px, khung và nút đổi 0 px trong log CI; QA độc lập cũng đo 0 px tại 320 / 390 / 1363. Khi ảnh lỗi/chưa tải, không chụp mô phỏng. Back lúc đợi, Forward và mở lại vẫn đúng.
- 320×568: QA độc lập thấy cảnh báo ảnh 14px, nút Dùng màu này y=503–551 (48px), vùng trắng bị chặn, màu tổng hợp tím #A871AB; ảnh, kính lúp, cảnh báo và nút không dịch. QR mẫu đầy đủ qua pixel + camera ảo được nhận diện chỉ để hướng dẫn, không điều hướng/ghi phiếu. FL-07 733g và Tím mở lại đúng; phiếu, tombstone, nháp cá nhân giữ nguyên từng byte. Lọc kép 0/6, bỏ lọc 6/6 trả focus; ngày thiếu hiện gần thống kê; OS reduced motion ưu tiên, giữ lựa chọn rung.
- Ở máy phát triển: `node --check`, `python3 build.py`, `git diff --check` và 90 ca đối chiếu parser QR cũ/mới (đúng kết quả; có kiểm URL mẫu khác origin/path) đều đạt. Không chạy được Chrome CLI tại máy phát triển do thiếu binary, tải binary không thành công; không tự nhận đã trực tiếp thao tác bản mới ở môi trường đó. Dùng QA độc lập Chromium và GitHub Actions làm bằng chứng trình duyệt phần mềm.
- Delta cuối sau P1: sửa câu thông báo ảnh lỗi theo đúng nút hiện có, README về đúng nền 7B và báo cáo này. Kiểm syntax/build và chạy lại CI toàn bộ cho head cuối trước phát hành; chưa được tự coi CI P1 là CI cho delta mới. Không tự merge/deploy. Không so sánh số lượt kiểm tra với số tiêu chí.

## Đối chiếu cuối 48 tiêu chí
S = có bằng chứng phần mềm/mô phỏng hoặc trình duyệt; P = có một phần nhưng cần thiết bị/ý kiến; C = chưa thể xác minh; N = ngoài phạm vi. Giữ mức bảo thủ: 31 S, 10 P, 5 C, 2 N. Dẫn chứng dưới đây là mốc P1; delta cuối chỉ lời hướng dẫn và tài liệu, cần CI head cuối xác nhận.

| Tiêu chí | Mức | Bằng chứng hoặc giới hạn |
|---|---|---|
| FL01 | P | QA xem bố cục 320/390/1363; giữ ảnh, CTA xanh; chưa chủ dự án và khách thật duyệt. |
| FL02 | P | Không đổi logo, font, palette. Chữ cảnh báo 14px; chưa đo toàn bộ tương phản. |
| FL03 | P | Giữ ảnh QR/ô đổi màu mẫu 1254×1254; chưa có giấy vật lý được xác nhận. |
| FL04 | S | CI tests/art.js: 22 loại, sáu viewport và HTML offline. |
| FL05 | S | Hồi quy tủ 1366/1920, bốn thẻ và hai biểu đồ còn. |
| FL06 | S | Hồi quy DRAWER 834/iPad và desktop, giữ bố cục. |
| FL07 | S | 320–412 fit, QR CTA ≤2px; QA quan sát 320 nút 48px. |
| FL08 | C | Chưa thử người mới trong 5 giây. |
| FL09 | S | Quét mẫu, vạch/khung và dấu tích trong hồi quy; ảnh tải/lỗi bị khóa. |
| FL10 | S | Phản hồi chạm, khóa, hủy trong hồi quy. |
| FL11 | S | Hồi quy vị trí và animation ảnh, không đổi logic. |
| FL12 | S | Lớp hàng màu và reduced motion trong regression.js. |
| FL13 | S | Tọa độ vùng đo và chip màu trong regression.js. |
| FL14 | P | Giữ chọn rung khi giảm hiệu ứng; chưa rung vật lý. |
| FL15 | P | Giảm hiệu ứng tự động và OS; chưa đo Android yếu. |
| FL16 | C | Chưa FPS/rung trên Android vật lý. |
| FL17 | S | QR deep link, nhập mã, camera ảo; parser tương đương 90 ca. |
| FL18 | S | Mở mới tủ mẫu, tủ cá nhân, QR đi thẳng; FL-07 riêng. |
| FL19 | S | Điền, xem lại, lưu, đọc màu riêng; cả sample và personal. |
| FL20 | S | Không gán hạn khi thiếu; validation ngày/khối lượng giữ nguyên. |
| FL21 | S | Hai phiếu cùng món độc lập và tên nút phân biệt. |
| FL22 | S | Mã trống/sai/mẫu bare/link, camera ảo, lỗi quyền và đường thoát. |
| FL23 | N | Không có xác thực nhà sản xuất/quyền sở hữu/mạng đồng bộ. |
| FL24 | P | Deep link, reload, offline, Back/Forward; 8A chưa phát hành HTTPS. |
| FL25 | S | 3 màu, không rõ, đổi trước lưu; tên và nguồn rõ. |
| FL26 | S | Ảnh trễ/404, vùng trắng, biên, đổi ảnh, guard capture; 0px. |
| FL27 | S | Phân biệt ảnh mẫu/ảnh từ thiết bị, thử ảnh tổng hợp; hủy giữ dữ liệu. |
| FL28 | S | QA #A871AB từ ảnh tổng hợp, vị trí không nhảy; Back/Forward giữ ảnh. |
| FL29 | S | Hạn độc lập với màu; 0–2 khác 0–6, món chưa ghi hạn tách riêng. |
| FL30 | P | Cảnh báo trước thao tác và ở kết quả, nguồn đúng; chưa thử khả năng hiểu thật. |
| FL31 | C | Chưa có bảng lab đối chứng. |
| FL32 | N | Không làm AI/dự báo. |
| FL33 | S | Tìm/lọc kép/clear, focus về tiêu đề, số 0/6→6/6. |
| FL34 | S | Hạn theo ngày, nhóm chọn, toàn tủ khác bảng lọc; giữ math. |
| FL35 | S | Drawer, Back/Esc, focus, giữ dữ liệu. |
| FL36 | S | Nơi mua/mô tả tùy chọn; đổi nhãn không đổi ID. |
| FL37 | S | Tên bạn đặt, vị trí, chỉnh metadata, tìm lại. |
| FL38 | S | Trợ giúp đúng mẫu/cá nhân; Esc/Back/Forward và focus. |
| FL39 | P | Một mã/một màu cục bộ; chưa khóa liên thiết bị. |
| FL40 | S | Xóa từng phiếu, tombstone/nháp/mẫu không lẫn; QA so byte. |
| FL41 | S | Đọc trước/lưu sau, giữ nháp, dữ liệu tạm và reload. |
| FL42 | S | OS giảm chuyển động thắng app, lựa chọn rung còn. |
| FL43 | P | Kiểm bàn phím, focus, cỡ chữ/fit; chưa TalkBack/VoiceOver và tương phản toàn bộ. |
| FL44 | C | Test ảnh trễ mô phỏng; chưa mạng/FPS/INP thiết bị thật. |
| FL45 | C | Chưa có khách thật; vòng thử 6–8 là kế hoạch, không phải kết quả. |
| FL46 | S | Hai tab, tranh chấp, draft, xóa, offline và modal; tests/tabs.js. |
| FL47 | S | P1 CI 3.259 lượt (tăng 140 so nền 7B 3.119), 10 viewport, không lỗi; ca tích hợp riêng. |
| FL48 | P | HTML tích hợp và PR nháp #5, giữ Pages 7B; chưa duyệt merge để phát hành. |

## Chuyển tiếp 8B
- QA thấy hai nút phụ Đổi ảnh/Quay lại dưới mép thẻ ở 320×568 cần cuộn 58px; nút xác nhận chính hiển thị trọn 48px. Không thu nhỏ cảnh báo hay ảnh để ép fit; chuyển quan sát đường thoát và tín hiệu cuộn sang thử khách/prototype 8B.
- Quan sát 6–8 người thường đi chợ/nấu ăn, gồm người 45+ và người ít quen điện thoại: không nói tên nút; yêu cầu tự thử mẫu, mở mã, ghi món chưa biết hạn, đọc màu, tìm lại phiếu và tự giải thích nghĩa màu. Không dùng giấy/ảnh để quyết định ăn thực phẩm. Nếu hỏi/nhầm hoặc bỏ cuộc, ghi đúng bước, không suy rộng mẫu nhỏ.
- Hành trình, 4 chặng tour tự nguyện, trạng thái tập riêng, spotlight đồng bộ, trợ năng và reduced motion là thiết kế 8B sau khi chủ dự án duyệt. Chưa triển khai.
