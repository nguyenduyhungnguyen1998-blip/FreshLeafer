# Freshleaf 10A0 · báo cáo kiểm chứng trước nghiệm thu

PR nháp #9, nhánh freshleaf/review-10a0. Nền chức năng #8
62ba6d6601b2e6c34e57ad2a158c10bcd93ce1ba sau #7
370dfd879b0c2c3c77cac1c818c33876a77671ac. Đích deploy chỉ để chạy CI.
Không phát hành. Tách riêng [diff 10A0](https://github.com/nguyenduyhungnguyen1998-blip/FreshLeafer/compare/62ba6d6601b2e6c34e57ad2a158c10bcd93ce1ba...freshleaf/review-10a0).
Không suy ra độ tươi, an toàn, tem thật, pH hoặc TVB-N. Chưa có mẫu vật lý, geometry hay lab đối chứng.

## P0 · nguồn và tiêu chí
- [Hợp đồng khóa trước](../tests/10a0/contract.md) commit fc18f6e0fc9841af1fb0cc948a9b00f7ddc739a1.
  B0 trên 33 bộ ba điểm đỏ, lục, lam lệch 50 đơn vị trả #808080 vắng mặt.
  Xác nhận lỗi đại diện kỹ thuật. Không coi mọi màu vắng mặt là sai.
- #8 chạy riêng Node 24.24.0, Chromium headless 143.0.7499.0, exit 0.
  3339/10/0, 24 tổ hợp motion, 3 lối cùng mã, 2 tab, 22 món và HTML offline.
  SHA256 HTML nền 6cbdb43e861ecca3ba45026c0953873f49d42682e86626c5f63c96a456a867b2.
- Quyết định thực tế giữ nguyên. Chỉ trả thông báo riêng nếu ít hơn 25 điểm hợp lệ,
  dưới 80%, vùng rất sáng và/hoặc tối, hay độ phân tán lớn. Không gọi trắng là lóa.
  Khi ảnh thay thế lỗi, hiển thị lý do của tệp mới và cách chạm lại ảnh cũ.
  Trường reason chỉ trong kết quả lỗi tạm thời. Không thay đổi lớp lưu, route,
  điều kiện kích hoạt, lịch sử, nhãn, HEX, màu giao diện hoặc thời điểm kiểm tra.
  Cùng thứ tự lọc alpha, đếm, so sánh nghiêm ngặt và median trên như trước.

## P1 · phạm vi và khả năng tái lập
Tất cả mô hình thử nằm trong tests/10a0, không được nhúng vào app hay bản offline.
Từ commit c375fe9e1c91bc42d9a6eb7a03ff77a58d6885e6 không đổi tham số hoặc generator.
Mỗi lần gọi dùng Uint8ClampedArray RGBA của đĩa đã chọn, thứ tự dòng.
Nạp b0.js và models.js như hai classic script trong trang thử cô lập. Gọi
models10(extractColor)[k](rgba), k từ 0 đến 4. Kết quả có hex hoặc error.
Không gửi ảnh, ghi phiếu hoặc lưu ROI. Holdout ngoài repo thuộc Dot QA, chưa mở.

| Phiên bản v1 | Quy tắc sau khi B0 chấp nhận |
|---|---|
| B0 | Hàm gốc ở #8. Từng kênh lấy phần tử floor(n/2) sau sắp xếp |
| B1 | Điểm thật gần nhất với B0 theo bình phương khoảng cách RGB |
| B2 | Medoid Euclid, tối đa 64 điểm giữa các đoạn bằng nhau theo thứ tự quét, tối đa 4096 cặp |
| B3 | Tối đa 4 tâm cố định theo thứ tự gặp, bán kính 24, cụm đầu cần ≥70% tổng điểm hợp lệ và RMS ≤16. Trả điểm gần trung bình cụm nhất |
| B4 | Giữ HEX B0 nếu ≥60% điểm hợp lệ trong bán kính 18 quanh median, nếu thiếu thì yêu cầu chọn lại |

Hòa chọn phần tử đầu tiên theo thứ tự. B3 bỏ điểm ngoài 4 tâm khỏi cụm nhưng vẫn
tính vào mẫu số. B2/B3 nhạy với thứ tự quét. B4 kiểm hỗ trợ cục bộ, chưa biết
đâu là vùng đích. Tất cả kế thừa trường hợp B0 từ chối. Đơn vị bán kính màu là RGB 8-bit.
B1/B2 có thể chọn điểm thật khi vùng còn mơ hồ nên không xem là bằng chứng tin cậy.

### Lệnh tái lập
Chạy từ thư mục gốc. Dùng Python 3.12, Playwright Python 1.62.0, CHROME là đường
dẫn Chromium, google-chrome trong PATH cho suite Node. Runner đo dùng target trắng,
profile riêng, không trỏ vào tài khoản đang dùng. Các tệp dev tạo cục bộ chỉ là dữ liệu
tổng hợp. Chạy mỗi lệnh riêng, không chạy đồng thời với phép đo.

```sh
python3 build.py
node tests/browser.mjs
python3 tests/10a0/report.py > quality-run.txt
# Đo ở thư mục nền #8 riêng đã chạy python3 build.py. T là đường dẫn tuyệt đối
# tới tests/10a0 của PR này. Dùng thư mục mới chưa có timings.ndjson.
python3 "$T/bench.py" > sessions-run.txt
python3 "$T/timing_summary.py" > timing-run.txt
```

- Bản đo dùng HTML nền ở trên. Bench chèn bộ đo T1/T2 vào bộ nhớ của trang
  riêng. T1 200 warm-up rồi 1000 lần mỗi cỡ, T2 500 lần dịch bằng phím,
  T3 dùng chuột Playwright kéo 10 giây qua nhiễu nhẹ, vùng cạnh tranh và rất sáng,
  xác nhận vị trí cuối. 390×844, ảnh 1400², r35, một tab, GPU tắt. Không gộp
  cold decode vào T1/T2. T2 gồm đọc canvas, tạo đĩa, tính toán, DOM, kính lúp,
  chưa gồm paint. T3 đo khoảng cách requestAnimationFrame, không phải FPS thiết bị.
  CPU 4× qua CDP, 5 vòng xoay thứ tự, đối chứng 1× một lượt 2 giây.
  Mốc 16,7 ms là ngân sách tham chiếu. Kiểm p95 20 ms và tỷ lệ khung >33,3 ms.
  Giá trị 0 ms có thể do độ phân giải đồng hồ. Long task trên trang không đủ
  quy kết cho riêng hàm đọc. Không suy rộng cho Android, iOS, camera hoặc người thật.
- Manifest được ghi trước khi gọi mô hình. 1.200 ID không phải 1.200 ảnh độc lập.
  Báo số SHA RGBA khác nhau, n/N, khoảng Wilson 95% mô tả. Cùng nguồn có tương
  quan. Không coi các khoảng đó là ước lượng cho khách hàng. E/F dùng oracle ngưỡng,
  không dùng kết quả mô hình để gán nhãn. H/J dùng codec Chromium và trung bình
  3×3 ở giữa vùng sạch làm tham chiếu sau decode trên V. Hệ số nén thực phụ thuộc
  browser. I kiểm transform canvas với vùng màu đã biết, không thay thế kiểm EXIF
  hay detector. G tách vùng sát biên danh định trước lượng tử hóa, gồm ca trung tính,
  báo thêm 576 lần nén JPEG theo cặp. Các biến thể này không tăng mẫu số dev.
- Màu sRGB 8-bit, D65 2°, Lab cùng trắng, CIEDE2000 kL=kC=kH=1.
  [34 cặp bổ sung Sharma–Wu–Dalal](https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/dataNprograms/ciede2000testdata.txt).
  Kiểm thêm đen/trắng/đỏ cho sRGB→Lab. ΔE chỉ đo dữ liệu số V, dùng nearest rank
  trên mẫu được nhận. U không chấm đúng/sai. Xem cột so màu gốc riêng với sau decode.

## P2 · UX và hồi quy
- CI 51644554893 đã qua đối chiếu 1200 quyết định nhưng trượt gate mới ở 320.
  CI 51644775598 tái hiện đáy nút 566,8 so với đáy modal 556. Tiêu chí này nhầm
  vị trí cuộn ban đầu với khả năng tiếp cận. Theo đối soát Dot QA trên #8, modal
  cuộn được. Đã phục hồi nguyên hướng dẫn, CSS và kích thước ảnh của #8.
- Gate hiện tại kiểm CTA ≥48 px sau cuộn bình thường, hit-test giữa và sát đáy
  CTA lẫn cảnh báo, focus, Enter thật qua CDP, preview chưa lưu, Cancel trả focus.
  So vị trí khi cùng scrollTop với sai lệch ≤2 px. Lỗi tệp rỗng, quá lớn, sai loại,
  không decode được hoặc quá nhỏ phải giữ ảnh/vòng/kính lúp, vô hiệu chốt tới lần
  đo lại, không ghi storage. Bộ cũ kiểm Back/Forward, motion và cảnh báo trước lưu.
- [48 FL gốc](checklist.csv) và [đối chiếu từng dòng](verification-8a.md) giữ
  nguyên phạm vi. Danh sách dưới là phân loại bằng chứng kế thừa và nhóm cần kiểm lại,
  không nâng mức do có thêm synthetic. S = phần mềm, P = một phần, C = chưa kiểm,
  N = ngoài phạm vi. FL47, FL48 xem bằng chứng 10A0 của PR này thay cho link 8A.
- S (31) FL04, FL05, FL06, FL07, FL09, FL10, FL11, FL12, FL13, FL17, FL18, FL19, FL20, FL21, FL22, FL25, FL26, FL27, FL28, FL29, FL33, FL34, FL35, FL36, FL37, FL38, FL40, FL41, FL42, FL46, FL47
- P (10) FL01, FL02, FL03, FL14, FL15, FL24, FL30, FL39, FL43, FL48
- C (5) FL08, FL16, FL31, FL44, FL45
- N (2) FL23, FL32

## Freeze B4 v1 · chỉ dành cho phép thử độc lập
Chọn B4 v1 làm đối tượng đánh giá một lượt cùng B0. Không tinh chỉnh theo holdout.
B4 giữ median nếu ít nhất 60% điểm hợp lệ có khoảng cách Euclid sRGB ≤18
tới median. Các ngưỡng này là giả thuyết, chưa có chuẩn vật lý. B4 vẫn nhận
112/112 U, kể cả ca 60/20/20. Một vùng nền rất đồng đều vẫn có thể qua kiểm tra.
Không có căn cứ thay estimator production hoặc xác nhận ô giấy.

| Dev | Nhận nhầm R | Từ chối V | Nhận U | p95 ΔE00 V được nhận, so tham chiếu | Ca V thua B0 ít nhất một chỉ số |
|---|---:|---:|---:|---:|---:|
| B0 |160/288|0/800|112/112|0,9072|–|
| B1 |160/288|0/800|112/112|0,9072|43|
| B2 |160/288|0/800|112/112|0,9072|46|
| B3 |0/288|38/800|24/112|1,0703|79|
| B4 |0/288|0/800|112/112|0,9072|0|

- B0/B1/B2 cùng nhận sai C 48/48, D 72/72 và J 40/40. B3 trượt mục tiêu
  FRR tăng tối đa 2 điểm phần trăm, riêng nhóm B từ chối 38/144. B4 không có
  ca V thua trên tập này. Wilson 95% mô tả cho B4 R 0–1,3%, V 0–0,5%.
  Chỉ 898 chuỗi RGBA phân biệt. Các mẫu phụ thuộc và phân bố dựng sẵn, không
  thể coi là ước lượng ngoài thực địa. Không lấy U làm điểm thưởng.
- Ảnh trơn sau JPEG Q95/Q85 làm đổi tên màu 14/112 mỗi mức ở nhóm biên,
  Q65 21/112, Q40 31/112. Ngoài biên 0/32 mỗi mức. Tất cả mô hình trả cùng màu
  trên từng ảnh trơn sau decode. Đổi estimator không giải quyết bất ổn tên gần biên.
- Máy ảo AMD EPYC 9V74, CPU 4×. Trung vị 5 p50/p95 phiên, ms.
  B0 T1 6,5/7,7 và T2 6,7/8,7. B4 T1 6,5/7,9 và T2 7,1/8,6.
  B4 trượt mục tiêu T1 4 ms như cả 5 mô hình. Phiên 1 (đánh số từ 0)
  T2 B4 9,4 so B0 7,9, vượt 15% và 1 ms. T2 B0 tối đa p95 10,4.
  B4 T3 16,7/16,8, 5/3010 khoảng >33,3 ms, max 50 ms và hai long task
  52/58 ms trên trang. Không quy nguyên nhân khi chưa profiling. Chưa đạt
  gate hiệu năng tuyệt đối. Xem các ngoại lệ và mẫu tệ nhất trong file chi tiết.
- 320×568 sau focus/cuộn bình thường, scrollTop 0→111, đáy CTA 492,98 trong
  modal tới 556. 390×844 không cần cuộn, đáy 728,92 trong modal tới 797,92.
  Dữ liệu máy ảo Chromium. Không khẳng định CTA thấy trọn ngay lúc vào ở 320.
- SHA256 HTML đóng gói hiện tại ea403088531aa32f908b1169cb015a7496c9da86966659ace893394aaae4f7fa.
  Giữ tên Freshleaf-8B1b.html của build gốc vì không phát hành.
  Đợt đầu của harness đo lỗi gọi hàm khi chưa truyền pixel, sau đó lỗi mở phiếu
  trước khi bind hoàn tất. Đã sửa khởi tạo, không lấy mẫu từ các lần này.

### Bằng chứng cố định
- [Manifest 1200 ca](../tests/10a0/manifest.tsv), [quyết định B0–B4](../tests/10a0/decisions.tsv)
  (dấu trừ là từ chối), [576 cặp JPEG](../tests/10a0/paired.tsv).
- [Thống kê và từng ca thua](../tests/10a0/quality.txt), [30 phiên đo](../tests/10a0/performance.txt).
  Mỗi phiên có p50/p95/p99, giá trị tệ nhất và chỉ số mẫu, thời điểm và độ dài long task khi kéo.
  Raw timings.ndjson sinh trên máy đo, không đẩy toàn bộ trace vào repo.
- [Hash SHA256 nguồn, tham số và kết quả](../tests/10a0/freeze.sha256).
  Kiểm bằng sha256sum -c tests/10a0/freeze.sha256 từ thư mục gốc.
  Dùng python3 tests/10a0/export.py sau report.py và bench.py để xuất lại TSV
  trong bản sao thử riêng, không ghi đè bản freeze. Các hash JSON/trace gốc sau đây
  là biên nhận cho lần đo, không yêu cầu thời gian chạy mới trùng tuyệt đối.

```
98b72cfee8f150717a4fc478f9a7fa02d7f7fe367dab9d650f82173ec93b9530  dev-manifest.json
031a27a24461673e4bd89eb0d96eb5a30861a3b22ab72296502f7397d89afe2a  dev-results.json
df05c908b90f5d2871fedd80237b6fd187a57d36aef28403ebdd45bd58cf5ea4  hue-pairs.json
9365c61b3b4e16e14221248032624385fd1d9aaa66fcf024c6c81b2132ad1494  timings.ndjson
```
