# R5a · Tủ nhà mình

Chỉ dùng trong sandbox HTTPS và PostgreSQL trống, nối draft #29 tại
`5154eab981fafc4889b1e05b984945320317b1ee`. Không triển khai Pages.

## Quan sát trước khi sửa

Chromium 140, phông đã tải, scrollY = 0. Ở 320×568, 390×844, 768×1024 và
1366×936, mép trên thẻ đầu ở 733,75 / 689,42 / 549,67 / 525,67 px.
Ở 320 px, tiêu đề, nút mở giấy, tìm và nơi cất xếp dọc. Lời mời giữ bản tạm
đứng trước bộ lọc nhóm. Phóng to CSS 200% làm tràn ngang 131 và 126 px ở hai
màn nhỏ trên máy thử. Tủ này vốn không dựng biểu đồ hay ảnh hero của trang khác.

## Thay đổi

- Đặt “Mở giấy thử” cạnh tiêu đề. Giữ đường quét, nhập mã và mở phiếu.
  Khi có điều kiện lọc, dành chỗ cho nút Bỏ lọc. Mỗi thẻ vẫn có mã đầy đủ.
- Số của cả nhà lấy nguyên total_household và counts. Một món có thể ở nhiều
  nhóm. Kết quả lọc lấy matched_total, nêu riêng returned khi has_more.
  Vùng trạng thái tồn tại trong vòng đời màn Tủ, xóa khi chờ và chỉ điền lại
  sau khi qua các bước kiểm tra của #29.
- Đặt lời mời và cảnh báo gốc sau hai món đầu hoặc sau kết quả nếu ít hơn.
  Phần tử bao có role none. Đếm món bằng [data-open] hoặc vai trò listitem.
  Giữ nguyên nút, sự kiện và thời hạn. CSS chỉ khớp khi có biểu mẫu online.
- Hàm ghép tài nguyên của #29 nhận thêm callback tùy chọn sau tất cả các chốt.
  Chỉ r5a.site truyền callback. Chốt tiếp SHA-256 của pantry.js đã ghép và
  yêu cầu mỗi điểm thay duy nhất. Không sửa nguồn pantry.js, temporary.js,
  page.js, SQL, worker hoặc mã ứng dụng độc lập.

## Chạy lại và hoàn tác

Theo docs/r2a.md, tạo cụm riêng, trống, dùng một lần. Dùng phiên bản công cụ
trong .github/workflows/r5a.yml. Từ gốc repo, chạy tuần tự trong môi trường
PG đã kiểm tra.

```sh
python -u -m r3b1.check --disposable
python -u -m r5a.browser --disposable
```

Chỉ khi dùng headless shell cục bộ thiếu ánh xạ phông mặc định, đặt R5A_CHROMIUM
bằng đường dẫn shell. Khi đó cả hai site cùng dùng phông hệ thống DejaVu cho
các họ chung, giữ nguyên Manrope và Lora của ứng dụng. CI dùng Playwright mặc định.

Đọc dist/r5a/cases.jsonl cùng các ảnh và JSON trong before, after. Tên ảnh
gồm chiều rộng và hệ số zoom. Tọa độ lần lượt là x, y, rộng, cao và kết quả
kiểm tra tâm trong viewport bằng elementFromPoint. Các nút ngoài màn hình
cho kết quả false. Hai cột cuối controls là chiều cao và rộng trước zoom.
Các mã đều là dữ liệu thử. Không có kết luận từ màu, thử thiết bị vật lý,
trình đọc màn hình hay xác nhận người mua.

Để hoàn tác, dừng sandbox, bỏ cụm dùng một lần, chạy lại r3b1.site của #29
trên cụm mới. Có thể đảo riêng commit R5a trên nhánh thử nếu được duyệt.
Không cần thay dữ liệu, hạ schema, đẩy lại lịch sử hoặc thay bản công khai.
