# P0a · Cổng cục bộ, chưa cho phép triển khai

Bản cha #34 là `4be2cae2cd6272f8c8950f35c0c626db67c1508d`. PR xếp chồng dùng deploy làm đích CI. Giữ nguyên Pages và tám giấy FL cũ. Không nhập dữ liệu V1. Mọi tài khoản, nhãn giấy và gói trong phép thử đều được tạo tạm.

## Ba phần tách biệt

1. Từ checkout sạch, chạy `python -B -m p0a.build` với phụ thuộc trong workflow P0a. Trình dựng kiểm 94 tệp và 19 tài nguyên sau R5d trước khi nối phần xác thực. Trích các hàm nghiệp vụ theo tên, giữ nguyên đường gọi từ claim, seal, pantry và bản RAM tới SQL. Bản dựng dừng khi thư mục đầu ra đã có. Hai HTML có cùng đoạn xóa URL. Chỉ page.js, family.js và đoạn này khác ở phần web tĩnh.
2. Chỉ `dist/p0a/web` là gói chạy ASGI. Dùng Python 3.12 với -B và thư mục chỉ đọc. Đối chiếu SHA-256 manifest từ nguồn tin cậy trước khi nạp mã. App kiểm lại manifest khi khởi tạo. Không chạy server fixture, không có HTTP phát hành giấy, chọn actor hay endpoint quản trị. Chỉ cho phép TLS trực tiếp tại 127.0.0.1 và bên cấp thử ở localhost khác origin. Không có cấu hình mặc định hoặc kết nối tới hệ thống bên ngoài.
3. `001.sql` và checksum ở ngoài web. Đây là bản thảo khởi tạo mới cho cụm tách biệt. Hàm apply nhận kết nối quản trị riêng cùng checksum đã duyệt, khóa giao dịch, ghi phiên bản, chạy lại cùng bản thì bỏ qua. Không có đường down. Bộ thử tự tạo và hủy cụm rỗng trên runner riêng, xác minh data_directory. Chỉ runner tạm cách ly được dùng trust. Tuyệt đối không chạy cluster.sh, SQL này hay các migration sandbox trên managed DB. Không chuyển runner sang môi trường chia sẻ.

## Hợp đồng cấu hình cục bộ

App(config, provider) nhận origin và issuer HTTPS khác host, kid và JWKS công khai đã ghim cho đúng dự án, các khóa riêng 32 byte epoch_v1, csrf_v1, retry_v1, flow_v1 và strip_keys theo phiên bản nguyên dương. Giữ nguyên vật liệu khóa qua lần khởi động lại. Giữ các phiên bản khóa giấy cũ khi còn giấy hợp lệ. Chưa có quy trình xoay đồng thời các khóa v1. Ba DSN tách biệt là bind_server, df_web, gate_auth. Mỗi kết nối kiểm tra current_user, session_user, tư cách thành viên và thuộc tính đặc quyền. Runtime không có quyền trực tiếp trên các bảng. Chỉ tác vụ phát hành riêng được dùng df_a cho lô đã duyệt. Không cung cấp khóa hoặc DSN cho trình duyệt.

Provider thử thực hiện ready() và exchange(code, verifier, callback). Chỉ chấp nhận RS256 theo kid đã ghim, issuer chính xác, audience authenticated, exp, nbf, iat và hai UUID. Subject cùng issuer tra ra actor đã được duyệt. Không lấy quyền từ email, tên hay metadata. Bảng gate.provider_session chỉ được bên cấp thử điền trong test. Phiên phải còn hạn và chưa thu hồi, tài khoản phải bật, grant phải khớp. Không dùng bản sao cũ của bảng này làm bằng chứng live khi tích hợp thật. Mỗi session_id được đổi một lần. Nếu bên cấp lại cùng session_id, phải xác thực mới. Đăng xuất cục bộ hủy quyền của phiên ứng dụng, chưa có đăng xuất bên cung cấp thật.

Bắt đầu bằng POST cùng origin có CSRF. Mỗi lần có state, cookie Lax tách theo luồng và PKCE S256. Lưu digest ràng buộc cookie cũ, đường D1 chuẩn hoặc /, digest lời mời và hạn ba phút. Không gửi lời mời qua state. Callback chỉ nhận code và state theo định dạng cục bộ. Xóa query trước tài nguyên phụ, hoàn tất qua POST trong cơ chế báo đổi phiên của #34. Mã mời gốc được xóa khỏi URL ở đầu trang. Sau xác thực chỉ gửi lại tham chiếu ngẫu nhiên gắn với phiên để xem trước và bấm tham gia. Khi cookie ban đầu đã đổi ở tab khác, luồng cũ phải bắt đầu lại. Không chuyển trạng thái giữa browser. Nếu mất ngữ cảnh, mở lại đường D1 công khai hoặc liên kết mời gốc.

Cổng cục bộ không tin proxy. Từ chối header chuyển tiếp, host sai, origin sai, JSON hoặc cookie trùng và nội dung quá 2048 byte. Không ghi access log hay nội dung xác thực. Giới hạn theo địa chỉ socket và nhóm hành động trong phút của PostgreSQL. Cần đánh giá riêng cơ chế proxy, chống lạm dụng, dọn hàng hết hạn, TLS, log và quản lý khóa trước khi mở staging.

## B cần kiểm tra riêng trước mọi staging

- Chứng minh origin duy nhất, proxy loại bỏ header giả từ client, không ghi cookie, code, query, proof, body hay fragment. Nếu không chứng minh được thì dừng. Cấu hình hiện tại từ chối host bên ngoài.
- Xác nhận dự án, issuer, audience, thuật toán, kid, xoay khóa, định dạng callback và PKCE tương thích. Chứng minh truy vấn phiên còn sống từ nguồn có thẩm quyền tại thời điểm cấp quyền. Kiểm tra signout khi JWT còn hạn, mất kết nối, thu hồi và tái gia nhập. Không thay kiểm tra phiên bằng chỉ giải mã JWT.
- Xác nhận vai trò đăng nhập riêng, session_user không bị pooler thay thế, không có đường SET ROLE hoặc quyền mặc định rộng. Kiểm toán schema, Data API và RPC với anon và authenticated. Không dùng postgres, service_role hay mật khẩu trình duyệt làm quyền chạy. Thiếu bất kỳ bảo đảm nào thì tiếp tục chặn.
- Chỉ chủ dự án duyệt trước cặp issuer và subject, nhãn, quyền, danh bạ theo nhà, lô giấy mới và danh sách đóng. Không tự đăng ký, không thêm người xem vào nhóm hạ tầng. Chưa cấu hình thư, OAuth thật hoặc phục hồi tài khoản.
- Đánh giá riêng camera hệ thống, trình duyệt mặc định, trình duyệt trong ứng dụng, khởi động nguội, BFCache, mất ACK qua proxy và kết nối thật. Không dùng kết quả này để kết luận về người dùng, cảm biến, độ tươi, hạn dùng hay độ an toàn.

## Bằng chứng và quay lại

Workflow tách core, rotation, overlap và bốn kích thước. Bộ 40 lượt dùng HTTPS và callback thật của bên cấp giả. Ảnh trước và sau cùng mã ở màn đăng nhập. Cặp cảnh báo và ảnh Tủ, phiếu, kết quả là bản adapter. Bộ kiểm tra 36 lần đổi và hai nhóm nhiều tab dùng lại thân bài #34 sau khi thay phần chuẩn bị danh tính và ID, giữ các điều kiện kiểm tra. Tạo phiên cho các tình huống này qua hàm xác thực đã ký bên trong tiến trình và đặt cookie trong ngữ cảnh thử để mô phỏng phản hồi xen kẽ. Bốn truy vấn trễ đi qua UI. Thời gian chỉ là số đo kịch bản.

Thử mất ACK giữ phản hồi sau commit, tạo App thứ hai dùng cùng cấu hình và PostgreSQL rồi thử lại cùng operation. Đây là hai instance trong một tiến trình. Chưa chứng minh restart máy chủ bên cung cấp. Quay về #34 bằng cách dừng runner và đóng PR. Không thay Pages hoặc dùng migration ngược.
