# Nghiệm thu bổ sung 7B

Nền: dd2b736 (PR #4). Phạm vi: không đổi schema, thuật toán màu, ảnh, font, CSS, tour, camera hay quy tắc sử dụng mã.
- Nháp đã cất: nếu mã được đăng ký/xóa sau khi đọc, lưu dấu xung đột trong sessionStorage. Có thể xem và sao chép các trường; vẫn khóa thao tác ghi đè. Bỏ nháp là hành động chủ động.
- Tủ khi đang xem trợ giúp: hoãn cập nhật dữ liệu danh sách đến lúc đóng; giữ tìm kiếm, nhóm, hạn, thứ tự và vị trí cuộn.
- Back/Forward trong lịch sử trợ giúp cùng URL: giữ DOM hiện tại, không dựng lại ảnh, vòng đo hoặc kết quả chưa lưu. Forward qua mục trợ giúp đã đóng không mở lại modal.
- Tên nút mở phiếu có mô tả/tên riêng và mã để phân biệt cùng loại món.

## Đối chiếu 48 tiêu chí

Phân loại: S = có bằng chứng mô phỏng trong bộ kiểm hoặc kiểm trực tiếp trên trình duyệt; P = một phần, cần đối chiếu thiết bị/ý kiến; C = chưa kiểm được; N = ngoài phạm vi phiên này. Không đồng nhất 48 mục với số assert. Không xác nhận quy trình đo khoa học bằng ảnh tổng hợp.

| Mã | Mức | Bằng chứng hoặc giới hạn |
|---|---|---|
| FL01 | P | Tủ và phiếu mở được; đánh giá phối màu bằng mắt, chưa duyệt chủ sản phẩm. |
| FL02 | P | Không đổi logo/phông/CSS; chưa đo toàn bộ tương phản. |
| FL03 | P | Khay và QR mẫu còn; thiếu ảnh giấy thật đã xác nhận. |
| FL04 | S | tests/art.js, 22 loại trên sáu viewport và offline. |
| FL05 | S | regression.js, tủ đầy đủ ở 1366 và 1920. |
| FL06 | S | DRAWER trên viewport iPad. |
| FL07 | S | 320–412 px, fit và nút biểu mẫu. |
| FL08 | C | Cần người mới thử 5 giây. |
| FL09 | S | Quét mẫu còn; ảnh tĩnh không có beam. |
| FL10 | S | Phản hồi thao tác và khóa mẫu trong hồi quy. |
| FL11 | S | Lời gọi animation, tọa độ gốc, ảnh thật trong DOM. |
| FL12 | S | Hồi quy lớp hàng màu và reduced motion. |
| FL13 | S | Tọa độ lấy mẫu đến chip màu. |
| FL14 | P | Cài đặt còn; chưa thử rung vật lý. |
| FL15 | P | Chế độ nhẹ và mô phỏng khung chậm; chưa đo Android yếu. |
| FL16 | C | FPS/rung trên Android vật lý. |
| FL17 | S | QR deep link, camera/QR ảo, nhập mã trực tiếp. |
| FL18 | S | Tủ khi mở mới và tủ riêng. |
| FL19 | S | Form và xem lại, lưu cho đúng giai đoạn. |
| FL20 | S | Hạn chưa biết; không gán hạn trên bao bì. |
| FL21 | S | Nhiều phiếu cùng món, tên nút có mã riêng. |
| FL22 | S | QR sai, từ chối quyền, nhập lại. |
| FL23 | N | Phát hành mã chính thức, backend, quyền sở hữu toàn hệ thống. |
| FL24 | P | Deep link, reload, Back/Forward trong Chromium; kiểm URL Pages sau phát hành. |
| FL25 | S | Chọn màu thủ công, ghi nguồn, lưu mở lại. |
| FL26 | S | Ảnh lỗi, vùng trắng, biên, vòng chọn, đổi ảnh. |
| FL27 | S | Nhãn mẫu và hình thực, hủy đổi ảnh. |
| FL28 | S | Hồi quy chọn vùng/ảnh, Back và Forward không mất ảnh. |
| FL29 | S | Tách hạn và màu; không đổi quy tắc. |
| FL30 | P | Nhãn nguồn và giới hạn; khách thật cần giải thích lại. |
| FL31 | C | Chưa có bảng hiệu chuẩn thực nghiệm. |
| FL32 | N | Chưa triển khai dự đoán/AI. |
| FL33 | S | Tìm không dấu, lọc kết hợp, cập nhật tủ giữ truy vấn. |
| FL34 | S | Tương tác biểu đồ và nhóm. |
| FL35 | S | Chi tiết, Back, focus khi trở lại. |
| FL36 | S | Nhóm nơi mua và mô tả, trường tùy chọn. |
| FL37 | S | Tên và vị trí, sửa ghi chú. |
| FL38 | S | Hướng dẫn theo ngữ cảnh, focus, Esc, Back, Forward. |
| FL39 | P | Một lần lưu màu/mã cục bộ; chưa có đồng bộ. |
| FL40 | S | Xóa đúng phiếu và mẫu riêng, không hồi sinh mã đã chốt. |
| FL41 | S | Nháp, kết quả trước lưu, tải lại phiếu. |
| FL42 | S | Hồi quy với prefers-reduced-motion. |
| FL43 | P | Tên nút phân biệt, bàn phím và fit; chưa VoiceOver/TalkBack. |
| FL44 | C | Chưa đo thiết bị/mạng thật. |
| FL45 | C | Chưa thử người dùng thực. |
| FL46 | S | tests/tabs.js, nháp hai tab, tranh chấp ghi, help đang mở, xóa. |
| FL47 | S | Giữ bài kiểm trước; bổ sung các ca cụ thể. |
| FL48 | P | Build và PR; đối chiếu CI/Pages khi phát hành. |

Kiểm thiết bị thật vẫn là bước riêng. Trang 7B chỉ ghi nhận màu, không kết luận độ tươi hoặc an toàn. Dữ liệu chỉ trong trình duyệt. Bước 8 chưa triển khai.
