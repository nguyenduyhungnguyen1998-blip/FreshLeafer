# R5c · Tủ và giấy thử

Nhánh thử độc lập dựa trên #32 `ec05d5995e3f040d85788e7a3576c8196945ff01`. Chỉ dùng HTTPS loopback, cụm PostgreSQL dùng một lần và dữ liệu giả. Đích deploy phục vụ so sánh CI của cả chuỗi. Chưa duyệt phát hành.

## Cách ghép và hoàn tác

`r5c.site.local_site` dùng điểm mở rộng của R3b1. Hàm present gọi R4 trước, so 19 đường dẫn với 18 dòng SHA-256, kể cả hai phản hồi riêng cho / và /invite. Mỗi đoạn dưới đây phải có đúng một lần trong tệp được chỉ định. Thiếu tệp, sai băm hoặc sai số lần đều dừng trước khi phục vụ. Chỉ nối CSS sau cùng. Kiểm thử screens lấy lại phản hồi HTTP và so từng byte với bản gốc cộng đúng phần thay thế.

Để hoàn tác, dừng sandbox, bỏ cụm thử và khởi chạy lại với `r4.site.local_site` từ #32 trên cụm thử mới. Kiểm lại PINS. Không có chuyển đổi dữ liệu, cờ bật trên Pages hay bước phát hành.

## Quyết định hiển thị

Ở 320 × 568, bản gốc bắt đầu ở y 343,375. Chiều cao thay đổi theo món đầu do thứ tự mã của dữ liệu thử. Chọn thẻ chữ gọn. Một vạch theo nơi cất sẽ lặp lại thông tin và có thể bị hiểu là đánh giá màu. Giữ nơi cất thật bằng chữ, giữ chấm màu quan sát nếu có, không suy loại món từ tên. Thẻ tự cao theo biệt danh, ngày, nguồn và giờ lưu. Không cắt để đạt 160 px. Tên đậm hơn mã. Bốn bộ lọc còn nguyên. Bản tạm không dùng bộ chọn CSS của Tủ trực tuyến.

Giữ ảnh thực phẩm tại trang mở giấy. Trên màn rộng, khi đã có mã, thay ảnh minh họa lặp lại bằng bảng mã nền nhạt. Giữ nhãn và thứ tự bàn phím. Trạng thái nhập nhanh nằm sau ô nhập theo lưới khi mở, vẫn là nút DOM nhận tiêu điểm cũ khi gập. Giữ bộ chọn ngày bản địa của trình duyệt. Dòng ngày ở gợi ý và phần xem lại dùng ngày thật theo ngày/tháng/năm. Không ép định dạng của điều khiển bản địa. Không thêm chuyển động. Bản thử có vòng chọn, kính lúp và phản hồi viền ở bước xem lại. Không bổ sung hoặc tuyên bố có tia quét hay ảnh bay.

## Các thay đổi nguyên văn

Cột cũ là điểm neo chính xác trong phản hồi #32. Hai chỗ báo dài chỉ đổi giá trị hiển thị ở phép gán. Bộ phân tích và giới hạn gốc giữ nguyên.

| Tệp | Cũ | Mới | Lý do và điều kiện giữ nguyên |
|---|---|---|---|
| `/page.js` | `Quét QR để mở phiếu. Mã dưới lớp che dùng để kích hoạt giấy thử.` | `QR chỉ mở phiếu, không đọc màu. Mã kích hoạt ở dưới lớp che.` | Tách QR và ô màu, giữ hướng dẫn tìm mã. |
| `/page.js` | `Gắn giấy với món` | `Mở giấy thử bằng mã kích hoạt` | Cùng tiêu đề cho giấy ngoài nhà và giấy mới. |
| `/page.js` | `Gõ vài thông tin hoặc điền từng ô. Chỉ cần tên món và mã kích hoạt.` | `Chỉ cần tên món và mã kích hoạt. Có thể điền từng ô.` | Giữ hai trường bắt buộc. |
| `/page.js` | `Chưa có phiếu trong nhà` | `Chưa mở được phiếu` | Quyền xem không xác nhận tình trạng giấy. |
| `/page.js` | `Mỗi giấy chỉ gắn với một món. Hãy kiểm tra đúng món và đúng nhà.` | `Mỗi giấy chỉ gắn một gói. Kiểm tra đúng nhà, đúng gói. Đổi hoặc chia gói cần giấy mới.` | Giữ bước kiểm tra trước khi kích hoạt. |
| `/quick.js` | `Nói hoặc gõ vài thông tin` | `Nhập nhanh` | Một gói mỗi lần. |
| `/quick.js` | `Có thể dùng mic trên bàn phím nếu có. Nhập mã kích hoạt ở ô riêng.` | `Dùng mic bàn phím nếu có. DOPFRESH chỉ nhận chữ. Nhập mã kích hoạt ở ô riêng.` | Không hứa về xử lý của bàn phím. |
| `/quick.js` | `Điền thông tin` | `Xem gợi ý` | Chưa điền vào phiếu. |
| `/quick.js` | `Áp dụng vào ô trống` | `Điền vào ô trống` | Giữ nguyên ô đã có nội dung. |
| `/quick.js` | `reset();status.textContent=tooLong` | `reset();status.textContent='Quá dài. Rút gọn còn một gói, dưới 240 ký tự.'` | Nhập đủ 240 thì từ chối. |
| `/quick.js` | `   status.textContent=tooLong` | `   status.textContent='Quá dài. Rút gọn còn một gói, dưới 240 ký tự.'` | Dán quá giới hạn cũng từ chối. |
| `/paper.js` | `Màu không cho biết độ tươi hay an toàn.` | `Màu không cho biết độ tươi, hạn dùng hay độ an toàn.` | Giữ cảnh báo chỉ lưu một lần cạnh nút. |
| `/paper.js` | `Màu giấy không cho biết món còn tươi hay an toàn để ăn.` | `Màu chỉ để đối chiếu, không xác định độ tươi, hạn dùng hay độ an toàn.` | Tách màu đã lưu và hạn bao bì. |
| `/family.js` | `Liên kết chỉ dùng một lần, trong 15 phút.` | `Lời mời dùng một lần, có hiệu lực 15 phút.` | Không đổi thời hạn hay quyền. |
| `/temporary.js` | `Khi mất mạng, thay đổi ở nhà hoặc việc thu hồi quyền có thể chưa đến.` | `Khi mất mạng, bản này có thể chưa cập nhật thay đổi trong nhà hoặc việc thu hồi quyền.` | Giữ giới hạn 5 phút, một tab và xóa khi rời tủ. |

## Các điểm giữ nguyên

| Màn và điểm đối chiếu | Cũ và mới | Kiểm tra ý nghĩa |
|---|---|---|
| Trang đầu #camera, #upload, #serial, #signIn | Quét mã QR, Chọn ảnh QR, Hoặc nhập mã trên giấy, Vào tủ · Đăng nhập thử | Một nút chính. QR không đọc màu. |
| Lỗi QR và #login | Chưa nhận ra mã này. Đăng nhập thử để mở giấy thử này | URL trực tiếp, QR từ camera hoặc ảnh, gõ mã đều giữ nguyên D1 qua đăng nhập. Camera từ chối vẫn chọn được ảnh và gõ mã. |
| #entry, #proof, #confirm | Xem lại phiếu, Kiểm tra phiếu, Đang kích hoạt… | Mã dưới lớp che nhập riêng. So hai trường hợp ngoài nhà và chưa gắn. Giữ thông báo thất bại chung và yêu cầu xác nhận lại khi mất phản hồi. |
| #phrase, #quickStatus, #proposals | Thông tin một gói, Xem lại gợi ý, Giữ nguyên các ô bạn đã điền. | Gợi ý không gửi yêu cầu, không tự điền. Chấp nhận dưới 240. Gõ Enter trong ô không kích hoạt. Từ vựng hữu hạn, tiếp tục cho điền tay. |
| #boughtHint, #expiryHint, .bag | Có thể để trống. HSD trên bao bì | Ngày mua và hạn riêng. Không suy từ màu, chỗ cất hay thời gian lưu. |
| #read, #choose, #manualColor, #unknown | Đọc ô màu, Chọn ảnh có sẵn, Tự chọn màu, Không rõ màu | Camera màu từ chối thì ảnh lên trước. Không rõ không sinh quan sát. Giữ vùng chọn và B0. |
| #use, #seal, .note | Xem lại màu, Chốt màu, Chỉ lưu một lần, không thể sửa. | Xem lại không ghi. Tiêu điểm H1, chỉ chốt tường minh. |
| #checkSeal, #retrySeal, #savedTime | Chờ xác nhận lưu màu, Xem lại màu đã gửi, Lưu lúc | Không tự gửi lại. Giữ nguồn, giờ Việt Nam, đối chiếu hai túi, không hiện HEX. |
| #find, .stats, .scope, #result | Xem hạn, Xem chỗ cất, Chưa đọc, Đã lưu màu, Cả nhà, Kết quả lọc | Số nhóm toàn nhà có thể trùng. Kết quả theo giao các điều kiện và số trả về riêng. Giữ thông báo Tủ nhà mình còn trống và Không tìm thấy món. |
| #permission, #accept, #confirmFamily | Chỉ xem, Cùng quản lý, Thu hồi lời mời, Gỡ khỏi gia đình | Kiểm quyền chủ hộ. Hết hạn, sai người và lời mời không dùng được có phản hồi chung. |
| #keep, #reveal, #leave, #recheck | Đang mất mạng · Chỉ xem, Bản cập nhật lúc, Chỉ một phần tủ, Chưa có màu trong bản này | Tự chọn giữ trong RAM một tab tối đa 5 phút, ngày hạn tuyệt đối, 100/120, không suy tình trạng mới. Kiểm tra lại quyền trước khi xem trực tuyến. |

## Chạy lại

Dùng môi trường và các phiên bản trong .github/workflows/r5c.yml. Chạy `node r4/check.mjs`. Mỗi giá trị R5C_SUITE dùng cụm mới rồi chạy `python -u -m r5c.browser --disposable`. Giữ nguyên chốt bảo vệ R2a.

- screens chụp cùng dữ liệu trước và sau ở 4 kích thước, hai mức CSS zoom, hai chế độ chuyển động. Đo sau khi phông tải xong. Kiểm giữa, bốn cạnh cách 3 px và bốn góc cách 6 CSS px trong đường bo. Điểm ngoài màn hình ghi null trong lúc chuyển, sau cuộn phải trúng đủ. Chỉ bộ đo cuộn trang.
- proxy chạy 40 lượt có kịch bản và kiểm ghi đúng một lần. entry kiểm nhập, độ dài, thu hồi quyền, mất phản hồi. family dùng hai phiên riêng và kiểm lời mời. Khi thoát lời mời sai người, thành viên trở lại Tủ theo R3a.
- security chạy tìm kiếm, quyền, 36 lần đổi phiên hoặc quyền, 4 truy vấn trễ, 10 ca chồng lấn gồm 6 ca mất phản hồi và 6 ca tham gia muộn riêng. ram chạy 27 ca, 17 ca nhiều tab và 5 lịch sử.
- Xem dist trong từng hiện vật CI. Thời gian là thời gian kịch bản. Chưa xác nhận tập kín 20 câu của QA, trải nghiệm khách hàng, thiết bị, mic, camera thật, BFCache phục hồi thật, xác thực thật hoặc hiệu chuẩn. Giữ cổng kiểm độc lập A và B.

## #33 · Hai cảnh báo trước khi xác nhận

So với 9406dbc9816e2683835a16fe6cba5079a5b3bfa6, chỉ thay hai câu hiển thị. Bảng phía trên vẫn lấy văn bản #32 làm điểm neo.

| Phản hồi | Tại 9406dbc | Sau sửa | Ý nghĩa |
|---|---|---|---|
| /paper.js | Màu không xác định hạn dùng hay độ an toàn. | Màu không cho biết độ tươi, hạn dùng hay độ an toàn. | Nêu rõ cả độ tươi trước khi chốt. Giữ nguyên câu chỉ lưu một lần và giới hạn sau khi lưu. |
| /page.js | Kiểm tra đúng nhà, đúng gói. Đổi hoặc chia gói cần giấy mới. | Mỗi giấy chỉ gắn một gói. Kiểm tra đúng nhà, đúng gói. Đổi hoặc chia gói cần giấy mới. | Nhắc quan hệ một giấy với một gói ngay trước khi kích hoạt. |

Nhóm screens chạy thêm r5c/warnings.py. Bộ kiểm đảo riêng hai câu trong bộ nhớ để so băm danh mục 19 phản hồi HTTP của 9406dbc. Khi có máy chủ đối chứng, bộ kiểm còn so từng byte và chụp cả hai bản trên cùng dữ liệu giả. Không đổi PINS. Tệp warning-hits ghi tọa độ và chín điểm trên từng phần tử sau cuộn. warning-motion ghi khung hình từ thao tác xem lại. warning-state ghi số liệu PostgreSQL, nguồn, giờ và kiểm tra không gửi claim hay seal khi nhấn Enter ở tiêu đề rồi quay lại.
