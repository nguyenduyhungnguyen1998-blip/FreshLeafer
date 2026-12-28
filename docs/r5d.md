# R5d · Tủ và phiếu trong sandbox

Mốc so sánh là #33, `6564128d5f99903eaec452d875414b7b941f7be2`. So sánh theo commit cha khi xem PR xếp chồng. Nhánh đích deploy chỉ dùng cho CI. Giữ nguyên Pages.

## Phạm vi

R3b1 gọi phần mở rộng R5d, phần này gọi R5c trước rồi so danh sách và SHA-256 của cả 19 đường dẫn, gồm / và /invite. Sai một tệp hoặc số lần xuất hiện của chuỗi gốc thì dừng. Phần khác biệt khi phục vụ gồm CSS nối cuối, hình nét tĩnh sau mã và hai nhãn. Hình chỉ hiện khi có thông tin gói trên phiếu. Biểu tượng khung ngắm không chứa mã quét được. Ô tròn trống diễn tả vị trí quan sát. Chỉ phần hiển thị màu đã lưu dùng màu quan sát thật của dữ liệu giả.

| Vị trí | Trước | Sau | Kiểm tra |
| --- | --- | --- | --- |
| Tủ online | Bốn khối rời | Dải bốn nút, tên và gói nổi bật, HSD đậm | So với thứ tự, tổng nhà và giao bộ lọc từ PostgreSQL. Không tác động bản RAM |
| Dòng mã | Mã đầy đủ | Thêm nét giấy khi đủ chỗ | A có biểu tượng, B bỏ đúng khối CSS cuối. So y, chiều cao, mã và nút của 10 gói ở 320 và 390 |
| Phiếu | Mã trên giấy | Mã kèm hai hình nét | Giữ nguyên nội dung code, không thêm thao tác |
| Nút đọc | Đọc ô màu | Đọc ô đổi màu | Mở lựa chọn cách đọc |
| Đã lưu | Đã lưu · Màu giấy ghi nhận | Đã lưu màu | Nhóm màu, nguồn và giờ lưu. HSD bao bì nằm riêng |

Chọn A vì có dấu nhận biết dòng mã và số đo hai bản bằng nhau trong phép thử trên. Dưới 286 CSS px khả dụng, giữ mã dạng chữ. Ở 320 px, ngày in đậm có thể thêm một dòng, thẻ cao tự nhiên. Mốc y dưới 350 áp dụng cho Tủ vừa mở, thu phóng 100%, chưa lọc. Sau tìm kiếm có thêm nút bỏ lọc. Khi phóng to có thể cuộn dọc.

## Đối chiếu

Chạy theo môi trường tách biệt của .github/workflows/r5d.yml, mỗi suite dùng PostgreSQL 16.16 mới, rỗng, chỉ chứa dữ liệu giả. Chạy node r4/check.mjs rồi R5D_SUITE chọn từng suite cho python -u -m r5d.browser --disposable. Không trỏ vào hệ thống đang dùng. Tệp đo dưới dist giữ tên thư mục của các bộ kiểm tra được gọi lại.

- screens dùng hai máy chủ vòng lặp trên cùng fixture, chụp đầu trang và toàn trang. pins.jsonl ghi SHA nhận qua HTTP. geometry.jsonl chứa kích thước, điểm chạm của điều khiển chính. comparison.jsonl lưu phép so A và B.
- decisions kiểm tra hai cảnh báo, Tab, Enter ở tiêu đề, thoát và quay lại, vùng nhìn sau cuộn và các khung hình khi chuyển từ ảnh sang xem lại. Không gửi lệnh gắn giấy hay lưu màu.
- proxy chạy 5 luồng ở 8 cấu hình. Thời gian lần bấm tin cậy đầu tính từ điều hướng của tài liệu, tổng thời gian gồm cả chụp ảnh. Sau ma trận chỉ đọc mới chạy thử quyền, luồng camera giả, mất phản hồi và lưu một lần có chủ đích.
- security dùng lại các kiểm tra Tủ, đổi phiên, truy vấn trễ, hai thẻ cùng mở và thẻ mở sau. entry chạy giới hạn nhập và thử mất phản hồi gắn giấy. family và ram giữ các bài thử gia đình, bộ nhớ tạm, lịch sử và thu hồi.
- Kết quả phụ thuộc từng lần chạy. Các thao tác do kịch bản thực hiện. Chưa đánh giá người dùng, thiết bị vật lý, quyền camera thật, cảm biến, đăng nhập thật hay BFCache trên thiết bị.

Để quay lại, dừng sandbox R5d và chạy r5c.site.local_site ở mốc cha với fixture mới. Có thể đóng bản nháp. Không cần đổi dữ liệu, di chuyển schema hay cập nhật Pages.
