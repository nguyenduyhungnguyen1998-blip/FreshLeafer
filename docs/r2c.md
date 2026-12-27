# R2c · Một màu cho mỗi giấy đã kích hoạt

Chỉ dùng trong cụm thử riêng với dữ liệu giả. Xếp sau #21–24. Nền riêng `5ce5c8ab38aa1d9a05100e1087fa54bb971f6270`. Checkpoint PostgreSQL và API `c30811504ca19e8c5d355741795f69d8556f26af`. Không kết nối Pages hoặc tủ cũ.

## Chạy lại

Theo [R2a](r2a.md) đến dòng trap để tạo cụm PostgreSQL 16 mới với cấu hình mặc định. Giữ guard, OpenSSL, venv và [nhãn QR thử của R2b](r2b.md). Ở thư mục gốc, trong cùng shell, chạy tuần tự trên cụm chỉ dành cho bài thử.

```bash
"$work/venv/bin/python" -u -m r2c.check --disposable
"$work/venv/bin/pip" install playwright reportlab
export CHROME=/path/to/chromium LABEL_PNG=/path/to/DOPFRESH-R2a-QR.png
"$work/venv/bin/python" -u -m r2c.browser --disposable
"$work/venv/bin/python" -u -m r2c.p1 --disposable
"$work/venv/bin/python" -u -m r2c.exit_check --disposable
"$work/venv/bin/python" -u -m r2c.demo --disposable
```

Trong terminal riêng, tự đặt 12 ký tự thử theo R2b. Không dùng mật khẩu thật. Mở đường dẫn loopback thứ hai trong hồ sơ thử, chọn Mai, kích hoạt với món giả. Ngay trên phiếu này chọn Đọc ô đổi màu. Có thể tự chọn hoặc dùng ảnh thử. Chạm vùng màu hay dùng mũi tên, Enter, xem lại rồi mới lưu. Không rõ màu đưa về phiếu. Đăng nhập bằng Minh để đọc và An để kiểm cách ly hộ. Không mở liên kết .invalid qua mạng. Không ghi trace, cookie, mã dưới lớp che hoặc ảnh riêng.

## Dữ liệu và quyền

- `r2c/up.sql` thêm schema paper sau R2b. Observation có UUID riêng, UNIQUE serial và hai FK ghép đến đúng binding và lịch sử quyền. Không đặt UNIQUE food_id. Mỗi lần thành công thêm một observation, một seal_receipt và một seal_audit trong cùng giao dịch. Không sửa món, kích hoạt, nhãn hay biên nhận cũ.
- BFF xác thực theo phiên của R2b. Chủ hộ và người cùng quản lý được lưu. Người chỉ xem trong nhà thấy cùng tóm tắt. Người ngoài không thấy dữ liệu. GET công khai không đổi. Ba bảng FORCE RLS. bind_owner giữ bảng, bind_api NOLOGIN chạy hàm SECURITY DEFINER với search_path cố định, bind_server chỉ được gọi hàm. Credential BFF, khóa HMAC và tài khoản chọn người dùng giả chỉ dành cho máy thử tin cậy.
- POST /seal chỉ nhận serial, op UUIDv4, epoch, source và hex. Epoch chỉ ngăn gửi nhầm phiên. Khóa advisory theo actor/seal/op, kiểm và khóa phiên cùng quyền hiện tại, khóa nhãn issued như claim, kiểm binding bất biến của nhà, rồi mới đọc biên nhận hoặc thêm màu. Thu hồi trước thì từ chối. Nếu yêu cầu lấy khóa trước, thu hồi chờ commit. FK của R2b chặn void thường sau claim. Kể cả replay phải qua quyền hiện tại. BFF tạo HMAC-SHA256 riêng miền seal-v1 trên actor, grant và phiên bản, nhà, giấy, món, profile, nguồn, RGB chuẩn hóa và bản dựng. Cùng thao tác và cùng nội dung trả đúng op và observationId. Xung đột không sửa bản ghi. Khóa RAM chỉ ổn định trong phiên máy chủ thử.
- POST /context sau kiểm tra phiên trả observation của nhà nếu có, chỉ gồm source, hex và saved_at. PostgreSQL ghi `saved_at timestamptz NOT NULL DEFAULT clock_timestamp()` khi INSERT observation trong giao dịch. Nếu giao dịch thất bại thì không có dòng nào. Đây là giờ máy chủ ghi dòng, có thể sớm hơn commit và không cho biết lúc chụp. Màn hình dùng Asia/Ho_Chi_Minh. Không nhận giờ từ máy khách. Replay và các thành viên được phép xem đều đọc cùng một giá trị. Chỉ dựng lại schema trên cụm thử mới.
- Manual chỉ nhận #9861B1, #D66A86, #E69446. Photo nhận RGB sáu chữ số sau dấu #. Họ màu lấy từ hueFamily, tên tự chọn từ bảng dashboard. BFF lấy profile trên nhãn và phiên bản B0 từ SHA256 mô-đun phục vụ. Client có thể báo sai nguồn hoặc màu. Không có xác nhận vật lý, dự đoán hạn, độ tươi hay an toàn.
- Trang thử R2c dùng lại máy chủ và kiểm tra epoch R2b. Chỉ trang này nạp mô-đun màu. Không gửi ảnh, ROI, thông tin tệp hay pixel thô. Rời trang, ẩn, đổi phiên hoặc đăng xuất hủy canvas và dừng track. Khi rời bước xác nhận bằng Back hoặc Esc nhưng còn ở cùng phiếu, tab giữ duy nhất payload màu (serial, epoch, op, nguồn, HEX) và số lượt gửi trong RAM. Trở về phiếu kiểm tra lại phiên và dữ liệu. Nếu chưa rõ kết quả, không mở lần chọn mới. Kiểm tra phiếu chỉ đọc. Muốn gửi lại, người dùng xem lại màu đã gửi và xác nhận cùng op. Khi máy chủ từ chối dứt khoát ở lần đầu, người dùng có thể chủ động chọn lại sau khi đọc lại phiếu. Xóa trạng thái chờ khi có kết quả, đổi phiếu, đổi phiên hoặc đăng xuất. Tải lại trang mất RAM và không hủy giao dịch đã gửi. Ràng buộc duy nhất tại DB vẫn bảo vệ giấy, kể cả khi mở tab khác. Đổi phiên sau lần kiểm cuối có thể cần lần kiểm tiếp theo mới phát hiện.

## Ảnh và thao tác kéo

Kiểm ảnh có dữ liệu, tối đa 16 MB và đúng danh sách MIME hoặc phần mở rộng dự phòng của reader.js. Trình duyệt phải giải mã được ảnh. Ảnh và camera cùng yêu cầu cạnh ngắn từ 48 px trước và sau thu nhỏ, cạnh dài tối đa 1400 px sau thu nhỏ và tỷ lệ không quá 6:1. Vòng có bán kính tối thiểu 3 px hoặc 2,5% cạnh ngắn làm tròn. Shift di chuyển một bán kính. Không thay đổi B0.

Bài p1 dùng ảnh nhiễu tổng hợp 1400 × 1400, bán kính 35 px. CDP đặt CPU 4× ở 320 và 390. Mỗi đợt gửi 12 sự kiện pointermove tổng hợp trong Chromium. Bỏ 4 đợt làm nóng, lấy 40 mẫu. Đếm hàng đợi riêng của trang, kiểm tọa độ cuối khi thả, 8 khung rảnh và hủy khi ẩn. latency tính từ lúc phát sự kiện cuối đến callback kiểm ngay sau khi ứng dụng lấy mẫu trong khung kế. sampleTime tính từ getImageData đến callback kiểm đó, gồm cập nhật DOM. Các số đo chưa gồm thời gian hiển thị lên màn hình và không đo FPS thiết bị.

## Đối soát và hoàn tác

Kiểm hai nhóm 20 PID, 20 giấy riêng, 4 thứ tự chặn bằng pg_blocking_pids, 3 rollback, SQL và API. CI chạy PG riêng. Playwright cục bộ kiểm bốn viewport, hai tab, quyền xem, mất ACK, ảnh lỗi, camera giả lập và 1.200 ca so trực tiếp mô-đun HTTP với reader.js. Riêng trang sinh fixture không đăng nhập cho phép ảnh data: để chạy bộ dev cũ. Các luồng người dùng giữ CSP gốc. Không suy rộng kết quả sang thiết bị, người dùng thật hoặc BFCache.

Dừng demo bằng Ctrl+C. Harness gỡ paper trước household trước df trong DB thử, kiểm tạo lại rỗng và xóa DB thử. Nếu cần bỏ lát mã, hoàn tác các commit R2c theo thứ tự mới trước, quay lại đúng #24. Không chạy down.sql trên hệ thống có dữ liệu thật.
