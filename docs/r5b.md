# R5b · Mở đúng giấy, chọn và chốt màu

Chỉ dùng trên HTTPS loopback với PostgreSQL dùng một lần và hồ sơ giả. Nền #30 là 27af8180d145cfe22f870ad14789034d46f6b3be. Bản thử cho phép chọn người dùng mẫu. Không dùng cho dữ liệu thật.

## Phạm vi

- r5b/site.py ghép lớp hiển thị sau r5a.present. Kiểm SHA-256 của page.js, paper.js và app.css đã ghép, sau đó yêu cầu mỗi điểm gắn khớp đúng một lần. Thay đổi nguồn cần đối chiếu lại. Mã gốc và site #30 nguyên vẹn. CSS mới giới hạn ở khung có nội dung ngoài tủ.
- Lối vào tủ dùng lại nút đăng nhập sẵn có, nằm trước ảnh. Quét QR, tải ảnh QR và nhập mã vẫn đi qua cùng đường mở phiếu. Trước khi đăng nhập chỉ nêu việc cần làm. QR nhận dạng giấy, không đo màu và không cấp quyền.
- Trên phiếu, kiểm mã đầy đủ, biệt danh, khối lượng và hạn bao bì trước khi đọc. Chỉ gập các thông tin bổ sung, bỏ dòng trống. Giữ hành động ưu tiên của R3a. Không suy loại thực phẩm từ tên tự do. Không chuyển kết quả giữa hai gói.
- Khi không mở được camera đọc màu, hướng dẫn xuất hiện trước nút chọn ảnh. Có thể thử camera lại, tự chọn hoặc quay lại. Ảnh và vùng chọn vẫn do bộ đọc hiện có quản lý trong tab. Chỉ màn đã xác nhận mới dùng nhãn màu đã ghi nhận. Xem lại không ghi. Chốt màu là thao tác một lần. Tên nguồn và thời gian ghi do luồng cũ cung cấp. Màu chưa hiệu chuẩn không xác nhận độ tươi, an toàn hay hạn sử dụng.

## Đối soát

Dùng cụm thật mới hoàn toàn theo docs/r2a.md với chốt disposable, Node, Python, OpenSSL, psycopg, Playwright Chromium và qrcode như workflow r5b.yml. Chạy lần lượt trong thư mục gốc.

```sh
python -u -m r3b1.check --disposable
python -u -m r5b.browser --disposable
```

dist/r5b/matrix.jsonl ghi 5 tác vụ trên 4 khổ màn hình, mỗi khổ ở zoom CSS 1 và 2. Trước và sau chạy với cùng 120 món giả, 10 gói trùng tên, cùng mã mục tiêu. Người nấu mở tủ và tìm đúng Túi cá 9. Các lối còn lại gồm liên kết QR, ảnh QR, nhập sai rồi sửa sau khi camera từ chối, và xem lại màu từ ảnh rồi chuyển sang tự chọn. Mỗi ca đối chiếu số hàng nghiệp vụ trước và sau. Thời gian tự động gồm cả chờ và chụp ảnh. Không suy ra thời gian, khả năng tự khám phá hay tỷ lệ hoàn thành của khách thật.

transition.jsonl đo từ sự kiện bấm xem lại, kiểm điểm nằm trong màn hình và tiêu điểm. frames.jsonl đo sau khi bộ kiểm thử cuộn tới nút quyết định, lấy 9 điểm mỗi phần tử trên cảnh báo và nút cùng hình học qua các khung. Ở zoom lớn có thể cần cuộn dọc. CSS zoom không thay thế thử pinch zoom, bàn phím ảo hoặc thiết bị thật. Luồng video kiểm bằng canvas tạo luồng hình giả. Motion của trang cũ chạy ở workflow cũ, không gắn hiệu ứng cũ vào sandbox.

r5b/pending.py đối chiếu các ca R2c khi chốt còn chờ, gồm khóa PostgreSQL thật, Quay lại, Esc, hai người ghi, thử lại và phản hồi muộn. Ở ca thoát phiếu, kiểm đích tủ rồi bấm Mở giấy thử để tới màn nhập mã trước khi thả phản hồi cũ. R2c gốc vẫn kiểm đường cũ. Các lượt ghi có chủ đích tách riêng khỏi ma trận.

## Hoàn tác

Ngừng dùng r5b.site, quay lại r5a.site hoặc đảo riêng commit R5b. Không có migration, dữ liệu để chuyển đổi hay thao tác trên Pages. Không dùng PR này để phát hành.
