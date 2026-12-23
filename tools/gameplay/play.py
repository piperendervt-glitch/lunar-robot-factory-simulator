# Plays a scene of scenes.py and films it.
#
#   python tools/gameplay/play.py try  <scene> --lang ja    plays it quickly and saves a still every few seconds
#   python tools/gameplay/play.py film <scene> --lang ja    films every picture, 60 a second
#
# Results: logs/gameplay/<lang>/<scene>.<n>.mkv, one for each stretch that was filmed, <scene>.json with the times
# of the stretches, and <scene>.sound.json with everything the game wanted to be heard.
import argparse, base64, json, os, pathlib, random, subprocess, sys, time
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright
from player import Player, open_page, OUT, FRAME, W, H
import scenes
# Leaves the 3D picture out except for the stills. For machines without a GPU.
STUB = """()=>{const g=WebGL2RenderingContext.prototype;window.__draw=false
 for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements','clear','blitFramebuffer']){const o=g[k];g[k]=function(...a){if(window.__draw)return o.apply(this,a)}}
 const R=rtScene.renderer,o=R.render;R.render=function(s,c){if(window.__draw)return o.call(this,s,c);s.updateMatrixWorld?.();c.updateMatrixWorld?.()}}"""


class Enough(Exception): pass


class Tape:
    """One video file for each stretch between roll() and cut()."""
    def __init__(self, folder, scene, a): self.folder, self.scene, self.a, self.k, self.p, self.done = folder, scene, a, -1, None, []
    def path(self, k): return self.folder / f'{self.scene}.{k:02d}.mkv'
    def __call__(self, f):
        a = self.a; k = len(f.cuts) - 1
        if a.only and k not in a.only: return
        if k != self.k: self.close(); self.k, self.n, self.t0, self.last, self.spent = k, 0, time.time(), 0, [0] * 4
        T0 = time.time(); rays = f.p.evaluate("([views,samples])=>__film.expose(views,samples)", [a.views, a.samples]); T1 = time.time()
        kind = {'format': 'jpeg', 'quality': 100} if a.jpeg else {'format': 'png'}
        data = base64.b64decode(f.cdp.send('Page.captureScreenshot', {**kind, 'optimizeForSpeed': True, 'clip': {'x': 0, 'y': 0, 'width': W, 'height': H, 'scale': 1}})['data']); T2 = time.time()
        if a.every:
            if self.n % a.every == 0: (self.folder / f'{self.scene}.{k:02d}.{self.n:05d}.{"jpg" if a.jpeg else "png"}').write_bytes(data)
        else:
            if not self.p: self.p = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg' if a.jpeg else 'png', '-i', 'pipe:0',
                '-vf', 'scale=' + ('in_color_matrix=bt601:' if a.jpeg else '') + 'in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv444p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', '-g', '30',
                '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-fps_mode', 'passthrough', str(self.path(k).with_suffix('.part.mkv'))], stdin=subprocess.PIPE)
            self.p.stdin.write(data)
        self.n += 1; T3 = time.time(); self.spent = [x + y for x, y in zip(self.spent, (T0 - self.last if self.n > 1 else 0, T1 - T0, T2 - T1, T3 - T2))]; self.last = T3
        if a.limit and self.n >= a.limit: raise Enough
        if self.n % 60 == 0: print(f'  {self.scene}.{k:02d} {self.n} pictures {(time.time() - self.t0) / self.n:.2f} s each (play %.2f, trace %.2f, read %.2f, write %.2f), views and rays {rays}' % tuple(x / self.n for x in self.spent), flush=True)
    def close(self):
        if not self.p: return
        self.p.stdin.close(); assert self.p.wait() == 0; self.p = None
        part = self.path(self.k).with_suffix('.part.mkv'); part.replace(self.path(self.k)); self.done.append((self.k, self.n)); print(f'{self.scene}.{self.k:02d} done, {self.n} pictures', flush=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('mode', choices=['try', 'film']); ap.add_argument('scene'); ap.add_argument('--lang', default='en'); ap.add_argument('--size', type=int, default=3840)
    ap.add_argument('--views', type=int, default=4); ap.add_argument('--samples', type=int, default=12); ap.add_argument('--grid', type=float, default=.5); ap.add_argument('--every', type=int, default=0, help='film: save every so many pictures as stills instead of a video')
    ap.add_argument('--jpeg', action='store_true', help='film: read the pictures as JPEG at full quality, which is faster'); ap.add_argument('--limit', type=int, default=0, help='film: stop after so many pictures of the first stretch'); ap.add_argument('--only', default=''); ap.add_argument('--still', type=float, default=4, help='try: seconds between stills'); ap.add_argument('--stub', action='store_true'); ap.add_argument('--html', default='play/qa.html'); a = ap.parse_args()
    a.only = {int(x) for x in a.only.split(',') if x}; dry = a.mode == 'try'; a.exact = not dry; a.draft = 0
    if dry: a.size = W; a.mode = 'plan'
    folder = OUT / a.lang; folder.mkdir(parents=True, exist_ok=True)
    args = ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--ignore-gpu-blocklist']
    a.launch = dict(executable_path=os.environ['CHROME'], args=args + ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox']) if os.environ.get('CHROME') else dict(channel='chrome', headless=True, args=args + ['--enable-gpu'])
    with sync_playwright() as pw:
        T = time.time(); b, p, errors = open_page(pw, a, a.lang, 'low' if dry else 'photoreal'); tape = None if dry else Tape(folder, a.scene, a)
        f = Player(p, a, a.scene, tape); f.lang = a.lang; f.begin()
        if dry:
            for old in folder.glob(a.scene + '.t*.jpg'): old.unlink()
            if a.stub: p.evaluate(STUB)
            nxt = [0]
            def still(f):
                if f.t < nxt[0]: return
                nxt[0] = f.t + 1000 * a.still
                if a.stub: p.evaluate("()=>{window.__draw=true;for(let i=0;i<2;i++)__film.step(17)}"); f.t += 34
                p.screenshot(path=str(folder / f'{a.scene}.t{round(f.t / 100):05d}.jpg'), type='jpeg', quality=70)
                if a.stub: p.evaluate("()=>{window.__draw=false}")
            f.sink = still if a.still else None
        try: getattr(scenes, a.scene)(f)
        except Enough: pass
        except Exception:
            p.screenshot(path=str(folder / (a.scene + '.failed.png'))); print(' '.join(p.locator('body').inner_text().split())[:1500]); raise
        finally:
            if tape: tape.close()
        if f.rolling: f.cut()
        name = a.scene + ('.try' if dry else '.test' if a.limit or a.every else '')
        (folder / (name + '.json')).write_text(json.dumps(dict(scene=a.scene, lang=a.lang, cuts=f.cuts, trace=f.trace, end=f.t), ensure_ascii=False, indent=1), encoding='utf-8')
        (folder / (name + '.sound.json')).write_text(json.dumps(p.evaluate('()=>__heard')), encoding='utf-8')
        print('END', a.scene, a.lang, 'game page %.1f s' % (f.t / 1000), 'filmed %.1f s in %d stretches' % (sum(c[2] - c[1] for c in f.cuts) / 1000, len(f.cuts)), 'took %.0f s' % (time.time() - T), 'errors', len(errors), errors[:3], flush=True); b.close()


if __name__ == '__main__': main()
