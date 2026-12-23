# Biên bản kiểm tra kỹ thuật 5.1

Mục tiêu là khôi phục hành vi cũ và giữ luồng mới. Chưa có phê duyệt thị giác cuối cùng của chủ sản phẩm.

## Chuẩn so sánh

- 4.6 cho hướng dẫn, hồ sơ gói, tùy chọn rung và hiệu ứng nhẹ.
- 4.9 cho chuyển ảnh, bảng màu và cửa sổ giữa iPad. SHA-256 bản tham chiếu f24963959163d1360a812e75040f776a0a6cfb9ae17663fbe57d975985913c2e.
- 4.16 cho luồng QR, kích hoạt, đọc lại, bảo quản và lưu theo mã. SHA-256 bản tham chiếu 33afe96c6c87d916c0edc85cd7ea816f2f6b215794c98c9230d66d7768b772a7.

## Kiểm tra hồi quy

Chạy 46 điều kiện mỗi lượt trên Qt WebEngine, khung CSS 320×568, 360×640, 390×844, 412×915, 711×820, 768×1024, 834×1112, 1024×768, 1366×768 và 1920×1080. Bật giảm chuyển động hệ thống ở 360×640. Dữ liệu lưu bền bị vô hiệu hóa trong kịch bản tự động. Kết quả từng lượt trong results.txt.

Bộ thử kiểm tra ba đích hoạt ảnh khi bật chuyển động, kiểm tra không chạy khi hệ thống giảm chuyển động, phát hiện giả lập khung chậm, kiểm tra tên riêng và vị trí, lọc, sửa thông tin, gói trùng, lỗi biểu mẫu, tình huống lóa, bấm liên tiếp và hủy. Đợi ngăn trượt dừng rồi đo vị trí. Việc đo lời gọi hoạt ảnh không thay cho xem video.

## Kiểm tra bằng mắt trước khi duyệt

1. Để mức Đầy đủ, mở FL-01. Xem ảnh khay thu về bên phải trong 320 ms, ô màu di chuyển 340 ms và hàng đang chọn sáng dần 250 ms sau trễ 230 ms. Mở lại, thử hủy giữa lúc khớp.
2. Kiểm tra FL-07 và FL-01 có tên riêng khác nhau sau khi tải lại. Không để ngày hay tên làm thay đổi kết quả.
3. Kiểm tra ngăn phải trên desktop, hộp giữa tablet, màn chi tiết trên điện thoại. Xem khi phóng chữ, xoay ngang và dùng bàn phím.
4. Thử rung thật trên thiết bị hỗ trợ. Mức tự động hạ hiệu ứng nếu ít nhất 6 trong 12 khoảng khung hình vượt 40 ms khi quét. Đây là quy tắc thử, cần kiểm chứng trên Android phổ thông.
5. Điền bằng chứng và người duyệt vào checklist. 46 điều kiện kỹ thuật khác với 48 tiêu chí sản phẩm. Không coi mô phỏng là đo lường an toàn, hiệu năng máy thật hay thử khách hàng.
