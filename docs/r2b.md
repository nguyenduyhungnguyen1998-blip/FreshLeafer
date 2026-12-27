# R2b · Gắn một giấy thử với món trong hộ mẫu

PR xếp sau #21, #22 và #23. Nền riêng `87b5bddd5ce4ab73ab24d0bab96de04ca2e77074`. Checkpoint PostgreSQL và API `79aba235ac46ddb7561aa5725a954ff3af02143f`. Chỉ chạy bằng cụm thử. Không kết nối Pages, đăng worker, đồng bộ tủ cũ hay chuyển đổi tám mã FL.

## Chạy thử trên máy riêng

Dùng shell riêng, PostgreSQL 16, Python 3.12, OpenSSL và Node 24 nếu chạy hồi quy cũ. Tạo cụm hoàn toàn mới theo [hướng dẫn R2a](r2a.md) đến dòng trap, giữ biến môi trường và virtualenv. Chỉ dùng dữ liệu giả. Chạy từng lệnh riêng tại gốc repo trong shell đó. Khi kết thúc, thoát shell để dọn cụm. Không dùng --disposable trên cụm chung, kể cả khi cổng kiểm tra cho qua.

```bash
"$work/venv/bin/python" -u r2a/check.py --disposable
"$work/venv/bin/python" -u -m r2b.check --disposable
"$work/venv/bin/python" -u -m r2b.demo --disposable
```

Trong terminal riêng, tự chọn 12 ký tự mẫu. Không dùng mật khẩu hay bí mật thật. Terminal không hiện nội dung. Dùng trình duyệt thử riêng, mở đúng địa chỉ 127.0.0.1 có cổng ngẫu nhiên vừa in ra. Chứng chỉ tự ký chỉ dùng cho phiên này. Không cài chứng chỉ vào kho tin cậy. URL thứ hai mở thẳng mã mẫu. Ctrl+C khi xong. Không xuất dữ liệu ra ngoài.

1. Nhập `D1 0000 0000 00001 01`, chọn ảnh DOPFRESH-R2a-QR.png hoặc mở đường dẫn thứ hai. Cả ba cùng một serial. QR chứa `https://r2.example.invalid/r2/v1/D1-0000000000001-01`. Không truy cập .invalid. Ứng dụng xác thực toàn chuỗi bằng bộ phân tích R2a, rồi chỉ dùng path cục bộ. Trình duyệt có thể chuẩn hóa URL trước HTTP. Không coi địa chỉ gõ vào thanh trình duyệt là bằng chứng về byte QR ban đầu.
2. Chọn Mai hoặc Lan ở Nhà Lá. Điền tên món mẫu. Ngày mua, ngăn, hạn ghi trên bao bì, khối lượng, nơi mua và tên riêng có thể thiếu. Nhập mã dưới lớp che. Chỉ nút Kích hoạt giấy thử trên màn kiểm tra mới gửi yêu cầu gắn. Khi chưa nhận được phản hồi, thử lại tại đó để giữ cùng UUID. Khi quay lại, nhập lại mã ẩn. Nếu đã thành công, mở QR trong cùng hộ sẽ thấy thông tin món.
3. Đăng xuất, mở cùng mã bằng Minh để xem tóm tắt. An và Bảo thuộc Nhà Sen, không được thấy món Nhà Lá. Thành viên chỉ xem không thể kích hoạt. Không hiện mã ẩn trên ảnh mẫu. Không giả lập kết quả màu hay tính độ tươi.

### Kiểm giao diện

Trong cùng shell, sau khi dừng demo, dùng Chromium và tệp nhãn R2a đã bàn giao. SHA256 PNG là `88dbfed2d773e75d7019044e6c9e644764228b5ba268dd294f1f82d1f2edb69b`.

```bash
"$work/venv/bin/pip" install playwright reportlab
export CHROME=/path/to/chromium LABEL_PNG=/path/to/DOPFRESH-R2a-QR.png
"$work/venv/bin/python" -u -m r2b.browser --disposable
```

Ảnh ở dist/r2b. Không bật trace DOM, ghi request hoặc ghi video lúc nhập mã. CI PostgreSQL dùng r2b/check.py. Bài Playwright R2b chạy cục bộ. Hồi quy trình duyệt trước đó vẫn do freshleaf.yml kiểm.

## Hợp đồng và ranh giới quyền

- site.py chỉ phục vụ danh sách tài nguyên tĩnh cố định trên HTTPS 127.0.0.1. HTTP chỉ dùng trong test API nội bộ. GET đường dẫn D1 qua fetch trả duy nhất message công khai như R2a, cùng kết quả trước và sau gắn. Điều hướng hợp lệ nhận trang rỗng dữ liệu riêng. Mã chưa có, bị hủy hoặc sai cho thông báo chung. Không GET nào gắn giấy hoặc đăng nhập.
- GET /bootstrap cấp nonce trước đăng nhập hoặc lấy CSRF gắn cookie. POST /lookup nhận mode manual hoặc qr và value. POST /login nhận đúng persona thuộc danh sách mẫu cố định. POST /logout nhận đối tượng rỗng. Chọn persona là giả lập xác thực có chủ đích. Người nào vào được máy thử cũng có thể chọn bất kỳ tài khoản mẫu. Không có nhà cung cấp danh tính thật.
- Cookie phiên 256 bit ngẫu nhiên, tên riêng theo cổng và hậu tố ngẫu nhiên cho mỗi lần mở máy chủ, host-only, HttpOnly, SameSite=Strict, Secure và tiền tố __Host- trên HTTPS. Chỉ lưu SHA256 của token phía DB, hết hiệu lực sau 15 phút. Sau đăng nhập đổi token và vô hiệu hóa phiên cũ. Cookie không được cách ly theo cổng bởi trình duyệt, nên chỉ dùng máy và hồ sơ cô lập. Xác minh Host và Origin chính xác, CSRF cho POST, không cho CORS hay header chọn vai trò. JSON UTF-8 tối đa 2048 byte, cấm khóa lặp và trường ngoài hợp đồng. no-store, no-referrer, không cache riêng, không log request.
- POST /context nhận serial hoặc chuỗi rỗng, trả actor mẫu, hộ, vai trò và food cùng hộ hoặc null. Không trả biên nhận của người khác. POST /claim chỉ nhận serial chính tắc, op UUID v4, proof và food. Food có đúng bảy chuỗi name, bought, place, expiry, grams, shop, alias. Chuẩn hóa NFC, bỏ khoảng trắng hai đầu. Tối đa 64 ký tự mỗi trường. Ngày ISO, khối lượng số nguyên dương tối đa sáu chữ số. place nhận chuỗi rỗng, cool, frozen, room hoặc other. Bắt buộc tên. Không suy ngày hoặc hạn từ màu.
- Proof gồm 12 ký tự ASCII Crockford liền hoặc ba nhóm bốn ký tự, cùng dấu cách hoặc cùng dấu gạch ngang. Chấp nhận chữ thường, I và L thành 1, O thành 0. Không nhận U. Chỉ truyền qua thân POST. BFF dùng HMAC R2a theo serial và phiên bản khóa rồi compare_digest dưới khóa DB. Khóa cũ chỉ xác minh. Thiếu khóa thì từ chối. Dấu vân tay riêng là HMAC-SHA256 với khóa độc lập trên JSON chuẩn hóa gồm claim-v1, hộ do DB trả, serial, food và phiên bản, tiếp theo NUL và MAC đã xác minh. Không lưu mã ẩn, không trả MAC hay dấu vân tay. Kết quả chỉ có op và foodId. Mất ACK có thể thử lại cùng nội dung, thao tác và mã.
- Browser chỉ giữ thông tin nhập trong RAM của trang. Đổi trang, logout hoặc chuyển tài khoản xóa proof. Tab khác báo đổi phiên qua BroadcastChannel. Khi rời trang, che và bỏ nội dung riêng. Khi quay lại kiểm phiên, số thế hệ yêu cầu và đối chiếu lại ngữ cảnh trước khi vẽ thông tin. Không có thông báo thu hồi liên tục từ máy chủ. Dữ liệu đã hiển thị có thể còn trên màn đến lần kiểm tiếp theo. Không khẳng định BFCache thật nếu persisted=false.

## Khóa, quyền DB và hoàn tác

1. bind_owner và bind_api không được đăng nhập. bind_server là login riêng không sở hữu bảng và không vượt RLS, chỉ được thực thi các hàm cần thiết. Tám bảng FORCE RLS. Không cấp EXECUTE cho PUBLIC. SECURITY DEFINER cố định search_path, tham chiếu tên đầy đủ. Mọi thao tác DB của ứng dụng đi qua server. Hàm đăng nhập mẫu và quyền đọc MAC theo challenge là đặc quyền của server. Người có credential bind_server có thể mạo danh fixture và tự dùng lại MAC. Không được giao credential này cho trình duyệt hoặc client SQL. Không có cờ verified do khách cung cấp.
2. Claim khóa advisory actor/action/op, phiên và con trỏ quyền hiện hành FOR SHARE rồi nhãn FOR UPDATE. Phiên gắn grant_id, phiên bản và hộ. Đổi quyền ghi vào history và cập nhật con trỏ member. Thu hồi khóa hàng member. Không khóa nhãn trước member. Logout khóa phiên. Kiểm lại MAC, phiên bản, trạng thái issued và quyền trong cùng giao dịch. Khi có biên nhận, chỉ đúng actor, hộ, grant_id, phiên bản và dấu vân tay mới nhận lại kết quả. Cùng hộ sau khi tham gia lại chỉ còn quyền xem tóm tắt theo quyền mới.
3. binding.serial là khóa chính duy nhất toàn DB. Không đặt UNIQUE(food_id). FK ghép kiểm cùng hộ, FK ngược hoãn tới commit bảo vệ món đầu tiên. Ghi food, binding, receipt và audit trong một giao dịch. Không cấp quyền sửa hoặc xóa cho luồng này. R2b bổ sung UNIQUE(serial,state) trên df.label và FK cố định issued. Void R2a giữ thứ tự khóa phát hành cũ, cập nhật cùng hàng nhãn. Void thắng thì challenge không thấy nhãn. Claim thắng thì FK chặn void. Không có chức năng thu hồi sản phẩm.
4. Migration chạy trong DB mới sau R2a. Chạy down.sql R2b trước down.sql R2a. Gỡ schema household, policy và ràng buộc bổ sung cùng vai trò thử. Harness thử cả áp dụng lại, so vai trò trước và sau. Không áp dụng trên DB dùng chung hoặc chứa dữ liệu cần giữ. Hoàn tác mã bằng đóng PR chưa phát hành hoặc revert hai commit riêng sau #23.
5. Các khóa và phiên chỉ có giá trị trong môi trường thử, chưa có cơ chế bảo quản khóa, khôi phục sau restart, định mức truy cập, chống dò phân tán hoặc quản lý phiên production. Cần lịch sử grant_id của bên phát hành trước khi thay quyền thật. Không có R2c, UI mời hoặc thu hồi, dữ liệu thật, lưu riêng ngoại tuyến, đo màu, hiệu chuẩn hay xác nhận giấy vật lý.

### Kiểm tra trước khi hiện phiếu

BFF tạo `epoch` bằng HMAC-SHA256 với khóa ngẫu nhiên riêng trong RAM, miền `DOPFRESH/context/v1\0`, digest phiên, UUID quyền và phiên bản quyền 4 byte. BFF bỏ hai trường nội bộ trước khi trả JSON. Epoch chỉ dùng so sánh, không cấp quyền. Mỗi lần đọc vẫn kiểm phiên và quyền hiện hành trong PostgreSQL. Trước khi vẽ, trang kiểm lại tuyến, lượt mở, CSRF, người, nhà, vai trò và epoch qua yêu cầu mới. Khi phiên đổi, trang bỏ nháp và mã, yêu cầu mở lại. Quyền vẫn có thể thay đổi sau lần kiểm cuối. Hậu tố cookie tránh hai máy chủ thử ghi đè nhau, không chống máy chủ độc hại cùng host.

Playwright giữ phản hồi cũ qua đăng xuất và đăng nhập lại hoặc cấp quyền G2 cho cùng người, rồi kiểm thay đổi DOM và từng khung hình. Hai máy chủ HTTP dùng chung hồ sơ. Video thử dùng canvas và jsQR thật với QR ngoài, sai checksum rồi đúng. Nếu Chromium không chuyển sang ẩn, log đánh dấu sự kiện mô phỏng. Không suy ra kết quả trên camera vật lý hoặc BFCache từ Back thông thường.

Ngày mua và hạn được phép bỏ trống. Trước khi xem lại, trang dùng ngày Việt Nam từ đồng hồ thiết bị, máy chủ vẫn kiểm độc lập. Trình chọn ngày theo trình duyệt, phiếu hiển thị ngày/tháng/năm. Thử ở 16:59:59 và 17:00:00 UTC, kiểm ô nhận focus, trạng thái chờ và gửi lại cùng thao tác sau khi mất phản hồi.
