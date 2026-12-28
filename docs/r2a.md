# DOPFRESH 2.0 · R2a trong cụm PostgreSQL dùng một lần

Nền #22 `8508cbe00343db9b742305307696e0aff8ff6d3c`, xếp sau #21. Phạm vi chỉ gồm r2a/, tài liệu này và workflow r2a.yml. Không nối với Pages, worker, tám mã FL-83480001…08, kho cũ hay dữ liệu người dùng. Không có tài khoản thật.

## Nhãn và cách tra cứu

Một QR duy nhất chứa chuỗi ASCII chính tắc `https://r2.example.invalid/r2/v1/D1-0000000000001-01`. Đây là ví dụ giả lập. Tên miền .invalid chỉ dùng để định dạng, không truy cập mạng. Không đổi thành URL localhost khi in. Sau khi parse đúng toàn bộ chuỗi, bộ kiểm thử chỉ dùng phần path để gọi HTTPServer trên 127.0.0.1 và cổng tạm. Không phân giải DNS, theo redirect, giải mã phần trăm hay chuẩn hóa URL. Từ chối khoảng trắng, cổng, userinfo, đổi hoa thường, fragment, query, alias, mã FL và path thừa ngay tại parse_qr trước HTTP. Fragment không đến được máy chủ.

- D1 là phiên bản. Thân gồm 13 ký tự chọn đều và độc lập bằng secrets.choice, 65 bit. Bảng chữ số `0123456789ABCDEFGHJKMNPQRSTVWXYZ`. Tính phần dư khi đọc thân theo cơ số 32 modulo 37. Mã hóa phần dư bằng hai chữ số cùng bảng, chữ số cao trước, từ 00 tới 14. Không có ký tự đặc biệt. Chỉ phát hiện lỗi nhập, không xác thực.
- manual nhận tối đa 40 ký tự ASCII. Bỏ dấu cách hai đầu, đổi sang hoa, I và L thành 1, O thành 0. Nhận dạng liền, D1-13-2 hoặc D1-4-4-5-2 với các số chỉ độ dài. Tách đều bằng dấu cách hoặc gạch ngang. Ví dụ `D1 0000 0000 00001 01`. Không áp dụng cho QR.
- GET /r2/v1/{serial} trả JSON một trường message, no-store. Mã đang phát hành trả “Mã thử đã được phát hành. Chưa xác minh giấy thử trên tay bạn.” Mã thiếu, sai hoặc đã hủy đều trả 200 “Chưa xác nhận được mã. Hãy kiểm tra lại mã in trên giấy thử.” Lỗi kết nối DB trả 503. Không tiết lộ chủ sở hữu, lô hay trạng thái gia đình. Không có POST quản trị, xác minh mã ẩn hoặc nhận quyền. Không ghi access log. Máy chủ thử chỉ so path dài cố định và bỏ qua header vai trò. Không dùng làm máy chủ Internet. Chưa có giới hạn tốc độ phân tán, chống dò theo IP, chống cạn kết nối hay bảo đảm thời gian phản hồi đồng đều.

## Biên tin cậy và giao dịch

- Chương trình thử tự xây Issuer với hàm mở kết nối mới bằng tài khoản server df_a hoặc df_b, phiên bản khóa và tối thiểu 32 byte khóa ngẫu nhiên trong RAM. Không nhận DSN, actor, khóa hoặc kênh giao mã từ khách. df_a có lô 11/strip1 và 12/strip2, df_b có 21/strip1. df_web chỉ gọi df.resolve. Mật khẩu runtime được tạo ngẫu nhiên mỗi lần chạy. Mật khẩu bootstrap CI chỉ dành cho service tạm trên mạng nội bộ job, không mở cổng host. Không dùng chúng làm khóa HMAC.
- API nội bộ `issue(operation_uuid, batch, profile, deliver=channel)` và `void(operation_uuid, canonical_serial)`. Kết quả Receipt chỉ có UUID, hành động và serial. deliver là kênh được cấp phép ở phía server, nhận biên nhận và mã ẩn đúng một lần sau commit phát hành mới. Mã ẩn 12 chữ số cùng bảng, 60 bit, sinh độc lập. Không nằm trong QR, URL, trace, audit hay DB. Không dùng callback ghi log. Khi mất ACK, thử lại đúng khóa để đọc biên nhận, không nhận lại mã ẩn. Nếu mất mã phải hủy rồi phát hành thay thế bằng operation mới. Không bảo đảm giao thành công khi tiến trình chết.
- HMAC-SHA256 trên ASCII gồm các thành phần `DOPFRESH`, `R2a`, `strip-secret-v1`, phiên bản khóa dạng thập phân, serial chính tắc, mã ẩn, nối bằng byte NUL. Chỉ lưu phiên bản và MAC. Kiểm thử khóa cũ dùng compare_digest. Không tự tính lại MAC khi đổi khóa. Không có endpoint xác minh.
- up.sql chạy nguyên giao dịch. df_owner NOLOGIN giữ schema và bảng. df_write, df_read NOLOGIN giữ hai hàm SECURITY DEFINER với search_path pg_catalog rồi pg_temp, mọi bảng đều định danh df. Ba login không sở hữu đối tượng, không thành viên, không quyền bảng, không BYPASSRLS. Tất cả bảng FORCE RLS, không policy thì từ chối. Thu hồi EXECUTE mặc định của PUBLIC. session_user là login thật. Không dùng SET ROLE hay custom GUC làm danh tính. Quyền UPDATE(enabled) chỉ để khóa FOR SHARE, policy WITH CHECK(false) ngăn ghi. Superuser của harness chỉ tạo, kiểm và dọn fixture. Không phát tài khoản DB cho máy khách. Login phát hành là một phần tin cậy của server, có thể gọi RPC cho lô của mình. DB kiểm cấu trúc MAC, không giữ khóa để xác minh nguồn MAC.
- df.authority ánh xạ actor sang issuer, grant_id, authz_version, enabled. Khóa giao dịch theo actor/action/UUID trước khi đọc grant, kiểm lại quyền và phiên bản kể cả replay. READ COMMITTED. Khóa trùng băm chỉ khiến hai giao dịch chờ nhau. PK receipt và UNIQUE(serial,action) bảo vệ kết quả. Fingerprint SHA256 của JSONB array theo thứ tự cố định gồm issue-v1, lô, profile hoặc void-v1, serial. Không đưa giá trị ngẫu nhiên vào fingerprint. Sai payload bị từ chối. Trùng serial thử tối đa bốn lần, mỗi lần giao dịch mới. label chỉ đi từ issued sang void và giữ khóa chính vĩnh viễn trong vòng đời DB. Ghi label, receipt và audit cùng giao dịch. Audit chỉ cho phép thêm, liên kết receipt qua actor/action/UUID.
- Hợp đồng tương lai, chưa triển khai. Bất kỳ quyền hộ gia đình nào cũng cần grant_id, authz_version, household_id, member_id và quyền hiện hành do server xác nhận riêng. Quyền phát hành không tạo thành viên hay quyền đọc tủ. Chưa có đăng nhập, claim, mời, snapshot, nhận diện tem thật hoặc phân tích thực phẩm.

## Chạy lại và hoàn tác

Chỉ dùng cụm PostgreSQL 16 mới hoàn toàn với ít nhất 60 kết nối. Chạy bằng tài khoản hệ điều hành thường, có initdb và pg_ctl trong PATH, Python 3.12 và cổng loopback trống. Tại thư mục gốc, trong shell riêng, không bật xtrace.

```bash
set -eu
umask 077
work=$(mktemp -d)
python3 -m venv "$work/venv"
"$work/venv/bin/pip" install 'psycopg[binary]==3.2.13'
export PGHOST=127.0.0.1 PGPORT=55483 PGUSER=df_bootstrap PGDATABASE=postgres
export PGDATA="$work/data"
python3 -c 'import secrets;print(secrets.token_hex(32))' >"$work/pw"
export PGPASSWORD=$(cat "$work/pw")
initdb -U "$PGUSER" -A scram-sha-256 --pwfile="$work/pw" -E UTF8 --locale=C
pg_ctl -o "-k '' -h 127.0.0.1 -p $PGPORT" -l "$work/server.log" start
trap 'pg_ctl stop; unset PGPASSWORD; rm -rf -- "$work"' EXIT
"$work/venv/bin/python" -u r2a/check.py --disposable
```

check.py tạo một DB tên ngẫu nhiên mới, từ chối cụm có vai trò ngoài danh sách khởi tạo, chạy up → test → down → up → kiểm rỗng → down rồi xóa đúng DB đó. Các vai trò có phạm vi toàn cụm. down.sql gỡ schema df và vai trò thử, không được chạy trên cụm dùng chung. Nếu bị ngắt hãy hủy toàn bộ cụm thử. Hoàn tác mã bằng cách đóng nhánh thử chưa phát hành hoặc revert riêng các commit sau 8508cbe. Không cần chỉnh R1.

Kiểm 39 lệnh bị từ chối cho từng login, 50 PID riêng mỗi nhóm đồng thời, lỗi ghi audit, replay, thu hồi quyền, rollback, đổi khóa, serial trùng và GET thật trên loopback. Số đếm in ra có cả kỳ vọng và thực tế. Workflow freshleaf.yml giữ nguyên. Chạy hồi quy riêng bằng python3 build.py và node tests/browser.mjs.

### Điều kiện chạy lại sau ed84ec4

Chỉ truyền `--disposable` khi bạn xác nhận đã tạo cụm mới dành riêng cho lượt này và có thể hủy cả cụm. Dùng shell sạch. Không đặt PGHOSTADDR, PGSERVICE, PGSERVICEFILE hay PGOPTIONS, kể cả giá trị rỗng. Máy local dùng 127.0.0.1. Tên dịch vụ pg chỉ dành cho GitHub Actions. Trước khi thay đổi danh mục, harness đối chiếu địa chỉ, cổng, DB postgres, login quản trị khởi tạo, vai trò hiệu lực, máy chủ ghi được, các DB ngoài template, vai trò và các phiên client khác. Sau khi qua cổng này, harness tạo lần lượt phiên thứ hai, DB và vai trò thử để chứng minh cổng từ chối, đối chiếu OID trước và sau, chỉ dọn đối tượng chính nó đã tạo. Cuối lượt so toàn bộ OID và tên vai trò với ban đầu, kể cả khi chủ cụm tên df_bootstrap.

Đây là kiểm tra tại thời điểm chạy. Không thể chứng minh cụm hoàn toàn mới, phát hiện mọi dữ liệu nằm sẵn trong postgres hoặc ngăn một phiên khác kết nối sau kiểm tra. Không dùng trên máy chủ chung. Nếu bị từ chối hãy dùng cụm thử mới, không xóa dữ liệu hoặc ngắt phiên của người khác.

Bốn ca dùng hai giao dịch, barrier và pg_blocking_pids. Bên giữ khóa phải quan sát đúng PID đang chờ trong 5 giây trước khi commit. Giới hạn chờ khóa 9 giây, barrier 10 giây và câu lệnh 12 giây. Đối chiếu số mã, biên nhận, audit và lần giao mã kể cả retry sau thu hồi. Không thay đổi SQL.

Credential phát hành chỉ ở server. DB kiểm cấu trúc MAC, không xác nhận nguồn tạo MAC. Khóa ngoại của receipt giữ grant_id cũ. Trước R2b cần thiết kế lịch sử cấp quyền để thay grant mà vẫn giữ liên kết audit. Chưa chuyển đổi dữ liệu.
