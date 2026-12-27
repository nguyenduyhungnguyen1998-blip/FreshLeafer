# R3a1 · Đọc tủ theo việc cần làm

Nhánh thử nối #21–26. Mốc so sánh riêng `dc69c5309b7f876351e5132351f3ca0f42f31fa8`. Chưa có màn hình R3a2, lưu ngoại tuyến hay quyền sản xuất.

## Chạy và hoàn tác

Dùng Python 3.12, Node 24, psycopg[binary] 3.2.13 và một cụm PostgreSQL 16 trống riêng theo [R2a](r2a.md) đến bước đặt trap. Chạy từ gốc repo với các biến PG của cụm thử. Không dùng máy chủ đang có dữ liệu. Guard kiểm môi trường, danh tính máy chủ, DB, vai trò và phiên trước khi tạo DB.

```bash
"$work/venv/bin/python" -u -m r3a.check --disposable
```

Harness chạy R2a → R2d → r3a/up.sql trong DB dùng một lần, thử HTTP loopback, gỡ riêng hai hàm và schema pantry bằng r3a/down.sql, tạo lại rồi gỡ trước R2d. Không thêm bảng hay sửa khóa cũ. Nếu bỏ thay đổi, dừng tiến trình thử, dùng lại mã #26 và cụm mới. Không chạy script này trên DB thật.

## Hợp đồng

Chỉ backend R3a bật POST /pantry. Dùng cùng phiên HttpOnly, Host, Origin, CSRF, JSON tối đa 2048 byte và no-store của R2b. Không chấp nhận tham số URL. Yêu cầu đúng ba chuỗi, ví dụ `{"query":"","status":"all","storage":"all"}`. Phiên không còn quyền trả 401, nội dung không hợp lệ trả 400. Máy khách phải che nội dung khi mất quyền hoặc khi chưa kiểm lại phiên.

- query tối đa 96 ký tự in được. Bỏ khoảng trắng hai đầu, chuẩn hóa NFD, bỏ dấu thanh Việt và dấu mũ, râu, trăng, đưa Đ/đ về d và hạ chữ ASCII. Tìm chuỗi con trong tên hoặc biệt danh bằng strpos. % và _ là ký tự thường. Mã phải khớp trọn chuỗi D1 có gạch nối, không phân biệt hoa thường.
- status nhận all, label, storage, unread, saved. storage nhận all, missing, cool, room, frozen, other. Các điều kiện kết hợp bằng AND.
- household.live giữ khóa chia sẻ trên phiên và thành viên. Hàm SQL thuộc bind_api, chỉ bind_server có quyền gọi từ dịch vụ. Vai trò này là ranh giới tin cậy. BFF thay cặp thông tin quyền nội bộ bằng epoch mờ cùng cách tính với /context. Không dùng epoch làm bằng chứng cấp quyền.
- Một câu lệnh lấy cả dòng và số liệu trong cùng ảnh chụp READ COMMITTED. Chỉ ghép đúng bộ mã đầu tiên, món, nhà với binding và observation. Khóa duy nhất trên mã ngăn nhân dòng. Các giao dịch claim/seal có thể hoàn tất song song. Lần đọc kế tiếp thấy thay đổi đã commit.
- day là ngày Việt Nam tại lần đọc sau kiểm quyền. total_household và counts tính trên toàn nhà, các nhóm có thể giao nhau. matched_total tính sau lọc toàn nhà. returned tối đa 100, has_more cho biết còn dòng. Không ghép nhiều trang. Sắp thứ tự priority tăng rồi first_serial duy nhất theo C. Số lượng trả về có giới hạn, truy vấn vẫn phải xét toàn nhà.
- items chỉ gồm food_id, first_serial, name, alias, place, bought, expiry, grams, shop, priority và observation. Ngày thiếu, khối lượng thiếu và kết quả chưa ghi là null. Khối lượng là số gram nguyên. Kết quả giữ source, hex, saved_at của lần ghi bên máy chủ. Không kèm ảnh, người ghi hay biên nhận.

## Quy tắc việc cần làm

taskFor nhận decisionView thật của R0b, cùng dòng và day cho danh sách và chi tiết. Chỉ lấy lịch và hạn bao bì. Không suy loại món, thời gian giữ lạnh, độ tươi hoặc an toàn. Vị trí do người dùng khai được trình bày riêng, ví dụ “Bạn ghi: Ngăn đông”.

| Ưu tiên | Điều kiện |
|---|---|
| 0 | Hạn trên bao bì đã qua hoặc là hôm nay |
| 1 | Chưa ghi nơi bảo quản hoặc ghi nhiệt độ phòng |
| 2 | Chưa có kết quả |
| 3 | Các món còn lại đã ghi màu |

Kiểm 101 và 120 món, 10 trùng tên, hai nhà, dữ liệu ngoài 100 dòng, đối chiếu ưu tiên và các nhóm với R0b trên 120 dòng, mốc nửa đêm VN năm nhuận. Ca thu hồi dùng pg_blocking_pids cả hai thứ tự. Ca kích hoạt và lưu màu dùng hai PID đọc khi bên ghi chưa commit rồi đọc lại sau commit. Thống kê từng giao dịch đọc kiểm cả cập nhật không làm đổi tổng dòng. Chưa đo độ trễ ở quy mô sản xuất hoặc kiểm giao diện. Giữ ca timeout đổi phiên R2c để điều tra trước thử nghiệm riêng tư.
