"""Interactive disposable demo only. Supply a made-up proof without echo or command history."""
import getpass
import sys
from unittest.mock import patch
from r2b.api import hidden,Invalid
from .backend import cluster
from r2b.sandbox import service
from .site import local_site


def main():
    if not sys.stdin.isatty():
        raise SystemExit('Chỉ mở từ terminal riêng trên máy thử.')
    with cluster() as fixture:
        try:
            value=hidden(getpass.getpass('Tự đặt 12 ký tự mẫu dưới lớp che, không dùng mật khẩu thật: '))
        except Invalid:
            raise SystemExit('Cần 12 ký tự theo bảng Crockford.') from None
        # The same synthetic ID as the R2a sample PNG. No generated secret is printed.
        with patch.object(service,'random_text',lambda n:'0000000000001' if n==13 else value):
            code,_=fixture.sample()
        del value,_
        with local_site(fixture.bff) as app:
            root='https://127.0.0.1:'+str(app.server_port)
            print('DOPFRESH · Thử gia đình cục bộ, chỉ dùng dữ liệu giả',root,root+service.PATH+code,flush=True)
            try:
                app.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__=='__main__':
    main()
