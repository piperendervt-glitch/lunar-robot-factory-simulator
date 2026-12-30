from pathlib import Path
import difflib as diff,zipfile,tempfile
here=Path(__file__).resolve().parent
with (here/'changes.md').open('w',encoding='utf8') as f,zipfile.ZipFile(Path(tempfile.gettempdir())/'lrfs-p6-reference.zip') as z:
    def emit(*a):print(*a,file=f)
    emit('# 変更箇所\n')
    emit('作業前に保存した src の内容と、最終ファイルの行を比較した。範囲は両端を含む。削除だけの箇所では、削除後の直後の行を挙げた。\n')
    emit('| ファイル | 行 |')
    emit('|---|---|')
    def show(path,s):
        emit(f'| [{path}](../../{path}#L{s.split("–")[0].split("、")[0]}) | {s} |')
    def read(p):return Path(p).read_text(encoding='utf8').splitlines()
    for p in sorted(z.namelist()):
        a=z.read(p).decode('utf8').splitlines()
        b=read(p)
        if a==b:continue
        ranges=[]
        for tag,i,j,k,l in diff.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
            if tag=='equal':continue
            if ranges and k<=ranges[-1][1]+3:ranges[-1][1]=max(k+1,l)
            else:ranges.append([k+1,max(k+1,l)])
        show(p,'、'.join(f'{k}–{l}' if k<l else str(k) for k,l in ranges))
    show('tests/photoperf4-picture.mjs','23–35')
    show('docs/visit87.md','19、25')
    for p,term in [('build.mjs','__LOCK_PATHS__'),('tests/run.mjs','photoperf6-'),('docs/arrival96.md','機体名の S04')]:
        b=read(p)
        row=[i+1 for i,s in enumerate(b) if term in s]
        if not row:row=[len(b)-2,len(b)]
        show(p,f'{row[0]}–{row[-1]}' if len(row)>1 else str(row[0]))
    for p in ['src/future-lock-fixed.mjs','tools/lock-bake/paths.py',*[p.as_posix() for p in sorted(Path('tests').glob('photoperf6-*.mjs'))]]:
        show(p,'1–'+str(len(read(p))))
    emit('\n焼いた地図 [src/tex/lock-paths.bin](../../src/tex/lock-paths.bin) は '+format(Path('src/tex/lock-paths.bin').stat().st_size,',')+' バイト。再生成は作業ツリーで `python tools/lock-bake/paths.py`。')
    emit('\n測定用の写し、出力、計測・集計のスクリプトはこのフォルダに置いた。比較用に作った play/qa-p6*.html は検証にだけ使う。')
