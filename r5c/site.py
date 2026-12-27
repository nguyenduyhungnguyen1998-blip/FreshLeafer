"""Opt-in R5c presentation. Verify the entire composed parent before any edit."""
from hashlib import sha256
from pathlib import Path
from r3b1.site import local_site as ram_site
from r4.site import present as quick

PINS = {
    "/": "7c987adc9bafdf58d75e5a0968ab29d57e9ca71da678e7d5fe3f9eb7ffa515f0",
    "/invite": "7c987adc9bafdf58d75e5a0968ab29d57e9ca71da678e7d5fe3f9eb7ffa515f0",
    "/page.js": "12707762f6e64159a94d63d5d121e8b0357647c1e9d3401def54575587dcdda5",
    "/app.css": "e74c5f67b74ef4f5b0f4050a6d687facb2fb42328d1cae1059973d8dd6ce7aa1",
    "/pantry.js": "4f3b537b5beaf293207498c42f7514ffbee4a67ebe7e9e035fdc8dcec6e135d0",
    "/paper.js": "6b1ec721f8b65738adce06c9072ca287528aaea62869926a42f0cabc4f68233d",
    "/quick.js": "1a438f9757b979fe9873e0c364821869073071b4d374e09d5bb791585bbc5984",
    "/family.js": "255f46a8a184e40d48eeff52a350ea64e8f934de406d406e7642a26207f6cbb7",
    "/temporary.js": "612d14aa8da43eb307aaa6c7fc0a0c524db0682a5612c9ed7f5658649a5732f4",
    "/parse.mjs": "41fcc0a32d8bb9b84734889503afe3f71eb85eab10994e5f8c37fa0f140bfd85",
    "/reader.mjs": "e24ff5591180bc4e6526676b7832ed68dfd7f56b68d6d9bb5493c5928f057e25",
    "/calendar.js": "293d6a254655837f870936c506bccc01c7f82d53555d9f53d154e47f49449d53",
    "/task.mjs": "b9dec1a1cb28adc490c07d6daaba7a77cb8c49de067adc6bef917137c59f6682",
    "/qr.js": "3325b0888fa4745c4e6940897d8c4f426fbaae76901fcbfe1871a04e90a51655",
    "/brand.svg": "847f24a18627d9cb0c8c38b7dfdf2a069279da541909c72d3e21f9a04f89f641",
    "/food.webp": "280c4e80b5cb8615d36214538246e9ce3aa995942f879447c481b3942396f90d",
    "/lora-bold.woff": "ae3950b26bdef56052d7e2327f0a7e464090fc80bdb4445772344c0b209c7ba6",
    "/manrope-bold.woff": "f6e731a89bd78d6b1121288cf5ccc1e95303f3e9012f102756695a3cc2dbf94f",
    "/manrope.woff": "c392cdd0238dc333721c23e8f6d5ac68fd71d2e0418fd4aa582906b5b707bc73",
}

CAP = 'Quá dài. Rút gọn còn một gói, dưới 240 ký tự.'
# Literal anchors also form the copy audit. Do not substitute interpolated values.
EDITS = [
    ('/page.js', 'Quét QR để mở phiếu. Mã dưới lớp che dùng để kích hoạt giấy thử.',
     'QR chỉ mở phiếu, không đọc màu. Mã kích hoạt ở dưới lớp che.', 'Tách QR và ô màu, giữ hướng dẫn tìm mã.'),
    ('/page.js', 'Gắn giấy với món', 'Mở giấy thử bằng mã kích hoạt', 'Cùng tiêu đề cho giấy ngoài nhà và giấy mới.'),
    ('/page.js', 'Gõ vài thông tin hoặc điền từng ô. Chỉ cần tên món và mã kích hoạt.',
     'Chỉ cần tên món và mã kích hoạt. Có thể điền từng ô.', 'Giữ hai trường bắt buộc.'),
    ('/page.js', 'Chưa có phiếu trong nhà', 'Chưa mở được phiếu', 'Quyền xem không xác nhận tình trạng giấy.'),
    ('/page.js', 'Mỗi giấy chỉ gắn với một món. Hãy kiểm tra đúng món và đúng nhà.',
     'Mỗi giấy chỉ gắn một gói. Kiểm tra đúng nhà, đúng gói. Đổi hoặc chia gói cần giấy mới.', 'Giữ bước kiểm tra trước khi kích hoạt.'),
    ('/quick.js', 'Nói hoặc gõ vài thông tin', 'Nhập nhanh', 'Một gói mỗi lần.'),
    ('/quick.js', 'Có thể dùng mic trên bàn phím nếu có. Nhập mã kích hoạt ở ô riêng.',
     'Dùng mic bàn phím nếu có. DOPFRESH chỉ nhận chữ. Nhập mã kích hoạt ở ô riêng.', 'Không hứa về xử lý của bàn phím.'),
    ('/quick.js', 'Điền thông tin', 'Xem gợi ý', 'Chưa điền vào phiếu.'),
    ('/quick.js', 'Áp dụng vào ô trống', 'Điền vào ô trống', 'Giữ nguyên ô đã có nội dung.'),
    ('/quick.js', 'reset();status.textContent=tooLong', "reset();status.textContent='"+CAP+"'", 'Nhập đủ 240 thì từ chối.'),
    ('/quick.js', '   status.textContent=tooLong', "   status.textContent='"+CAP+"'", 'Dán quá giới hạn cũng từ chối.'),
    ('/paper.js', 'Màu không cho biết độ tươi hay an toàn.', 'Màu không cho biết độ tươi, hạn dùng hay độ an toàn.', 'Giữ cảnh báo chỉ lưu một lần cạnh nút.'),
    ('/paper.js', 'Màu giấy không cho biết món còn tươi hay an toàn để ăn.',
     'Màu chỉ để đối chiếu, không xác định độ tươi, hạn dùng hay độ an toàn.', 'Tách màu đã lưu và hạn bao bì.'),
    ('/family.js', 'Liên kết chỉ dùng một lần, trong 15 phút.', 'Lời mời dùng một lần, có hiệu lực 15 phút.', 'Không đổi thời hạn hay quyền.'),
    ('/temporary.js', 'Khi mất mạng, thay đổi ở nhà hoặc việc thu hồi quyền có thể chưa đến.',
     'Khi mất mạng, bản này có thể chưa cập nhật thay đổi trong nhà hoặc việc thu hồi quyền.', 'Giữ giới hạn 5 phút, một tab và xóa khi rời tủ.'),
]


def present(files):
    quick(files)
    for path, pin in PINS.items():
        if sha256(files[path][1]).hexdigest() != pin:
            raise ValueError('R5c parent mismatch '+path)
    for path, old, new, _ in EDITS:
        mime, data = files[path]
        if data.count(old.encode()) != 1:
            raise ValueError('R5c anchor mismatch '+path+' '+old)
        files[path] = mime, data.replace(old.encode(), new.encode())
    mime, css = files['/app.css']
    files['/app.css'] = mime, css+b'\n'+Path(__file__).with_name('presentation.css').read_bytes()


def local_site(backend):
    return ram_site(backend, extend=present)
