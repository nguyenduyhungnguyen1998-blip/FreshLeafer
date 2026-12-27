# R2c · Một màu cho mỗi giấy đã kích hoạt

Chỉ dùng trong cụm thử riêng với dữ liệu giả. Xếp sau #21–24. Nền riêng `5ce5c8ab38aa1d9a05100e1087fa54bb971f6270`. Checkpoint PostgreSQL và API `c30811504ca19e8c5d355741795f69d8556f26af`. Không kết nối Pages hoặc tủ cũ.

## Chạy lại

Theo [R2a](r2a.md) đến dòng trap, **thêm `-c track_commit_timestamp=on` vào lệnh initdb** khi tạo cụm PostgreSQL 16 mới. Không bật cho máy chủ có sẵn. Giữ guard, OpenSSL, venv và [nhãn QR thử của R2b](r2b.md). Ở thư mục gốc, trong cùng shell, chạy tuần tự trên cụm chỉ dành cho bài thử.

```bash
"$work/venv/bin/python" -u -m r2c.check --disposable
"$work/venv/bin/pip" install playwright reportlab
export CHROME=/path/to/chromium LABEL_PNG=/path/to/DOPFRESH-R2a-QR.png
"$work/venv/bin/python" -u -m r2c.browser --disposable
"$work/venv/bin/python" -u -m r2c.exit_check --disposable
"$work/venv/bin/python" -u -m r2c.demo --disposable
```

Trong terminal riêng, tự đặt 12 ký tự thử theo R2b. Không dùng mật khẩu thật. Mở đường dẫn loopback thứ hai trong hồ sơ thử, chọn Mai, kích hoạt với món giả. Ngay trên phiếu này chọn Đọc ô đổi màu. Có thể tự chọn hoặc dùng ảnh thử. Chạm vùng màu hay dùng mũi tên, Enter, xem lại rồi mới lưu. Không rõ màu đưa về phiếu. Đăng nhập bằng Minh để đọc và An để kiểm cách ly hộ. Không mở liên kết .invalid qua mạng. Không ghi trace, cookie, mã dưới lớp che hoặc ảnh riêng.

## Dữ liệu và quyền

- `r2c/up.sql` thêm schema paper sau R2b. Observation có UUID riêng, UNIQUE serial và hai FK ghép đến đúng binding và lịch sử quyền. Không đặt UNIQUE food_id. Mỗi lần thành công thêm một observation, một seal_receipt và một seal_audit trong cùng giao dịch. Không sửa món, kích hoạt, nhãn hay biên nhận cũ.
- BFF xác thực theo phiên của R2b. Chủ hộ và người cùng quản lý được lưu. Người chỉ xem trong nhà thấy cùng tóm tắt. Người ngoài không thấy dữ liệu. GET công khai không đổi. Ba bảng FORCE RLS. bind_owner giữ bảng, bind_api NOLOGIN chạy hàm SECURITY DEFINER với search_path cố định, bind_server chỉ được gọi hàm. Credential BFF, khóa HMAC và tài khoản chọn người dùng giả chỉ dành cho máy thử tin cậy.
- POST /seal chỉ nhận serial, op UUIDv4, epoch, source và hex. Epoch chỉ ngăn gửi nhầm phiên. Khóa advisory theo actor/seal/op, kiểm và khóa phiên cùng quyền hiện tại, khóa nhãn issued như claim, kiểm binding bất biến của nhà, rồi mới đọc biên nhận hoặc thêm màu. Thu hồi trước thì từ chối. Nếu yêu cầu lấy khóa trước, thu hồi chờ commit. FK của R2b chặn void thường sau claim. Kể cả replay phải qua quyền hiện tại. BFF tạo HMAC-SHA256 riêng miền seal-v1 trên actor, grant và phiên bản, nhà, giấy, món, profile, nguồn, RGB chuẩn hóa và bản dựng. Cùng thao tác và cùng nội dung trả đúng op và observationId. Xung đột không sửa bản ghi. Khóa RAM chỉ ổn định trong phiên máy chủ thử.
- POST /context sau kiểm tra phiên trả observation của nhà nếu có, chỉ gồm source, hex và saved_at. Thời gian lấy từ pg_xact_commit_timestamp của dòng audit cùng giao dịch. Đây là thời điểm commit trên máy chủ. Không suy ra giờ chụp. Theo dõi commit của PostgreSQL có thời hạn lưu, ngoài cửa sổ có thể trả null. Cụm thử không dùng để lưu trữ dài hạn.
- Manual chỉ nhận #9861B1, #D66A86, #E69446. Photo nhận RGB sáu chữ số sau dấu #. Họ màu lấy từ hueFamily, tên tự chọn từ bảng dashboard. BFF lấy profile trên nhãn và phiên bản B0 từ SHA256 mô-đun phục vụ. Client có thể báo sai nguồn hoặc màu. Không có xác nhận vật lý, dự đoán hạn, độ tươi hay an toàn.
- Trang thử R2c dùng lại máy chủ và kiểm tra epoch R2b. Chỉ trang này nạp mô-đun màu. Không gửi ảnh, ROI, thông tin tệp hay pixel thô. Rời trang, ẩn, đổi phiên hoặc đăng xuất hủy canvas và dừng track. Chỉ giữ mã thao tác để thử lại trong cùng màn xác nhận. Khi phản hồi mất, mở lại phiếu để kiểm tra kết quả nếu đã rời màn đó. Đổi phiên sau lần kiểm cuối có thể cần lần kiểm tiếp theo mới phát hiện.

## Đối soát và hoàn tác

Kiểm hai nhóm 20 PID, 20 giấy riêng, 4 thứ tự chặn bằng pg_blocking_pids, 3 rollback, SQL và API. CI chạy PG riêng. Playwright cục bộ kiểm bốn viewport, hai tab, quyền xem, mất ACK, ảnh lỗi, camera giả lập và 1.200 ca so trực tiếp mô-đun HTTP với reader.js. Riêng trang sinh fixture không đăng nhập cho phép ảnh data: để chạy bộ dev cũ. Các luồng người dùng giữ CSP gốc. Không suy rộng kết quả sang thiết bị, người dùng thật hoặc BFCache.

Dừng demo bằng Ctrl+C. Harness gỡ paper trước household trước df trong DB thử, kiểm tạo lại rỗng và xóa DB thử. Nếu cần bỏ lát mã, hoàn tác hai commit R2c theo thứ tự mới trước, quay lại đúng #24. Không chạy down.sql trên hệ thống có dữ liệu thật.
