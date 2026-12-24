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
