# 조립: src/app.html 의 /*__CALC__*/ 자리에 src/calc.js(<CALC> 블록)를 넣어 index.html 생성
import pathlib, sys
d = pathlib.Path(__file__).resolve().parent
calc = (d / 'calc.js').read_text(encoding='utf-8').replace("if (typeof module !== 'undefined') module.exports = GC;\n", '')
app = (d / 'app.html').read_text(encoding='utf-8')
assert app.count('/*__CALC__*/') == 1, 'CALC 자리표시 1개여야 함'
out = app.replace('/*__CALC__*/', calc.rstrip())
(d.parent / 'index.html').write_text(out, encoding='utf-8')
print('index.html', len(out), 'bytes')
