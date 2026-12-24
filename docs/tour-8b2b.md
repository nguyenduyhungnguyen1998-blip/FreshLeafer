# 8B2b · Khám phá từng bước

Nền #10 `98cd6676238f4e388eb74f75616f8aeea10a6658`. Giữ #7–10, chỉ chạy CI trên PR nháp về deploy.

## Đối chiếu trước khi viết mã

Trên [TVN](https://nguyenduyhungnguyen1998-blip.github.io/Bainopkhkt/), mở How to use, chọn Full guided tour, xem điểm di sản rồi Next sang tìm kiếm. Một đích, thẻ gần đích, tiến độ 1/13, focus ở Next và lối bỏ qua dễ tìm. Ảnh đầu có dải tối cắt ngang vùng sáng. Freshleaf dùng một bóng ngoài theo biên đích, không chia nền thành nhiều mảnh.

Freshleaf đã có Hướng dẫn theo ngữ cảnh với năm mục, một mục lịch sử cùng URL, phím Esc, trả focus và cơ chế xử lý thay đổi từ tab khác. Mở phiếu hoặc thay route trực tiếp sẽ dựng lại biểu mẫu. Vì vậy giữ nguyên trang bên dưới và dùng chính hộp hướng dẫn để tập. Không mở camera hay tự bật hướng dẫn.

## Phạm vi nghiệm thu

1. Nhận ra nút Đọc giấy thử ở tủ.
2. Tìm QR trên ảnh có sẵn và hiểu cách mở phiếu.
3. Tập đọc ô tím bên cạnh QR.
4. Xem nguồn màu mô phỏng và giới hạn của kết quả.
5. Phân biệt ví dụ minh họa với phiếu, kết thúc trước khi lưu.

Dùng lại thành phần giao diện và ảnh có sẵn. Mọi thao tác tập chỉ tồn tại trong hộp thoại. Không sao chép rồi ghi trả kho dữ liệu. Mục tiêu 60–90 giây cần kiểm chứng với người dùng. Kiểm lấy mẫu vị trí, bàn phím, thu phóng, chế độ giảm chuyển động, quay lại, nháp và hai tab bên cạnh bộ hồi quy nền.

## Ứng viên hướng dẫn tương tác

Bản triển khai dùng hộp Hướng dẫn hiện hữu, không phải spotlight toàn trang hay tour lưu phiếu. Nút Khám phá chỉ xuất hiện trong Tủ mẫu/Tủ của tôi khi không có thao tác đang mở. Các chặng dùng ảnh có sẵn và bảng màu mẫu, không gọi camera hay tác vụ lưu, không tái tạo trang bên dưới. Bản luyện tập có 5 chặng, người dùng tự mở, có Bước trước, Về hướng dẫn và Đóng. Khi ảnh lỗi, người dùng có thể đọc tiếp, không còn đích giả.

Kiểm thử `tests/tour.js` trong `tests/browser.mjs`: 4 viewport × 2 mức OS motion × 2 tủ, giữ nguyên URL/history, dữ liệu, trang và focus sau kết thúc hoặc Back/Forward; không tự mở, không yêu cầu quyền camera, không ghi kho. Các kiểm định thiết bị/người dùng thật và spotlight bám trực tiếp giao diện vẫn chưa thực hiện. Giữ nguyên thuật toán màu đang chạy và toàn bộ kiểm thử hồi quy trước đó.

Vòng kiểm bổ sung phát hiện focus có thể nằm ngoài khung trên cửa sổ thấp. Bản sửa giữ focus ở tiêu đề bước khi nút hành động chưa hiện đủ; Tab đưa nút vào vùng nhìn thấy bằng cuộn riêng hộp thoại. Kiểm thực 320×390, 390×320, 320×568, 390×844 và mô phỏng thu phóng CSS 200% (640×780, 780×640) bằng phím thật, không cuộn trước từ mã kiểm thử. Đây không phải xác minh trên điện thoại hoặc với người dùng khiếm thị thật.

Khi đổi hướng màn hình sau khi đã focus, tour chỉ cuộn đủ trong hộp thoại để giữ nguyên đích đang focus. Kiểm thêm 5 bước × 3 lần đổi kích thước 390×844 → 390×320 → 320×390 → 390×844; listener được hủy khi đóng, hoàn tất, quay lại hoặc trở về FAQ.
