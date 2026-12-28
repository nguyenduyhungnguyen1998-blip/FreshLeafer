"""Generate the classic root parser from the single existing V2 module."""
from pathlib import Path
import sys

root = Path(__file__).resolve().parent.parent
source = (root / 'v2/parse.mjs').read_text(encoding='utf-8')
exports = ['export const limit=', 'export const tooLong=', 'export function propose(']
if any(source.count(value) != 1 for value in exports) or source.count('export ') != len(exports):
    raise SystemExit('Unexpected V2 parser exports, review generator')
wrapped = ('// Generated from v2/parse.mjs by tools/generate-quick-parser.py; do not edit.\n'
           'const quickParse=(()=>{\n' + source.replace('export ', '') +
           '\nreturn Object.freeze({limit,tooLong,propose})\n})();\n')
target = root / 'quick-parse.js'
if '--check' in sys.argv:
    if not target.exists() or target.read_text(encoding='utf-8') != wrapped:
        raise SystemExit('Root parser generation is stale')
else:
    target.write_text(wrapped, encoding='utf-8')
