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

Tệp này là kế hoạch nghiệm thu, không phải báo cáo đã đạt kiểm thử.
