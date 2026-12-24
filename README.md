# Freshleaf · 8B1b, chờ nghiệm thu

PR nháp 8B1b xếp sau #7 (`370dfd8`), cùng hướng về deploy `650287e209e6aa90ff13d543596c431147628061`. Giữ nguyên Pages. Chỉ phát hành sau khi chủ dự án duyệt và các kiểm tra bắt buộc đạt. Không có lệnh deploy trong workflow. Tên job cần chọn là `Freshleaf regression` của GitHub Actions, workflow `Freshleaf PR`. Kiểm tra kết quả ở PR nháp. Không bật tự động hợp nhất.

Chạy `python3 build.py` để tạo `dist/Freshleaf-8B1b.html`. Khi mở tệp trực tiếp, chọn ảnh có sẵn hoặc bộ chọn chụp của hệ điều hành. Để thử video thật trên máy phát triển, chạy `python3 -m http.server 8080 --bind 127.0.0.1` ở thư mục này rồi mở http://localhost:8080/ . Trên điện thoại cần một trang HTTPS được cấp quyền camera. Không gửi ảnh ra ngoài. Mã trực tiếp dùng dạng #FL-1AFE3451. Nút quét QR trong mục Đọc giấy thử là tùy chọn. Chỉ nhận mã FL và liên kết đúng trang. Nhãn một lần hiện chỉ kiểm tra trong kho cục bộ. Không có kết luận độ tươi.

Bộ kiểm thử dùng Node 24 và Google Chrome. Sau khi build, chạy `node tests/browser.mjs` từ gốc dự án trong môi trường thử độc lập. Dùng hồ sơ trình duyệt tạm, camera ảo, ảnh tổng hợp, đọc dữ liệu QR qua video, thử lỗi quyền, điều hướng, lưu trữ và giao diện. Chế độ LOCAL_QT_CDP chỉ phục vụ môi trường Qt cục bộ dùng một lần, bị cấm trong CI. Không kết nối vào hồ sơ khách hàng. Các tệp docs/verification-b5.txt và docs/receipt-check.csv ghi lại mốc B5. Kiểm thử 7A bổ sung tests/compat.js và các ca trong tests/regression.js, tests/browser.mjs.

## Kiểm tra 8B1a

Mở mới vẫn vào tủ. Chọn “Đọc giấy thử” cho cả mã mới và phiếu chưa đọc. “Thử với mẫu” tập quét, “Xem tủ mẫu” mở tủ. Mục Mã mẫu ở Tủ mẫu giữ các tình huống thử và đặt lại. Hướng dẫn và Cài đặt dùng chung cơ chế đóng, Back và trả focus.

Dùng dạng `https://nguyenduyhungnguyen1998-blip.github.io/FreshLeafer/#FL-<8HEX>` khi kiểm thử. Chưa duyệt in. Không thêm query. Không đưa mã QA vào kho thật.

`tests/routes.js` chạy trên ba cổng localhost riêng. D là mở trực tiếp phần sau dấu # trên trang thử, Q là camera ảo đọc các điểm ảnh QR chứa URL đầy đủ, T là gõ mã. Mỗi thứ tự DQT, QTD, TDQ đi qua đăng ký, hủy đọc, lưu màu và mở lại cả ba cách. So sánh khóa, chuỗi lưu phiếu và nháp khi hủy, mở lại và đặt lại mẫu. Không thay cho thử mở liên kết từ camera của hệ điều hành trên điện thoại.

## Phiếu thử 7A

Giữ nguyên khóa freshleaf-user52:FL-… và chín chỉ số type của B5. Phiếu mới có version 2, foodId, groupId, description và placeKind. Trường fields.source vẫn là tên nơi mua. Ngày mua và khối lượng có thể là null. Khi mở phiếu cũ, chỉ bổ sung dữ liệu trong bộ nhớ, không suy đoán loại nơi mua. Mã nhóm được tra theo foodId, không tra theo mô tả. Dữ liệu chỉ có trên cùng trình duyệt, hồ sơ và nguồn trang. Tệp tải về không tự đọc được dữ liệu của website. Không dùng B5 để đọc phiếu mới.

Trình giải mã dự phòng jsQR 1.4.0 chạy nội bộ. Tệp vendor/jsQR.js giữ nguyên theo https://github.com/cozmo/jsQR/tree/8e6a036beafa7053dd44b1b76ac578d22b1b3311 (blob 99ea9df26907009e5553233ffe03c529c1521739). Giấy phép Apache 2.0 ở vendor/jsQR-LICENSE.txt và trong bản HTML.

## Lịch sử các mốc cũ

# Bước 2 · Đọc vùng ảnh cá nhân

Kế thừa 2a8456c của Bước 1. Chạy python build.py và mở dist/Freshleaf-R1-B2.html. Đối chiếu docs/receipt-check.csv và docs/check-b2.txt. Các hướng dẫn cho bản cũ phía dưới chỉ để tra cứu lịch sử.

Chọn Thêm → Tạo mã thử trong tủ cá nhân → nhập và kiểm tra thông tin → Đăng ký và đọc giấy thử → Chọn ảnh có sẵn. Chạm hoặc kéo vòng vào giữa ô màu. Dùng phím mũi tên để tinh chỉnh hoặc giữ Shift để đi bước lớn. Có thể quay lại đổi vùng cho tới khi lưu. Để xem mô phỏng có vạch quét, vào Tủ mẫu → Quét thử.

Chỉ lấy trung vị từng kênh RGB trong vòng, sau khi trình duyệt giải mã và thu ảnh về cạnh dài tối đa 1400 px. Các ngưỡng từ chối vùng và tên màu là quy tắc hiển thị thử nghiệm. Màu có thể đổi theo ánh sáng, cân bằng trắng và trình duyệt. Không có thang đánh giá độ tươi hoặc AI. Ảnh không được ghi vào phiếu. Đầu vào tối đa 16 MiB, các định dạng phụ thuộc bộ giải mã của trình duyệt. Camera trực tiếp, nhận dạng QR trong web và triển khai Pages nằm ngoài đợt này.

# Đợt thử độc lập · Bước 1

Trên 44da00f. Chạy python build.py để xuất HTML độc lập trong dist. Dùng dist/qa.html trong hồ sơ thử riêng. Xem docs/receipt-check.csv và docs/check-b1.txt. Không triển khai lên Pages. Mỗi tệp HTML có thể có vùng lưu riêng tùy trình duyệt. Lưu tạm giữ thông tin trong thẻ bằng sessionStorage. Xóa phiếu đã chốt chỉ giữ mã và dấu đã dùng cục bộ. Không ngăn tái sử dụng khi đổi thiết bị hoặc xóa dữ liệu web.

# Freshleaf 5.2.1 R1 • Kiểm kê, chưa duyệt phát hành

Chạy python build.py, mở dist/Freshleaf-5.2.1-R1.html. Mã gốc 5.2.1 ở aee6fa4. Không phát triển 5.3. Không đổi bố cục, CSS hay hiệu ứng. Bảo toàn ảnh khi hủy đổi tệp và trả focus cho thẻ cá nhân. Mở docs/checklist.csv để đối chiếu 48 tiêu chí và docs/observations.txt để xem dấu vết. Mã ảnh trong CSV tra trong bản đối chiếu HTML bàn giao riêng. Những mô tả dưới đây là tài liệu nền 5.2.1.

# Freshleaf 5.2.1 | Giấy thử một lần

## Mở tủ và quét thử

Lần đầu mở file, tủ mẫu hiển thị ngay các gói, biểu đồ và bộ lọc. Bấm **Quét thử** để chạy hiệu ứng quét trên ảnh mẫu. Trên điện thoại, bấm **Theo nhóm** để đổi từ biểu đồ hạn sang biểu đồ tròn, bấm **Xem hạn** để quay lại. Chọn một hàng để xem chi tiết.

**Tủ của tôi** luôn mở tủ cá nhân kể cả khi chưa có phiếu. Chọn **Tủ mẫu** để quay lại dữ liệu minh họa. Khi đã có phiếu cá nhân trên cùng nguồn lưu trữ, mở app không kèm mã sẽ ưu tiên tủ cá nhân. Mã in trên giấy vẫn mở thẳng phiếu tương ứng.

## Thử giấy của bạn

Mở index.html hoặc chạy python build.py để lấy dist/Freshleaf-5.2.1.html độc lập. Chọn **Thêm** rồi **Thử với một mã mới**, điền ngày mua, nơi mua và cách bảo quản, rồi chọn ảnh và chạm giữa vùng đổi màu. Chỉ khi bấm **Lưu và khóa kết quả** mới chốt kết quả. Quét lại trên cùng trình duyệt hoặc tìm trong **Tủ của tôi** để xem phiếu. Phần **Thử QR** giữ riêng bản trình diễn cũ với hiệu ứng mô phỏng.

- customer.js quản lý phiếu, chín lựa chọn thực phẩm và mốc bảo quản. Xem [căn cứ, giới hạn và đề xuất nhóm ưu tiên](docs/food-reference.md).
- reader.js đọc trung vị các kênh RGB trên vùng chọn. Nút chụp yêu cầu camera sau nếu trình duyệt hỗ trợ, có thể chỉ mở bộ chọn ảnh. Không tải ảnh lên máy chủ. Không có mô hình AI hoặc ngưỡng diễn giải độ tươi cho giấy thật.
- #FL-7B30A192 là ví dụ phần cuối của URL dùng cho một phiếu. #my mở tủ cá nhân. Phiếu dùng ngày thiết bị, lưu tại localStorage theo trình duyệt và nguồn trang. Khi bộ nhớ không khả dụng, dữ liệu chỉ giữ trong phiên. Không dùng thông tin nhạy cảm trên máy chung.
- Bản thử chấp nhận mọi mã khớp định dạng. Chưa xác thực phát hành, khóa toàn hệ thống, đồng bộ hoặc chống sao chép. Xóa dữ liệu trang, đổi máy hoặc đổi trình duyệt có thể khiến mã mở như mới. Khi bán cần xác thực trên máy chủ, kiểm soát quyền truy cập và thao tác ghi kết quả duy nhất.
- Để in QR sau khi có địa chỉ HTTPS thật, cài ReportLab cho Python, chạy python tools/print_labels.py --base URL_WEB --count 20 --out batch.pdf với URL_WEB thay bằng địa chỉ ứng dụng. Giữ cùng tệp issued.local.txt giữa các lần chạy tuần tự. Mã ngẫu nhiên dùng để phân biệt trong demo, không phải mật khẩu. Chưa triển khai dịch vụ công khai.
- Xem [kết quả kiểm tra 5.2.1](docs/results521.txt). Chạy lại bằng dist/qa.html trên hồ sơ thử. Các kiểm tra chạy ở bộ nhớ tạm, nên cũng cần thử đóng và mở trình duyệt riêng.

## Bản mẫu 5.1 được giữ để đối chiếu

Các mô tả dưới đây về ngày cố định và camera giả lập áp dụng cho mã mẫu ngắn.


Bản trình diễn tiếng Việt cho hành trình từ tem đến tủ thực phẩm. Không cần máy chủ, tài khoản, CDN hay cài gói phụ thuộc để xem.

## Chạy thử

Mở `index.html` trong thư mục gốc. Để thử qua máy chủ cục bộ, chạy `python -m http.server 8000 --bind 127.0.0.1` rồi mở http://127.0.0.1:8000/.

- `#FL-01` mở cá hồi mẫu. Chọn **Thử chụp tem mẫu**, chụp, xem kết quả, lưu rồi vào tủ.
- `#FL-07` mở tem trống. Kiểm tra ngày và tên món trước khi kích hoạt. Thử hai gói cùng tên, phân biệt bằng mã, tên riêng hoặc vị trí kệ.
- `#tu` mở dashboard. Thử lọc, tìm không dấu và mở chi tiết. `#FL-03` là gói quá hạn.
- Nút **?** mở hướng dẫn, bật/tắt rung và chọn mức chuyển động. **Thử QR** cho phép chuyển kịch bản và đặt lại dữ liệu mẫu sau khi lưu.

Dữ liệu được cố định tại 23/12/2026. Không nhập thông tin nhạy cảm. Đây là bản mô phỏng bằng ảnh có sẵn, chưa mở camera thật, chưa nhận diện bằng AI và chưa có đồng bộ hoặc xác thực quyền sở hữu tem. Không dùng màu mẫu để kết luận thực phẩm an toàn.

## Mã nguồn và kiểm thử

- `dashboard.js` quản lý hiển thị danh sách, nhóm và bộ lọc.
- `app.js` điều hướng, lưu cục bộ theo mã, kích hoạt và xử lý kết quả.
- `experience.js` điều phối chuyển cảnh, trợ giúp, giảm hiệu ứng và ghi chú theo gói.
- `theme.css` kế thừa bản 4.16 và chứa thông báo giấy phép OFL. `phase5.css` điều chỉnh bản 5.1. `assets/` gồm ảnh minh họa và phông chữ.
- `python build.py` với Python 3.9+ tạo `dist/Freshleaf-5.2.1.html` chạy độc lập và `dist/qa.html` để kiểm tra. Không cần thư viện ngoài.
- Mở `dist/qa.html`, chờ tiêu đề PASS hoặc FAIL, đọc kết quả từng lỗi trong console. Dùng hồ sơ trình duyệt thử riêng. Lặp ở kích thước trong `docs/verification.md`. Thử nghiệm chạy dữ liệu tạm, dùng khóa tùy chỉnh riêng.

Mỗi bản mới phải giữ ưu điểm đã nghiệm thu. Dùng `docs/checklist.csv` để theo dõi theo từng mã. Không bỏ chức năng hoặc hiệu ứng đã duyệt khi chưa có quyết định của người phụ trách sản phẩm.
