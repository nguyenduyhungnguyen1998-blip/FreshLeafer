"""Local A/B control. No credentials, login, or access to any private route."""
import json
import socket
import ssl
import threading
import time
from pathlib import Path

from r2b.site import local_site


def measure(eager):
    with local_site(object()) as app:
        assert not app.socket.do_handshake_on_connect
        if eager:
            app.socket.do_handshake_on_connect=True  # original listener, control only
        with socket.create_connection(app.server_address,timeout=2) as idle:
            # Open the next TLS client while the first client is still idle.
            started=threading.Event()
            result={}
            def client():
                with socket.create_connection(app.server_address,timeout=3) as conn:
                    started.set()
                    with ssl._create_unverified_context().wrap_socket(conn,server_hostname='127.0.0.1') as sock:
                        sock.sendall(f'GET /brand.svg HTTP/1.0\r\nHost: 127.0.0.1:{app.server_port}\r\n\r\n'.encode())
                        result['status']=int(sock.recv(256).split()[1])
                        result['ms']=round(1000*(time.monotonic()-t),2)
            thread=threading.Thread(target=client,daemon=True)
            thread.start()
            assert started.wait(2)
            t=time.monotonic()
            threading.Thread(target=app.serve_forever,daemon=True).start()
            try:
                thread.join(.6)
                result['before_idle_closed']=not thread.is_alive()
                idle.close()
                thread.join(3)
                assert result['status']==200 and result['before_idle_closed']!=eager
            finally:
                app.shutdown()
        return result


if __name__=='__main__':
    results={'original':measure(True),'candidate':measure(False)}
    print('PASS loopback TLS control',results)
    Path('dist/r3a/transport.json').write_text(json.dumps(results))
