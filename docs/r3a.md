# R3a1 · Đọc tủ theo việc cần làm

Nhánh thử nối #21–26. Mốc so sánh riêng `dc69c5309b7f876351e5132351f3ca0f42f31fa8`. R3a2 chỉ ghép màn hình trong máy thử. Không lưu dữ liệu riêng ngoại tuyến hoặc cấp quyền sản xuất.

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

## R3a2 · Tủ của gia đình

Từ cây e8b211aa của 90a7bb0. Chỉ máy chủ HTTPS thử riêng trong r3a/site.py nạp pantry.js. Tệp HTML độc lập, bộ đọc màu, dịch vụ ngoại tuyến, quy tắc SQL và cấu trúc /pantry giữ nguyên. Màn hình lấy ngày của máy chủ. /calendar.js chứa đúng đoạn mã R0b và phụ thuộc từ mã hiện có. Nếu mã băm thay đổi, máy thử từ chối khởi động cho tới khi kiểm tra lại. Không suy nhóm món từ tên, khoảng bảo quản và việc giữ lạnh liên tục đều chưa rõ.

Sau đăng nhập, chọn việc hoặc nơi cất để lọc. Con số trên từng nút luôn tính cho cả nhà. Mỗi món có thể cần làm nhiều việc. Nhấn lại cùng nhóm để bỏ chọn hoặc bấm Bỏ lọc để xem lại từ đầu. HSD là thông tin trên bao bì. Nguồn màu và giờ lưu lấy riêng từ phiếu. Kiểm tra cả mã D1 khi hai món trùng tên. Không có khả năng nhận diện bao bì vật lý.

Bộ lọc, hàng được mở và vị trí cuộn chỉ ở bộ nhớ của tab. Khi mất quyền, đổi phiên hoặc đổi quyền thành viên, xóa trạng thái đó. Đọc lại sau khi che màn hình. Mỗi lần nhận danh sách hoặc phiếu phải còn đúng lượt yêu cầu và đối chiếu epoch với phiên hiện hành. Việc lấy dữ liệu không tạo nhật ký hay ghi thành viên. Không có kết nối đẩy để biết quyền bị gỡ ngay lúc màn hình đang đứng yên.

### Thử lại

Dùng đúng cụm mới, rào kiểm tra và môi trường ở trên. Xem .github/workflows/r3a.yml để biết phiên bản Python, trình duyệt và thư viện. Chạy tuần tự từ gốc.

```bash
python -u -m r3a.check --disposable
mkdir -p dist/r3a
LABEL_PNG=dist/r3a/fake.png python -u -m r3a.legacy_probe --disposable
python -u -m r3a.browser --disposable
```

Ca cũ gọi nguyên rotate của r2b/browser.py trên site R2c và ghi thời điểm trả lời. Ghi nhận riêng lần timeout lịch sử, chưa có dữ liệu của lần đó để kết luận nguyên nhân. Bộ R3a giữ phản hồi rồi đổi phiên trước khi giao, ghi thời điểm, khung hình và thay đổi DOM. Các phép đo CPU 4× gồm mở đến hàng đầu trên điều hướng sẵn phiên, tìm bằng Enter và cuộn tới hai nhịp vẽ. Không đo FPS. Zoom dùng CSS, mất tiêu điểm được mô phỏng. Ảnh ở dist/r3a chỉ chứa món và mã giả. Không ghi mật mã kích hoạt, phiên hay mã tham gia.

### Hoàn tác riêng a2

Dừng máy thử và bỏ cụm dùng một lần. Khi cần đối chứng a1, dùng snapshot 90a7bb0 trên cụm mới, chạy lại r3a.check. Không chạy down.sql trên dữ liệu đang sử dụng. Không thay đổi Pages hoặc worker. Chưa thử trên thiết bị vật lý hay với gia đình thật.

### Đối chứng thời gian chờ

Lần đo G1 → G2 của R2c trên 82cc216 đã hết 8,5 giây dù trình thử trả phản hồi 200. Trên bf69a5f một lần đọc danh sách có nhật ký bắt đầu /context sau khi nhận dữ liệu cũ, chưa thấy kết thúc khi hết giờ. Không kết luận về rò rỉ từ các lượt lỗi. Giữ điều kiện kiểm gốc. Chạy `python -m r3a.transport` sau khi tạo dist/r3a để so sánh một kết nối chưa gửi dữ liệu và một yêu cầu tệp công khai. Máy chủ TLS dùng chung của các sandbox chỉ đổi nơi bắt tay sang luồng phục vụ từng kết nối, sau khi áp thời hạn sẵn có. Kiểm đối chứng chứng minh nguyên nhân gây chặn có thể tái tạo, không truy nguyên được toàn bộ kết nối của lần lỗi cũ.

Đối chứng TLS không giải thích hết các lần chờ. Sau khi nhận danh sách hoặc phiếu, kiểm lại /bootstrap và /context trước khi hiện. Nếu yêu cầu kiểm tra không trả lời sau 2,5 giây, hủy và kiểm lại một lần duy nhất khi vẫn còn đúng lượt. Không hiện kết quả nếu kiểm lại thất bại. Không tự lặp yêu cầu kích hoạt, lưu màu hay mời thành viên. Hai ca đầu cố ý giữ GET kiểm tra đầu tiên để xác minh đường phục hồi.
