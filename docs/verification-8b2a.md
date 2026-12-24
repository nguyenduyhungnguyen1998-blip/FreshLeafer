# 8B2a · Lõi đọc giấy trước tour
Nền duy nhất 38c6b99661c563e01d37cdedcfe4dac7a6b87f5c (#9 sau #7 và #8).
Đối chiếu tất cả blob với GitHub trước sửa. Dựng bản HTML gốc bằng build.py.
Bấm trên Chromium 143, profile mới từng khung, 320×568, 390×844, 768×1024 và 1366×768.
13 ảnh mỗi khung, cùng dữ liệu tổng hợp và mô tả “Mua chợ sáng”.

## Trước sửa
- #my → Xem tủ mẫu, #tu → Thử với mẫu → FL-01 đã đúng. Giữ nút, tuyến, QR và tủ.
- Mẫu yêu cầu đưa ô vào khung dù ảnh cố định. Nút ghi chụp nhưng không bật máy ảnh.
- Nhập mã đến bước xác nhận, lưu phiếu trước màu đúng. Lời nhắc lưu xong thúc đọc ngay.
  320×568, nút chụp bắt đầu dưới nếp màn hình (y≈579). Tự chọn màu cao 44 px.
- Có sẵn phân biệt nguồn, ba màu, HEX, vị trí, cảnh báo và trạng thái lưu.
  Giữ các chức năng đó và nhịp beam/check/fly. Không thêm lựa chọn xác nhận thứ hai.
- Mẫu chưa có ví dụ minh họa tín hiệu. Không có cơ sở vật lý để suy ra độ tươi.

## Kế hoạch
A1 làm rõ mở mã, lưu thông tin, đợi đúng lúc và đọc ô màu. A2 thêm một ví dụ
tĩnh chỉ bên trong kết quả mẫu, tách riêng bảng màu và hạn. Không có tour, detector,
hiệu chuẩn hoặc thay đổi bộ đọc. Kiểm lại đúng hai hành trình, lưu/reset mẫu, dữ liệu
cá nhân và các cổng hồi quy cũ. PR nháp, chưa phát hành.

## A2 · Kiểm tra và giới hạn
- Mẫu, 4 thao tác chính. Tủ mẫu → Thử với mẫu → Đọc màu trên ảnh mẫu →
  xem nguồn, bảng màu và ví dụ độc lập → Lưu vào tủ mẫu → Xem trong tủ mẫu.
  Gợi ý trình diễn 60–90 giây có giải thích, chưa đo thời gian với khách thật.
- Tủ của tôi → Đọc giấy thử → quét QR hoặc nhập mã → xem lại món và ngày →
  lưu phiếu. Chờ theo hướng dẫn trên giấy. Chụp/chọn ảnh rồi chọn vùng, hoặc tự
  chọn màu. Xem cảnh báo trước khi chốt. Mở lại cùng mã chỉ xem phiếu đã lưu.
- Hộp ví dụ không có sự kiện, trạng thái hoặc đầu vào. Đối chiếu byte storage khi
  xem, lưu và đặt lại mẫu trên profile thử riêng. Kiểm nguồn mẫu, ảnh và chọn tay
  cá nhân, nguồn cũ không rõ, chi tiết và ngăn kéo. Không có tour để kiểm thử.
- 320×568, ảnh món chưa đọc thu gọn. CTA chụp từ y≈579 xuống y≈430, nút chọn
  tay từ 44 lên 48 px. Chỉ điều chỉnh vùng đọc, không thay bố cục tủ.
- CI 51651076562 kiểm ngay khi nút chốt vừa xuất hiện. Đo elementFromPoint
  từng khung trên 390×844 thấy canvas customerImage đi qua giữa cảnh báo khoảng
  32 ms trên #9 và 34 ms trên A2. Cả hai hiện đủ khi kết thúc. Đợi endMotion
  có giới hạn rồi chạy nguyên checkWarning kiểm hit-test và nội dung. Không bỏ
  kiểm tra chuyển động, không sửa flyPhoto, không dùng sleep để che lỗi.
- Phân loại 48 FL giữ theo verification-10a0.md. 31 S, 10 P, 5 C, 2 N. Không
  nâng mức cho thiết bị thật, người dùng 45+, thị giác màu hay hiệu chuẩn.
- Tệp build vẫn mang tên 8B1b như #9. Đổi tên bản sao khi gửi để phân biệt.
  Bản freeze 10A0 kiểm tại SHA #9. Trên nhánh này tests/browser.mjs thay đổi
  riêng điểm đồng bộ khi kiểm giao diện. Model, manifest và ngưỡng giữ nguyên.
