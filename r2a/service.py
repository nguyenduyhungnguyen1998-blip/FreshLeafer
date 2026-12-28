"""R2a server-side capabilities. Only the public projection is exposed over HTTP."""
import hashlib
import hmac
import json
import re
import secrets
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler
from uuid import UUID

import psycopg

ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
ORIGIN = 'https://r2.example.invalid'
PATH = '/r2/v1/'
ACTIVE = 'Mã thử đã được phát hành. Chưa xác minh giấy thử trên tay bạn.'
UNKNOWN = 'Chưa xác nhận được mã. Hãy kiểm tra lại mã in trên giấy thử.'
ATTEMPTS = 4


def random_text(size):
    return ''.join(secrets.choice(ALPHABET) for _ in range(size))


def encode(body):
    if not isinstance(body, str) or len(body) != 13:
        raise ValueError('serial')
    rem = 0
    for char in body:
        rem = (32 * rem + ALPHABET.index(char)) % 37
    return f'D1-{body}-{ALPHABET[rem // 32]}{ALPHABET[rem % 32]}'


def canonical(value):
    if not isinstance(value, str) or len(value) != 19:
        return None
    try:
        return value if value == encode(value[3:16]) else None
    except ValueError:
        return None


def manual(value):
    if not isinstance(value, str) or len(value) > 40 or not value.isascii():
        return None
    text = value.strip(' ').upper().translate(str.maketrans('ILO', '110'))
    if not re.fullmatch(r'D1(?:[A-Z0-9]{15}|([ -])(?:[A-Z0-9]{4}\1[A-Z0-9]{4}\1[A-Z0-9]{5}|[A-Z0-9]{13})\1[A-Z0-9]{2})', text):
        return None
    raw = text.replace(' ', '').replace('-', '')
    return canonical(f'D1-{raw[2:15]}-{raw[15:]}')


def parse_qr(value):
    prefix = ORIGIN + PATH
    if isinstance(value, str) and len(value) == len(prefix)+19 and value.startswith(prefix):
        return canonical(value[len(prefix):])
    return None


def mac(key, version, serial, hidden):
    if (not isinstance(key, bytes) or len(key) < 32 or type(version) is not int
            or not 0 < version < 2**31 or not canonical(serial)
            or len(hidden) != 12 or any(c not in ALPHABET for c in hidden)):
        raise ValueError('invalid signing input')
    context = f'DOPFRESH\0R2a\0strip-secret-v1\0{version}\0{serial}\0{hidden}'
    return hmac.digest(key, context.encode('ascii'), hashlib.sha256)


class Denied(Exception):
    pass


@dataclass(frozen=True)
class Receipt:
    operation: UUID
    action: str
    serial: str


class Issuer:
    """Construct only in the trusted fixture composition root, never from request fields."""
    def __init__(self, connect, version, key):
        self._connect = connect
        self._version = version
        self._key = key

    def issue(self, operation, batch, profile, *, deliver):
        if (type(batch) is not int or not 0 < batch < 2**31 or profile not in ('strip1','strip2')
                or not isinstance(operation, UUID) or not callable(deliver)):
            raise Denied()
        for _ in range(ATTEMPTS):
            candidate = encode(random_text(13))
            hidden = random_text(12)
            tag = mac(self._key, self._version, candidate, hidden)
            result = self._send('issue', operation, batch, profile, candidate, self._version, tag)
            if result is None:
                continue
            receipt, fresh = result
            if fresh:
                # Never run inside a transaction or redeliver after a lost ACK.
                try:
                    deliver(receipt, hidden)
                except Exception:
                    raise Denied('delivery uncertain') from None
            return receipt
        raise Denied('retry budget exhausted')

    def void(self, operation, serial):
        if not canonical(serial) or not isinstance(operation, UUID):
            raise Denied()
        return self._send('void', operation, None, None, serial, None, None)[0]

    def _send(self, action, operation, *fields):
        try:
            with self._connect() as db:
                row = db.execute('SELECT * FROM df.operate(%s,%s,%s,%s,%s,%s,%s)',
                                 (action, operation, *fields)).fetchone()
            return Receipt(operation, action, row[0]), row[1]
        except psycopg.Error as error:
            if action == 'issue' and error.sqlstate == 'DF002':
                return None
            raise Denied('operation unavailable') from None


def resolve(connect, serial):
    if canonical(serial):
        with connect() as db:
            if db.execute('SELECT df.resolve(%s)', (serial,)).fetchone()[0]:
                return ACTIVE
    return UNKNOWN


def public_handler(connect):
    class Public(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            # Check the original target too. BaseHTTPRequestHandler can fold initial //.
            target = self.path
            valid = (len(target) == len(PATH)+19 and target.startswith(PATH)
                     and self.requestline.split()[1] == target)
            status = 200
            try:
                message = resolve(connect, parse_qr(ORIGIN+target) if valid else None)
            except psycopg.Error:
                status, message = 503, 'Chưa kết nối được. Vui lòng thử lại sau.'
            self.reply(status, message)

        def send_error(self, code, *args, **kwargs):
            self.reply(code, UNKNOWN)

        def reply(self, code, message):
            body = json.dumps({'message':message}, ensure_ascii=False).encode()
            self.send_response(code)
            self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Cache-Control','no-store')
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('Content-Length',str(len(body)))
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(body)
    return Public
