# R2d · Gia đình trong môi trường thử DOPFRESH

Draft nối #21–25. So riêng với `0c225bafb3856639673defca374f223e56aab10b`. Checkpoint PG/API `450bf84c2bf631164feee1348c2badcd36253303`. Chỉ chạy trên máy thử cô lập, không phát hành.

## Chạy lại

Tạo cụm PostgreSQL 16 hoàn toàn mới theo [R2a](r2a.md) đến dòng trap. Giữ nguyên guard. Dùng OpenSSL, Chromium và ảnh QR thử theo [R2b](r2b.md). Không dùng máy có dịch vụ khác trên cùng host. Ở thư mục gốc chạy tuần tự.

```bash
"$work/venv/bin/python" -u -m r2d.check --disposable
"$work/venv/bin/pip" install playwright reportlab
export CHROME=/path/to/chromium LABEL_PNG=/path/to/DOPFRESH-R2a-QR.png
"$work/venv/bin/python" -u -m r2d.browser --disposable
"$work/venv/bin/python" -u -m r2d.demo --disposable
```

Dùng hai hồ sơ trình duyệt riêng trên cùng máy thử. Đặt 12 ký tự mẫu trong terminal như R2b. Không dùng thông tin thật. Mở đường dẫn phiếu trên máy thử, chọn Mai, kích hoạt với món giả và lưu màu. Vào **Gia đình**, mời Hà, chọn quyền và tạo lời mời. Chỉ sao chép liên kết sang hồ sơ thử thứ hai trên cùng máy. Không gửi ra ngoài. Chọn Hà, đọc quyền và bấm **Tham gia gia đình**. Mở lại đường dẫn phiếu để xem cùng màu. Kiểm tra Chỉ xem và Cùng quản lý riêng, gỡ thành viên từ hồ sơ chủ hộ rồi quay lại tab đã ẩn. Không có thao tác chuyển nhà hoặc cấp quyền chủ hộ.

## Dữ liệu, phiên và phạm vi tin cậy

- Bất cứ ai truy cập được máy thử đều có thể chọn tài khoản mẫu. Chỉ mô phỏng danh tính. BFF tin cậy giữ credential DB, không chuyển cho trình duyệt. Tài khoản chưa có nhà dùng family.visitor tách biệt. Chỉ lưu SHA256 của phiên ngẫu nhiên 256 bit trong DB, TTL 15 phút. Không có quyền gọi nghiệp vụ gia đình qua household.live. Đăng nhập xoay cookie. Đăng xuất vô hiệu hóa phiên và xoay sang nonce ẩn danh chưa có quyền trước khi các tab cùng kiểm lại. Nonce không có bản ghi phiên trong DB. Cookie HTTPS loopback có Secure, HttpOnly, SameSite Strict, tiền tố __Host- và tên riêng từng instance. Trình duyệt không cô lập cookie theo cổng.
- family.invitation có UUID quản lý độc lập, dấu băm SHA256 tách miền của giá trị ngẫu nhiên 256 bit, nhà, người nhận, vai trò editor/viewer, người cấp và grant/version, phiên bản quyền gần nhất của người nhận, hạn 15 phút. Chỉ trả chuỗi gốc một lần sau commit. Từ open chuyển duy nhất sang used hoặc cancelled. Kiểm hạn bằng giờ PostgreSQL. Không tạo QR, không gửi tin. Liên kết riêng dùng fragment tại /invite. Script đầu được khóa bằng CSP hash, lấy fragment vào RAM rồi replaceState trước khi tải ứng dụng. Không đưa vào query, history.state, màn hình hay kho lưu trữ ứng dụng. Chính thao tác sao chép có thể để lại dữ liệu trong clipboard hệ điều hành. Không dùng trình đồng bộ clipboard, log mạng, trace hoặc hồ sơ thật. Bài tự động thay clipboard bằng RAM.
- Khi cấp, chỉ từ chối vì tư cách thành viên nếu người nhận đang trong danh sách nhà mình. Với người ngoài danh sách, cả hai trường hợp chưa tham gia và đang thuộc nhà khác đều tạo lời mời 15 phút, cùng phản hồi và cách thu hồi. Dưới khóa nhà và người nhận, PostgreSQL ghi cố định điều kiện chưa thuộc nhà nào. Chỉ dùng điều kiện này nội bộ khi xem trước và nhận, cùng các kiểm tra phiên bản, quyền hiện tại và thời hạn. Rời nhà khác không làm liên kết đã cấp khi đang ở nhà đó có hiệu lực. Cần lời mời mới sau khi rời.
- Nếu mở nhầm tài khoản, chọn Đăng xuất rồi mở lại liên kết ban đầu và đăng nhập đúng tài khoản. Đăng xuất xóa liên kết khỏi bộ nhớ ứng dụng. Đóng chỉ rời màn hình, không nhận lời mời.
- Sau khi nhận, mọi phiên khách trước đó của người nhận bị thu hồi. Ghi household.history mới, chuyển con trỏ household.member, cấp phiên mới gắn grant tại thời điểm nhận. Chỉ một con trỏ trên actor. Không đổi vai trò tại chỗ. Khi gỡ, con trỏ bị vô hiệu hóa, dữ liệu cũ và quyền lịch sử không bị xóa. Phiên cũ không qua được kiểm tra live. Mời lại cần lời mời mới. Phiên mới đọc lại kết quả của nhà nhưng không phát lại biên nhận G1.
- family.receipt và family.audit chỉ thêm dòng, khóa actor/action/op. Không lưu token trong hai bảng. Bảng mới FORCE RLS, bind_owner sở hữu, bind_api NOLOGIN thực thi các hàm có search_path cố định, bind_server chỉ gọi RPC được cấp và thực hiện xác thực mẫu. Không coi credential này là khóa dành cho người dùng. Quyền ghi thêm vào bảng thành viên chỉ dành cho vai trò nội bộ của hàm, giới hạn bằng RLS. Khả năng quản trị DB cấp cao nằm ngoài biên an toàn của bản thử.

## Hợp đồng HTTP

Mọi đường dẫn dưới /family/ chỉ POST JSON qua kiểm Host, Origin, CSRF và phiên R2b. Không CORS, cache hoặc GET thay đổi dữ liệu. Mọi op là UUIDv4. Danh tính lấy từ phiên. Trường person chỉ định người nhận trong danh sách mẫu. Không nhận actor, nhà hoặc quyền người gửi từ máy khách.

| Đường dẫn | Đầu vào | Kết quả |
| --- | --- | --- |
| guest | rỗng | Chính danh tính khách còn hạn |
| roster | rỗng | Chủ hộ xem thành viên, quyền và lời mời mở dạng metadata |
| issue | op, person, role | Lần đầu trả invite sau commit. Cùng op chỉ trả id, expires và fresh=false |
| preview | invite | Khách đúng người nhận xem nhà, quyền và hạn. Không nhận tự động |
| accept | op, invite | Xoay phiên, trả joined và CSRF. Replay cần phiên thành viên đúng grant mới cấp |
| cancel | op, id | Chủ hộ thu hồi đúng UUID lời mời |
| remove | op, id | Chủ hộ gỡ đúng UUID quyền của thành viên không phải chủ hộ |

Lỗi đích, hạn, quyền, token sai, đã dùng hoặc đã thu hồi trả thông báo chung. Không tiết lộ tên nhà khác. Replay kiểm lại quyền hiện hành và nội dung ngữ nghĩa qua khóa ngoại bất biến, người nhận, quyền, UUID quản lý hoặc verifier đã lưu. Mất xác nhận lúc tạo thì thử lại đúng op. Nếu liên kết mất, thu hồi đúng lời mời và tạo mới chủ động. Mất xác nhận lúc nhận thì đọc lại phiên hoặc đăng nhập lại. Không tự cấp lần nữa.

## Thứ tự khóa và đối soát

Các lần đọc đầu chỉ định vị khóa. Mọi thao tác ghi lời mời, nhận, thu hồi hoặc gỡ đi theo khóa giao dịch actor/action/op → mutex nhà (720) → mutex actor đích (721, kể cả chưa có pointer) → phiên và quyền sống → xác nhận lại nhà, đích và đối tượng cần ghi. Không lấy mutex nhà thứ hai. Đăng nhập thử cũng lấy mutex actor trước khi phát phiên. Accept kiểm người cấp còn đúng chủ hộ và giữ khóa chia sẻ, kiểm lại hạn khi tiêu thụ, tăng phiên bản dưới mutex. Hai nhà tranh cùng một người gặp nhau ở mutex actor. Claim và seal giữ thứ tự R2b/R2c, kiểm phiên rồi khóa chia sẻ pointer trước khi khóa nhãn. Gỡ cần khóa ghi cùng pointer, không khóa nhãn. Chủ hộ không gỡ mình hay chủ hộ khác. Không có chức năng thay chủ.

- Ba nhóm 20 kết nối. Một phiên khách thắng. Phiên khách cũ kể cả cùng op không nhận bản sao cookie. Chỉ phiên hiện tại đúng grant mới replay được.
- pg_blocking_pids xác nhận hai thứ tự khi nhận và thu hồi lời mời, hết hạn hoặc mất quyền người cấp. Harness dùng kết nối quản trị thử để dịch hạn về quá khứ hoặc tạm vô hiệu chủ hộ, không cung cấp các thao tác đó qua ứng dụng. Kiểm tiếp 8 thứ tự gỡ với claim/seal và replay. Trigger lỗi kiểm rollback ở từng điểm ghi, cả trường hợp thêm và thay pointer.
- Playwright dùng hai hồ sơ độc lập. Các sự kiện ẩn/hiện và mất/nhận focus có mô phỏng. Ứng dụng che nội dung rồi kiểm lại, không có server push, không hứa thu hồi tức thời với tab đang mở hoặc bảo đảm BFCache. Không kết luận về điện thoại thật, xác thực sản xuất, chống lạm dụng hoặc an toàn thực phẩm. Giữ nguyên giới hạn CPU của R2c.

Bài kiểm HTTP giữ mốc cũ 24/6/19/63/63 (lịch sử quyền, thành viên đang hoạt động, lời mời đã dùng, biên nhận, nhật ký). Nhóm kiểm bổ sung đưa tổng lên 25/6/20/72/72. Ở 320 và 390 px, kiểm mở nhầm tài khoản, đăng xuất bằng bàn phím, mở lại cùng liên kết và nhận đúng một lần.

## Hoàn tác

Để bỏ riêng bản sửa P1, quay về 6a2bf28 và tạo lại cụm thử rỗng. Dừng demo bằng Ctrl+C. Trong cụm thử riêng, harness gỡ family và các grant/policy thêm trước paper, household và df. Kiểm tạo lại bốn bảng family rỗng, gỡ tiếp và xóa DB dùng một lần. Gỡ riêng family không xóa các món, quyền lịch sử hoặc pointer đã tạo ở household. Không dùng như migration hạ cấp trên hệ thống thật. Để bỏ lát mã khi được duyệt, hoàn tác các commit R2d theo thứ tự mới trước và dựng lại cụm từ #25.
