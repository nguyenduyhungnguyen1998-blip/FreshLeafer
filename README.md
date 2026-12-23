# Freshleaf 5.1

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
- `python build.py` với Python 3.9+ tạo `dist/Freshleaf-5.1.html` chạy độc lập và `dist/qa.html` để kiểm tra. Không cần thư viện ngoài.
- Mở `dist/qa.html`, chờ tiêu đề PASS hoặc FAIL, đọc kết quả từng lỗi trong console. Dùng hồ sơ trình duyệt thử riêng. Lặp ở kích thước trong `docs/verification.md`. Thử nghiệm chạy dữ liệu tạm, dùng khóa tùy chỉnh riêng.

Mỗi bản mới phải giữ ưu điểm đã nghiệm thu. Dùng `docs/checklist.csv` để theo dõi theo từng mã. Không bỏ chức năng hoặc hiệu ứng đã duyệt khi chưa có quyết định của người phụ trách sản phẩm.
