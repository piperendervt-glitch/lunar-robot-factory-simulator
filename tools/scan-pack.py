"""Offline preparation of ambientCG tiles and Apollo 16 scans.
Usage: python -I -B scan-pack.py <scan-root> <output> [--compact] [--no-shots]
Requires Python 3.12, numpy, Pillow, scipy, Node, local esbuild and three.
Only the optional screenshot stage starts a browser (CHROME override).
"""
import sys
if not sys.flags.isolated or not __debug__:
    raise SystemExit("Run with python -I, without -O, for isolated input and validation")


from pathlib import Path
import numpy as np
import json
from PIL import Image

ROCK_IDS = ['60019-4','60025-241','60639-0','65035-0','67016-2']
LEVELS = [12000,2000,300]

def read_scan(obj):
    # Fixed VGL subset. Never follow mtllib / map_Kd / executable directives.
    if obj.stat().st_size > 20_000_000:
        raise ValueError('OBJ too large')
    rows = {b'v':[], b'vt':[], b'f':[]}
    with obj.open('rb') as fh:
        for line in fh:
            key,_,data = line.partition(b' ')
            if key in rows:
                if len(line)>200 or len(rows[key])>=240000: raise ValueError('bad OBJ record')
                rows[key].append(data.strip())
    def section(key,cols,dtype):
        buf = b' '.join(rows[key]).replace(b'/', b' ')
        x = np.fromstring(buf, dtype=dtype, sep=' ').reshape(-1,cols)
        if len(x)!=len(rows[key]) or not np.isfinite(x).all(): raise ValueError('invalid OBJ')
        return x
    v = section(b'v',3,float)
    uv = section(b'vt',2,float)
    faces = section(b'f',6,np.int32)-1
    f,ft = faces[:,::2],faces[:,1::2]
    if min(f.min(),ft.min())<0 or f.max()>=len(v) or ft.max()>=len(uv) or abs(v).max()>1 or abs(uv).max()>1.001:
        raise ValueError('invalid scan range')
    return dict(v=v,uv=uv,f=f,ft=ft)

def original(src,work,key):
    obj, = (src/('rock-'+key)/'files').glob('*.obj')
    data = read_scan(obj)
    np.savez(work/(key+'.npz'),**data)
    print(key, len(data['f']), np.ptp(data['v'],axis=0),flush=True)

def check_manual():
    # GL +Y = green. A right triangle 3:4:5 gives y=.6, z=.8.
    nx,ny=np.array([.5,.8])*2-1
    np.testing.assert_allclose([nx,ny,np.sqrt(1-nx*nx-ny*ny)],[0,.6,.8])
    # 1/3 along [-2,4] is zero; tetrahedron: 4 faces, 6 edges.
    assert -2+21845*6/65535==0
    assert 2*4-4==4 and 3*4//2==6 and 2*6002-4==12000



"""ambientCG preparation. Read only fixed JPEG data paths, never pack archives or scripts."""
from pathlib import Path
from io import BytesIO
import json
import numpy as np
from PIL import Image, ImageFile
from scipy.ndimage import gaussian_filter, uniform_filter

# Width [m], B.g role, quantizer steps for XY, roughness, B RGB.
_MAT_SPECS = {
    'Foil002': (.40, 'metal', 4, 11, (14, 12, 9)),
    'PaintedMetal001': (.35, 'wear', 5, 12, (12, 16, 19)),
    'Metal038': (.50, 'metal', 5, 9, (12, 15, 14)),
    'Metal009': (.30, 'metal', 4, 12, (14, 12, 21)),
    'Metal062C': (.60, 'metal', 6, 16, (14, 12, 12)),
    'Fabric048': (.48, 'none', 6, 13, (14, 12, 12)),
    'Fabric019': (.06, 'none', 7, 17, (24, 12, 22)),
    'Plastic018B': (.50, 'none', 9, 22, (20, 12, 21)),
    'Concrete034': (1.60, 'none', 8, 16, (15, 12, 14)),
    'Scratches005': (.40, 'mask', 8, 20, (14, 17, 21)),
    'Smear001': (.25, 'mask', 6, 12, (14, 11, 12)),
    'SurfaceImperfections015': (.50, 'mask', 4, 16, (22, 18, 24)),
}

# Alternate quantization for the base64 page. Resolution, scaling and code paths
# are identical so switching variants requires no shader changes.
_MAT_COMPACT = {
    'Foil002': (5, 12, (14, 12, 11)),
    'PaintedMetal001': (6, 15, (12, 22, 26)),
    'Metal038': (7, 11, (16, 16, 18)),
    'Metal009': (6, 15, (19, 12, 25)),
    'Metal062C': (9, 22, (14, 12, 12)),
    'Fabric048': (7, 15, (18, 16, 14)),
    'Fabric019': (11, 20, (29, 12, 28)),
    'Plastic018B': (13, 26, (26, 12, 25)),
    'Concrete034': (11, 21, (18, 12, 20)),
    'Scratches005': (13, 23, (14, 22, 28)),
    'Smear001': (6, 12, (14, 11, 12)),
    'SurfaceImperfections015': (6, 17, (29, 21, 28)),
}


def _mat_unit(v):
    return v / np.maximum(1e-7, np.linalg.norm(v, axis=-1, keepdims=True))


def _mat_xyz(xy):
    z = np.sqrt(np.maximum(0, 1 - np.sum(xy*xy, axis=-1, keepdims=True)))
    return _mat_unit(np.concatenate((xy, z), axis=-1))


def _mat_angle(x, y):
    return np.rad2deg(2*np.arcsin(np.minimum(1, np.linalg.norm(x-y, axis=-1)*.5)))


def _mat_height(d, v, mm, sigma):
    # +V points up, +image row points down. Fit a full 0..1 height span.
    gy, gx = np.gradient(gaussian_filter(d, sigma, mode='wrap'))
    grad = np.stack((-gx, gy), axis=-1)
    slope = gaussian_filter(v[..., :2]/np.maximum(v[..., 2:], .20), (sigma, sigma, 0), mode='wrap')
    a, b, c = (float(np.sum(z, dtype=np.float64)) for z in (grad*slope, grad*grad, slope*slope))
    return mm*a/b, a/(b*c)**.5


def _mat_tests():
    # Plane h rises by 3/4 per pixel to the right and falls by 3/4 upwards.
    y, x = np.indices((8, 8), dtype='f')
    slope = _mat_unit(np.full((8, 8, 3), [-3., 3., 4.]))
    span, corr = _mat_height((x+y)/16, slope, .25, 0)
    np.testing.assert_allclose([span, corr], [3., 1.], atol=1e-6)
    # Normal encoded as [0.8, 0.5] decodes to [.6, 0, .8].
    n = _mat_xyz(np.array([[.8, .5]])*2-1)
    np.testing.assert_allclose(n, [[.6, 0, .8]], atol=1e-6)
    np.testing.assert_allclose(_mat_angle(n, [[0, 0, 1]]), [36.86989765], atol=1e-6)
    np.testing.assert_allclose(350/1024, .341796875)


def _mat_axis(a, axis):
    return a.swapaxes(axis, 0)


def _mat_seam(a, axis):
    t = _mat_axis(a, axis)
    edge = np.mean(np.abs(t[0]-t[-1]), axis=0)
    inside = np.mean(np.abs(t[1:]-t[:-1]), axis=(0, 1), dtype=np.float64)
    return np.array([edge, inside])


def _mat_periodic(a):
    # Only mix pixels across a boundary with severe jumps. No mirror tiling.
    for axis in (0, 1):
        edge, inside = _mat_seam(a, axis)
        strength = np.where(edge > 1.08*inside, 1 - .66*inside/np.maximum(edge, 1e-8), 0)
        t = _mat_axis(a, axis)
        for k in range(6):
            amount = .5*strength*(1-k/6)**2
            delta = (t[-1-k]-t[k])*amount
            t[k] += delta
            t[-1-k] -= delta


def _mat_wear(metal, opacity, displacement):
    # Local CDF, periodic 163 px (56 mm) windows, 64 bins interpolated in
    # amplitude. Equalize statistically, without dividing the image into blocks.
    x = .47*metal + .34*opacity + .19*(1-displacement)
    x += .20*(x-uniform_filter(x, size=31, mode='wrap'))
    x = gaussian_filter(x, .55, mode='wrap')
    bins = 64
    s = np.minimum(np.sqrt(np.clip(x, 0, 1))*bins, bins-1e-4)
    result = np.empty_like(s)
    lo = np.zeros_like(s)
    for i in range(1, bins+1):
        hi = uniform_filter((s < i).astype('f'), size=163, mode='wrap')
        m = (s >= i-1) & (s < i)
        result[m] = lo[m] + (hi[m]-lo[m])*(s[m]-i+1)
        lo = hi
    return result


def _mat_grain(x):
    # Brushing runs horizontally (+U). Subtract the slow variation across V,
    # preserve hairlines and reinforce the 3 px band along the brush strokes.
    detail = x - uniform_filter(x, size=(23, 1), mode='wrap')
    return x.mean() + .75*detail + 1.03*uniform_filter(detail, size=(3, 7), mode='wrap')


def _mat_patch_std(x):
    return round(float(x.reshape((4, 256, 4, 256)).mean((1, 3)).std()), 5)


def _mat_scale_check(x):
    return [round(float(uniform_filter(x, size=s, mode='wrap').std()), 6) for s in (1, 4, 64)]


def _mat_input(src, name, width, role):
    decal = name == 'Smear001'
    w = 512 if name in ('Smear001', 'SurfaceImperfections015') else 1024
    h = 512 if name == 'Concrete034' else w
    shape = (h, w)

    def read(kind, mode='L'):
        path = src/name/'files'/f'{name}_2K-JPG_{kind}.jpg'
        if path.stat().st_size > 16_000_000:
            raise ValueError(name)
        with Image.open(path, formats=('JPEG',)) as im:
            expected = (2048, 1882 if decal else 1024 if name == 'Concrete034' else 2048)
            if im.size != expected or im.mode not in ('L', 'RGB'):
                raise ValueError(name)
            im = im.convert(mode)
            if kind == 'Color':
                lut = np.arange(256, dtype='f')/255
                lut = np.where(lut <= .04045, lut/12.92, ((lut+.055)/1.055)**2.4)
                return np.stack([np.asarray(Image.fromarray(lut[np.asarray(band)]).resize(
                    (w, h), Image.Resampling.BOX)) for band in im.split()], axis=-1)
            if decal:
                pad = Image.new(mode, (2048, 2048), (128, 128, 255) if mode == 'RGB' else 0)
                pad.paste(im, (0, 83))
                im = pad
            return np.asarray(im.resize((w, h), Image.Resampling.LANCZOS), dtype='f')/255

    v = _mat_unit(read('NormalGL', 'RGB')*2-1)
    neutral = np.ones(shape, 'f')
    # Four overlays/tints have no base albedo of their own.
    rgb = [1., 1., 1.]
    review = {}
    brightness = neutral.copy()
    if name == 'Metal062C':
        rgb = [.54]*3
    elif name not in ('PaintedMetal001', 'Smear001', 'Scratches005'):
        linear = read('Color', 'RGB')
        rgb = np.mean(linear, axis=(0, 1), dtype=np.float64).round(6).tolist()
        lum = linear @ np.array([.2126, .7152, .0722], 'f')
        # 65 px box low pass, applied three times to approximate a broad Gaussian.
        base = lum
        for _ in range(3):
            base = uniform_filter(base, 235 if name == 'Metal038' else 65, mode='wrap')
        brightness = np.clip(lum/np.maximum(base, .01), .48, 1.52)
        brightness /= brightness.mean(dtype=np.float64)
        if name in ('Metal038', 'Metal009'):
            relative = lum/lum.mean()
            review['sourceLuma'] = _mat_scale_check(relative)
            if name == 'Metal038':
                brightness = 1+(brightness-1)*(relative.std()/brightness.std())
            else:
                brightness = _mat_grain(relative)
                review['grainUV'] = [1, 0]

    if role == 'wear':
        metal = read('Metalness')
    elif name == 'Metal062C':
        metal = neutral
    elif role == 'metal':
        metal = read('Metalness')
    elif decal:
        metal = read('Roughness')
    elif role == 'mask':
        metal = read('Opacity')
    else:
        metal = np.zeros(shape, 'f')

    if name == 'Scratches005':
        rough, height = .16+.72*metal, 1-metal
        span, corr = .04, None
    elif decal:
        rough, height = metal, metal
        span, corr = .010, None
    else:
        rough, height = read('Roughness'), read('Displacement')
        span, corr = _mat_height(height, v, width*1000/w, .65 if name == 'Metal009' else 2)
        if span <= 0 or corr < .5:
            raise ValueError(f'GL or height mismatch: {name}')
        if role == 'wear':
            review['wearThreshold'] = True
            review['sourcePatchStd'] = _mat_patch_std(metal)
            metal = _mat_wear(metal, read('Opacity'), height)
        if name in ('Metal038', 'Metal009'):
            review['sourceRoughness'] = _mat_scale_check(rough)
        if name == 'Metal009':
            rough = np.clip(_mat_grain(rough), 0, 1)
            height = np.clip(_mat_grain(height), 0, 1)

    b = np.stack((brightness*.5, metal, height), -1)
    sigma = {'Plastic018B':.73, 'Scratches005':.56, 'Metal009':.40}.get(name)
    if sigma:
        b = gaussian_filter(b, (sigma, sigma, 0), mode='wrap')
    if role == 'wear':
        b[..., 2] = gaussian_filter(height, .44, mode='wrap')
    if decal:
        # Black 16-pixel gutter, 16 more pixels of falloff, including the A channels.
        y, x = np.indices(shape)
        mask = np.clip((np.minimum.reduce((x, y, w-1-x, h-1-y))-16)/16., 0, 1)
        b *= mask[..., None]
    else:
        _mat_periodic(v)
        _mat_periodic(rough[..., None])
        _mat_periodic(b)
        v = _mat_unit(v)
        b[..., 0] *= .5/b[..., 0].mean(dtype=np.float64)
    a = np.dstack((v[..., :2]*.5+.5, rough))
    if decal:
        a *= mask[..., None]
    meta = dict(sizeM=[width, width*h/w], pixels=[w, h], colorLinear=rgb,
                heightMM=round(span, 4), heightFit=None if corr is None else round(corr, 4),
                bg=role, tile=not decal, source='https://ambientcg.com/view?id='+name)
    meta.update(review)
    if name == 'Metal062C':
        meta['sourceHeightMM'] = meta['heightMM']
        meta['heightMM'] = 0
        b[..., 2] = .5
    return a, b, v, meta


def _mat_codec(a, codec, q):
    im = Image.fromarray(np.rint(np.clip(a*255, 0, 255)).astype('uint8'))
    buf = BytesIO()
    if codec == 'jpg':
        # Three independent DCT planes, lower DC step avoids 8x8 brightness steps.
        tables = [[2, *([step]*63)] for step in q]
        im.save(buf, 'JPEG', qtables=tables, subsampling=0, keep_rgb=True, optimize=True)
    else:
        im.save(buf, 'WEBP', quality=q, method=4)
    with Image.open(buf) as dec:
        result = np.asarray(dec, 'f')/255
    return buf.getvalue(), result


def _mat_jpg(a, q, tile):
    # For weak signals a DCT block boundary can dominate natural gradients even
    # on a seamless input. Blend matching boundary blocks only on those channels.
    encoded, decoded = _mat_codec(a, 'jpg', q)
    if tile:
        for attempt in (0, 1, 2):
            changed = False
            for axis in (0, 1):
                edge, inside = _mat_seam(decoded, axis)
                ratio = edge/np.maximum(inside, 1e-9)
                bad = ratio > 1.20
                if not bad.any():
                    continue
                f = np.where(bad, 1-.86/np.maximum(1, ratio)**2 if not attempt else .95 if attempt == 1 else 1., 0)
                t = _mat_axis(a, axis)
                for k in range(14):
                    fade = min(1., (14-k)/7)
                    delta = (t[-1-k]-t[k]) * (.5*f*fade)
                    t[k] += delta
                    t[-1-k] -= delta
                changed = True
            if not changed:
                break
            encoded, decoded = _mat_codec(a, 'jpg', q)
    return encoded, decoded


def _mat_dist(v, d, active):
    err = _mat_angle(v, _mat_xyz(d[..., :2]*2-1))[active]
    return [round(float(err.mean()), 4), round(float(np.percentile(err, 95)), 4)]


def _mat_compare_foil(out, a, jpeg, webp):
    # The narrow Blinn highlight exaggerates stair steps in a 1K crop.
    tiles = []
    for sample in (a, jpeg, webp):
        xy = sample[368:528, 500:660, :2]*2-1
        n = _mat_xyz(xy)
        reflection = np.maximum(0, n@_mat_unit(np.array([.25, -.10, .96])))**84
        brightness = .08 + .34*np.clip(n[..., 0]+.32, 0, 1) + 1.25*reflection
        tiles.append((np.clip(brightness, 0, 1)**(1/2.2)*255).astype('uint8'))
    Image.fromarray(np.hstack(tiles)).resize((1920, 640), Image.Resampling.NEAREST).save(out/'foil-4x.png')


def _mat_report(out, entries, total):
    j = sum(m['bytes'][0] for m in entries.values())
    b = sum(m['bytes'][1] for m in entries.values())
    wp = sum(m['webp94Bytes'] for m in entries.values())
    steel = entries['Metal062C']['sourceHeightMM']
    brush = entries['Metal009']
    zinc = entries['Metal038']
    wear = entries['PaintedMetal001']

    def contrast(m, field, index):
        return f"{m['source'+field][index]:.5f} → {m['decoded'+field][index]:.5f}"
    lines = [
        '## 材質 12 種',
        '',
        f'配布対象は materials/ の 24 枚と materials.json。A {j:,} B、B {b:,} B、目録を含め **{total:,} bytes**。'
        '下表の名前は各 [ambientCG](https://ambientcg.com/) 素材へのリンク。提供条件は [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。',
        '',
        '|素材|幅 × 高さ m|画像 px|線形平均 RGB|粗さ|高さ幅 mm|勾配の一致度|',
        '|---|---:|---:|---|---:|---:|---:|',
    ]
    for name, m in entries.items():
        size = ' × '.join(f'{x:g}' for x in m['sizeM'])
        px = ' × '.join(map(str, m['pixels']))
        rgb = ' / '.join(f'{x:.3f}' for x in m['colorLinear'])
        fit = '—' if m['heightFit'] is None else f"{m['heightFit']:.3f}"
        span = f"{m['heightMM']:.3f}" if name != 'Metal062C' else f'{steel:.3f} → 0'
        lines.append(f"|[{name}]({m['source']})|{size}|{px}|{rgb}|{m['roughness']:.3f}|{span}|{fit}|")
    lines.extend([
        '',
        '### 読み込みと使い分け',
        '',
        '- A と B は両方ともデータ用 RGB。Three.js の NoColorSpace、通常の flipY=true。タイルは RepeatWrapping、'
        'UV は面に沿った距離 m を sizeM.xy で割る。A.rg × 2 − 1 が接空間の XY で、Z は √max(0, 1 − X² − Y²)。'
        '正規化して使う。法線は NormalGL を縮小後に単位化。A.b は知覚的粗さ、roughness は復号後の平均。',
        '- B.r × 2 × brightnessGain は平均 1 の色倍率。Color を線形に戻して面積平均し、'
        '輝度を周期境界で平滑化した値で割った。平滑化は原則 65 px の窓で 3 回。極端な明暗を抑えてから正規化し、'
        '復号後の平均のずれも補正した。掛ける基準色 colorLinear は元画像の線形平均か下記の置換色。'
        'B.g は bg に従う。metal は金属率、none はゼロ、wear ははげのしきい値用の順位、mask は汚れなどの強さ。'
        'B.b × heightMM が相対高さ mm。高いほど凸。基準面が必要なら平均か局所平均を引く。',
        '- Scratches005 は Opacity を傷、1 − Opacity を高さ、0.16 + 0.72 × Opacity を粗さにした。'
        'Smear001 は縦横比を保ち上下に余白を足した。Roughness を貼り絵の強さ・粗さ・高さに兼用し、'
        '周囲を 16 px でフェードして端の 16 px を全チャンネルでゼロにした。ClampToEdgeWrapping、'
        'B.g > 0.01 の範囲だけ元の面に重ねる。平均と誤差も有効域で測った。これら 2 種と PaintedMetal001 は白を乗算の基準とした。',
        f'- Metal062C は線形 0.54 の無彩色と金属率 1 を仮置きし、粗さと法線だけを使用。'
        f'元の高さ推定 {steel:.3f} mm は sourceHeightMM に記録し、B.b は中立、heightMM は 0。'
        '茶色と黄色の Color は読み込んでいない。Smear001 と SurfaceImperfections015 は広い汚れの分布に使うため 512 px。'
        '後者の最細粒は弱まる。Plastic018B、Scratches005、PaintedMetal001 の高さと Metal009 の B は圧縮前に '
        'σ 0.40〜0.73 px の弱いぼかしを入れた。',
        '',
        '### 1 m の板での見え方を調整した 3 種',
        '',
        '輝度と粗さは元の 1K 相当 → 復号後の標準偏差で比較した。輝度は平均 1 の線形値。',
        '',
        '- Metal009 の筋は +U 方向（grainUV = [1, 0]）。異方性の接線をこれに合わせ、'
        '向きの違う重ね貼りは避ける。V 方向 23 px の移動平均を引いて輝度・粗さ・高さの大きなむらを抑え、'
        '幅 3 px 前後の筋を補強した。64 px 四方の平均で比較すると、'
        f"輝度 {contrast(brush, 'Luma', 2)}、粗さ {contrast(brush, 'Roughness', 2)}。"
        f"4 px 四方の平均では輝度 {contrast(brush, 'Luma', 1)}。復号後の隣接輝度差の標準偏差は縦が横の {brush['grainRatio']:.1f} 倍。",
        '- Metal038 は平滑化の窓を 235 px へ広げ、結晶が残るよう輝度のばらつきを原図に合わせた。'
        f"輝度 {contrast(zinc, 'Luma', 0)}、粗さ {contrast(zinc, 'Roughness', 0)}。"
        '元の粗さの差は小さい。遠目では金属の映り込みの強さにも左右される。',
        '- PaintedMetal001 の B.g はしきい値で使う。金属率・Opacity・反転高さを 47 対 34 対 19 で合わせて'
        '局所コントラストを調整し、各画素を一辺約 56 mm 内の順位に変換した。'
        f"復号後に B.g > 0.95 で深い傷を中心に {wear['coverage95']*100:.2f} %、"
        f"B.g > 0.5 で広く {wear['coverage50']*100:.2f} % が露出する。"
        f"4 × 4 区画の平均値の標準偏差は元の金属率 {wear['sourcePatchStd']:.5f} から {wear['patchStd']:.5f} に低下。"
        '部品上の場所と摩耗量でしきい値を決め、境界は smoothstep でなじませる。遠距離で平均化されると細い傷は消える。',
        '',
        '### 寸法の根拠と手計算',
        '',
        '1. 350 mm ÷ 1024 = 0.341796875 mm/px。実寸は 72c の指定を使用した。高さ幅は実測値ではない。'
        '原則として Displacement の 0〜1 に対する幅を求めた。法線の XY/Z に対し、'
        '画像の右に負、下に正として高さ画像の勾配を最小二乗で当てはめ、画素寸法を掛けた。'
        '微分前の平滑化は原則 σ 2 px、細い筋の Metal009 は 0.65 px。表の一致度は両ベクトルの余弦。'
        '低いものほど幅の不確かさが大きい。変位図のない傷と拭き跡には仮の 0.040、0.010 mm を与えた。',
        '2. 右と下へ 1/16 ずつ増える高さ、0.25 mm/px、幅 3 mm なら傾斜は 3/4。'
        'GL 法線は (−3, +3, 4) の方向で、逆算すると 3 mm に戻る。',
        '3. A.rg = (0.8, 0.5) なら復号値は (0.6, 0, 0.8)。真上との差は acos(0.8) = 36.86989765°。'
        '上記の計算を処理前に自動照合する。',
        '',
        '### 法線の圧縮比較',
        '',
        '法線図 A の同じ入力を JPEG と WebP で往復した。全有効画素の正規化した法線間の角度を '
        '2 asin(差ベクトルの長さ / 2) で測った。縮小前の 2K との差は含まない。'
        'JPEG は keep_rgb、4:4:4、DC の量子化幅 2、AC はチャンネル別に一定。表は AC の幅。'
        f'WebP は非可逆品質 94、合計 {wp:,} bytes。全素材で JPEG の角度が小さかった。'
        'B も独立 RGB の JPEG に統一し、金属率や傷が色や高さへ混ざるのを避けた。',
        '',
        '|素材|JPEG A bytes|AC XY / 粗さ|平均 / P95 °|WebP A bytes|平均 / P95 °|JPEG B bytes|',
        '|---|---:|---:|---:|---:|---:|---:|',
    ])
    for name, m in entries.items():
        js, bs = m['bytes']
        xy, _, rough = m['jpegSteps'][0]
        ja, jp = m['angleDeg']
        wa, wp95 = m['webp94AngleDeg']
        lines.append(f"|{name}|{js:,}|{xy} / {rough}|{ja:.3f} / {jp:.3f}|{m['webp94Bytes']:,}|{wa:.3f} / {wp95:.3f}|{bs:,}|")
    lines.extend([
        '',
        '[箔の 4 倍拡大](foil-4x.png) は左から圧縮前、採用 JPEG、WebP。1K の同じ 160 px 四方に'
        '細いハイライトを当てた。右は右下がりの細い反射が太く連なり、左下の細線もぼやける。'
        '中央は斜線が別々に残る。元の 1K の画素段差と僅かな粒は残る。',
        '',
        '### 継ぎ目の検査',
        '',
        '各方向で先頭と末尾の 1 px の差を、内部の隣接 1 px の差と比較した。表は復号後の全 6 チャンネルで'
        '平均した絶対差（8 bit 換算）とその比。チャンネル別の値は目録の seam（0〜1 単位、A.rgb, B.rgb 順）。'
        '著しい境界差はまず端から 6 px、JPEG 復号後にも大きいチャンネルは端の 1 ブロックを中心に'
        '反対側と混ぜて再圧縮した。両軸、各チャンネルで端の差が内部の 1.25 倍 + 0.025 階調を超えれば停止する。'
        'これは平均段差の検査なので、局所的な模様の切れや周期性は別に確認する。Smear001 は四辺の完全なゼロを検査した。',
        '',
        '|素材|左右 端 / 内部|比|上下 端 / 内部|比|',
        '|---|---:|---:|---:|---:|',
    ])
    for name, m in entries.items():
        if m['tile']:
            row = [name]
            for axis in ('u', 'v'):
                s = m['seam'][axis]
                row.extend([f"{np.mean(s['edge'])*255:.2f} / {np.mean(s['inside'])*255:.2f}", f"{s['ratio']:.3f}"])
            lines.append('|'+'|'.join(row)+'|')
    (out/'materials-report.md').write_text('\n'.join(lines)+'\n', encoding='utf8')


def pack_materials(src, out, compact=False):
    _mat_tests()
    (out/'materials').mkdir(parents=True, exist_ok=True)
    old_block = ImageFile.MAXBLOCK
    ImageFile.MAXBLOCK = max(5*1024*1024, old_block)
    entries = {}
    try:
        for name, (width, role, step, rough_step, b_steps) in _MAT_SPECS.items():
            if compact:
                step, rough_step, b_steps = _MAT_COMPACT[name]
            a, b, v, meta = _mat_input(src, name, width, role)
            aq = (step, step, rough_step)
            jpg, d = _mat_jpg(a, aq, meta['tile'])
            v = _mat_xyz(a[..., :2]*2-1)
            webp, w = _mat_codec(a, 'webp', 94)
            active = b[..., 1] > .01 if not meta['tile'] else slice(None)
            meta['A'] = f'materials/{name}-A.jpg'
            meta['B'] = f'materials/{name}-B.jpg'
            meta['jpegSteps'] = [aq, b_steps]
            meta['angleDeg'] = _mat_dist(v, d, active)
            meta['webp94AngleDeg'] = _mat_dist(v, w, active)
            meta['webp94Bytes'] = len(webp)
            if name == 'Foil002':
                _mat_compare_foil(out, a, d, w)
            aux, e = _mat_jpg(b, b_steps, meta['tile'])
            meta['bytes'] = [len(jpg), len(aux)]
            meta['roughness'] = round(float(d[..., 2][active].mean()), 6)
            meta['brightnessGain'] = round(.5/float(e[..., 0][active].mean()), 7)
            if role == 'wear':
                mask = e[..., 1]
                meta['patchStd'] = _mat_patch_std(mask)
                meta['coverage95'] = round(float(np.mean(mask > .95)), 5)
                meta['coverage50'] = round(float(np.mean(mask > .50)), 5)
            if name in ('Metal038', 'Metal009'):
                luma = 2*e[..., 0]*meta['brightnessGain']
                meta['decodedLuma'] = _mat_scale_check(luma)
                meta['decodedRoughness'] = _mat_scale_check(d[..., 2])
                if name == 'Metal009':
                    meta['grainRatio'] = round(float(np.diff(luma, axis=0).std()/np.diff(luma, axis=1).std()), 3)
            decoded = np.dstack((d, e))
            if meta['tile']:
                meta['seam'] = {}
                for axis, label in [(1, 'u'), (0, 'v')]:
                    edge, inside = _mat_seam(decoded, axis)
                    if np.any(edge > 1.25*inside + .025/255):
                        raise ValueError(f'{name} {label} texture seam')
                    meta['seam'][label] = dict(edge=edge.astype(float).round(7).tolist(), inside=inside.round(7).tolist(),
                                               ratio=round(float(edge.sum()/max(inside.sum(), 1e-9)), 4))
            else:
                if np.max(decoded[[0, -1]]) or np.max(decoded[:, [0, -1]]):
                    raise ValueError('decal gutter')
            (out/meta['A']).write_bytes(jpg)
            (out/meta['B']).write_bytes(aux)
            entries[name] = meta
            print(name, meta['bytes'], meta['angleDeg'], [s['ratio'] for s in meta.get('seam', {}).values()], flush=True)
    finally:
        ImageFile.MAXBLOCK = old_block
    dest = out/'materials.json'
    dest.write_text(json.dumps(entries, indent=2, allow_nan=False)+'\n', encoding='utf8')
    total = sum(sum(m['bytes']) for m in entries.values())+dest.stat().st_size
    print('materials bytes', total, flush=True)
    if total > (7_380_000 if compact else 8_950_000):
        raise ValueError('material size')
    _mat_report(out, entries, total)
    return entries

"""Surface nets + batch quadric decimation. Inputs and outputs in metres."""
import json
import numpy as np
from scipy import ndimage as ndi
from scipy import sparse
from scipy.spatial import cKDTree


def dot(a, b):
    return np.einsum("...i,...i->...", a, b)


def norm(a):
    return np.sqrt(dot(a, a))


def faces(v, f):
    a, b, c = v[f].transpose(1, 0, 2)
    n = np.cross(b-a, c-a)
    area = norm(n)
    quality = (2*np.sqrt(3)*area /
               np.maximum(1.e-30, dot(b-a, b-a)+dot(c-b, c-b)+dot(a-c, a-c)))
    return n, area, quality


def edges(f):
    return f.ravel(), f[:, [1, 2, 0]].ravel()


def duplicate_edges(f, count):
    a, b = edges(f)
    key = a.astype(np.int64)*count+b
    ind = key.argsort()
    dup = np.where(np.diff(key[ind]) == 0)[0]
    return ind[np.r_[dup, dup+1]]//3


def topology(v, f):
    if 2*len(v)-len(f) != 4 or len(duplicate_edges(f, len(v))) != 0:
        return False
    a, b = edges(f)
    return np.array_equal(np.sort(a.astype(np.int64)*len(v)+b),
                          np.sort(b.astype(np.int64)*len(v)+a))


def grid_inside(v, f, shape):
    # Evaluate the integer winding number on vertical rays. A fractional
    # grid origin avoids rays through source vertices.
    a, b, c = v[f].transpose(1, 0, 2)
    lo = np.ceil(np.minimum(np.minimum(a, b), c)[:, :2]).astype(np.int32)
    hi = np.floor(np.maximum(np.maximum(a, b), c)[:, :2]).astype(np.int32)
    size = hi-lo+1
    counts = size[:, 0]*size[:, 1]
    if counts.sum() > 2_000_000:
        raise ValueError("Unexpected scan raster workload")
    tri = np.repeat(np.arange(len(f)), counts)
    step = np.arange(len(tri)) - (np.cumsum(counts)-counts)[tri]
    x = lo[tri, 0] + step % size[tri, 0]
    y = lo[tri, 1] + step // size[tri, 0]
    d, e = b-a, c-a
    det = (d[:, 0]*e[:, 1]-d[:, 1]*e[:, 0])[tri]
    dx, dy = x-a[tri, 0], y-a[tri, 1]
    with np.errstate(divide="ignore", invalid="ignore"):
        u = (dx*e[tri, 1] - dy*e[tri, 0])/det
        w = (dy*d[tri, 0] - dx*d[tri, 1])/det
        ok = (u >= 0) & (w >= 0) & (u+w <= 1)
    t = tri[ok]
    z = np.ceil(a[t, 2]+d[t, 2]*u[ok]+e[t, 2]*w[ok]).astype(np.int32)
    winding = np.zeros(shape, np.int32)
    np.add.at(winding, (x[ok], y[ok], z), -np.sign(det[ok]).astype(np.int32))
    np.cumsum(winding, axis=2, out=winding)
    return winding > 0


def outer(inside):
    groups, _ = ndi.label(inside)
    solid = np.argmax(np.bincount(groups.ravel())[1:])+1
    return ndi.binary_fill_holes(groups == solid)


def surface_net(field):
    # One vertex per active cell at the average zero crossing. Each sign
    # change emits a consistently oriented quad dual to its grid segment.
    ids, hits = [], []
    inside = field > .5
    basis = np.eye(3, dtype=np.int32)
    for i in range(3):
        p = np.array(np.nonzero(np.diff(inside, axis=i)), np.int32).T
        a = field[tuple(p.T)]
        b = field[tuple((p+basis[i]).T)]
        hits.append(p + (((a-.5)/(a-b))[:, None])*basis[i])
        j, k = basis[(i+1)%3], basis[(i+2)%3]
        cells = np.stack([p-j-k, p-k, p, p-j], axis=1)
        cells[a < .5] = cells[a < .5, ::-1]
        ids.append(np.ravel_multi_index(tuple(cells.transpose(2, 0, 1)), field.shape))
    _, quads = np.unique(np.vstack(ids).ravel(), return_inverse=True)
    positions = np.vstack(hits)
    v = np.stack([np.bincount(quads, weights=np.repeat(col, 4)) for col in positions.T],
                 axis=1)/np.bincount(quads)[:, None]
    q = quads.reshape(-1, 4).astype(np.int32)
    a, b, c, d = v[q].transpose(1, 0, 2)
    turn = norm(a-c) > norm(b-d)
    q[turn] = q[turn][:, [1, 2, 3, 0]]
    f = q[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 3)
    return v, f


def resolve_cells(field):
    # Resolve ambiguous saddle faces before connecting adjacent cells.
    for _ in range(8):
        count = 0
        for axis in range(3):
            m = np.moveaxis(field, axis, -1)
            a = m > .5
            bad = ((a[1:, 1:] == a[:-1, :-1]) & (a[1:, :-1] == a[:-1, 1:]) &
                   (a[1:, 1:] != a[1:, :-1]))
            if not bad.any():
                continue
            p = np.array(np.where(bad)).T
            q = p[:, None]+np.array([[0,0,0],[1,0,0],[0,1,0],[1,1,0]])
            t = m[tuple(q.transpose(2, 0, 1))]
            key = tuple(q[np.arange(len(t)), abs(t-.5).argmin(axis=1)].T)
            m[key] = np.where(m[key] > .5, .42, .58)
            count += len(t)
        if not count:
            break
    # Avoid nearly tangent intersections leaving nearly coincident vertices.
    field[(field >= .5) & (field < .52)] = .52
    field[(field < .5) & (field > .48)] = .48


def remesh(v, f, resolution=184):
    span = np.ptp(v, axis=0)
    pitch = span.max()/resolution
    origin = v.min(0)-pitch*np.array([6.01731, 6.54713, 6.35197])
    inside = outer(grid_inside((v-origin)/pitch, f, np.ceil(span/pitch).astype(int)+14))
    for radius, blur in ((0, .68), (1, .75), (2, .85), (3, 1.), (4, 1.25), (4, 1.75)):
        mask = inside
        if radius:
            t = np.arange(-radius, radius+1)**2
            ball = t[:, None, None]+t[None, :, None]+t[None, None, :] <= radius*radius
            mask = outer(ndi.binary_closing(inside, structure=ball))
        field = ndi.gaussian_filter(mask.astype(np.float32), blur)
        resolve_cells(field)
        pts, tri = surface_net(field)
        if topology(pts, tri):
            return pts*pitch+origin, tri, [resolution, radius, blur]
    raise ValueError("Could not recover a single sphere-topology shell")


def check_geometry():
    # Regular tetrahedron: 4 outward triangles, 6 distinct edges, V-E+F=2.
    v = np.array([[0., 0., 0.], [1., 1., 0.], [1., 0., 1.], [0., 1., 1.]])
    f = np.array([[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]])
    n, area, quality = faces(v, f)
    assert len(f) == 2*len(v)-4 and topology(v, f)
    assert np.allclose(n[0], [1., -1., -1.]) and np.allclose(area, np.sqrt(3.))
    assert np.allclose(quality, 1.) and np.all(dot(n, v[f[:, 0]]-.5) > 0)
    assert np.allclose(-.25+np.array([0., 21845., 65535.])/65535*.75, [-.25, 0., .5])
    # Vertical projection, closest edge and closest corner on a right triangle.
    t = np.array([[[0., 0., 0.], [1., 0., 0.], [0., 1., 0.]]])
    p = np.array([[.25, .25, 2.], [1., 1., 0.], [-1., -1., 0.]])
    target = np.array([[.25, .25, 0.], [.5, .5, 0.], [0., 0., 0.]])
    assert np.allclose(nearest_triangle(p, np.repeat(t, 3, axis=0)), target)


def nearest_triangle(p, t):
    a, b, c = t.transpose(1, 0, 2)
    n = np.cross(b-a, c-a)
    q = p-n*(dot(p-a, n)/dot(n, n))[:, None]
    inside = np.ones(len(p), bool)
    best = np.full(len(p), np.inf)
    edge = np.empty_like(q)
    for u, w in ((a, b), (b, c), (c, a)):
        ab = w-u
        inside &= dot(np.cross(ab, p-u), n) >= 0.
        x = u+ab*np.clip(dot(p-u, ab)/dot(ab, ab), 0., 1.)[:, None]
        d2 = dot(x-p, x-p)
        use = d2 < best
        edge[use] = x[use]
        best[use] = d2[use]
    return np.where(inside[:, None], q, edge)


class TriangleQuery:
    """Exact projected distances via centroid spheres and a conservative bound."""
    def __init__(self, v, f):
        self.t = v[f]
        self.c = self.t.mean(1)
        self.radius = np.max(norm(self.t-self.c[:, None]), axis=1)
        self.tree = cKDTree(self.c)

    def nearest(self, points):
        # Every triangle that can beat the nearest centroid has centroid
        # distance <= that upper bound plus its own bounding radius.
        q = np.empty_like(points)
        face = np.empty(len(points), np.int32)
        for i in range(0, len(points), 2048):
            p = points[i:i+2048]
            bound = self.tree.query(p)[0]+1.e-12
            radius = bound+self.radius.max()
            if self.tree.query_ball_point(p, radius, return_length=True).sum() > 2_000_000:
                raise ValueError("Unexpected number of near triangles")
            lists = self.tree.query_ball_point(p, radius)
            ind = np.concatenate(lists)
            rows = np.repeat(np.arange(len(p)), [len(row) for row in lists])
            ok = norm(self.c[ind]-p[rows]) <= bound[rows]+self.radius[ind]
            rows, ind = rows[ok], ind[ok]
            x = nearest_triangle(p[rows], self.t[ind])
            d2 = dot(x-p[rows], x-p[rows])
            best = np.full(len(p), np.inf)
            np.minimum.at(best, rows, d2)
            take = best[rows] == d2
            q[rows[take]+i] = x[take]
            face[rows[take]+i] = ind[take]
        return q, face


def surface_samples(v, f, count=16384):
    rng = np.random.default_rng(7200)
    area = np.cumsum(faces(v, f)[1])
    choices = np.searchsorted(area, (np.arange(count)+rng.random(count))*area[-1]/count)
    r, s = rng.random((2, count, 1))
    a, b, c = v[f[choices]].transpose(1, 0, 2)
    return a+np.sqrt(r)*((b-a)*(1-s)+(c-a)*s)


def measure(original, samples, v, f, scale):
    result = {}
    for name, p, surface in (("toSource", surface_samples(v, f), original),
                             ("fromSource", samples, TriangleQuery(v, f))):
        x, _ = surface.nearest(p)
        d = norm(x-p)
        result[name] = dict(meanMM=d.mean()*1000., p95MM=np.percentile(d, 95)*1000.,
                            maxMM=d.max()*1000., meanPct=d.mean()*100/scale,
                            p95Pct=np.percentile(d, 95)*100/scale, maxPct=d.max()*100/scale)
    return result


def refine(original, v, f, low, span):
    # Pull the dual-net surface back to actual triangles after smoothing.
    # Two Jacobi steps include centroid residuals to avoid shrinkage.
    valence = np.bincount(f.ravel())[:, None]
    for _ in range(2):
        centers = v[f].mean(1)
        nearest, _ = original.nearest(np.vstack([v, centers]))
        t = np.zeros_like(v)
        for i in range(3):
            np.add.at(t, f[:, i], nearest[len(v):]-centers)
        offset = .25*(nearest[:len(v)]-v)+.85*t/valence
        n, area, _ = faces(v, f)
        for step in range(9):
            candidate = np.clip(v+offset, low, low+span)
            nn, aa, quality = faces(candidate, f)
            bad = (dot(nn, n) < .82*aa*area) | (quality < .27)
            if not bad.any():
                v = candidate
                break
            offset[np.unique(f[bad])] *= .5
    return v


def verify_shell(v, f):
    # Opposite use of every directed edge and one cyclic link per vertex.
    assert topology(v, f)
    a, b = edges(f)
    graph = sparse.coo_matrix((np.ones(len(a), np.int8), (a, b)), shape=(len(v),)*2)
    assert sparse.csgraph.connected_components(graph, directed=False, return_labels=False) == 1
    key = f.astype(np.int64)
    begin = (key*len(v)+key[:, [1,2,0]]).ravel()
    end = (key*len(v)+key[:, [2,0,1]]).ravel()
    order = np.argsort(begin)
    next_edge = np.searchsorted(begin[order], end[order])
    seen = np.zeros(len(begin), bool)
    for i in np.cumsum(np.r_[0, np.bincount(f.ravel())[:-1]]):
        while not seen[i]:
            seen[i] = True
            i = next_edge[i]
    assert seen.all()
    n, area, quality = faces(v, f)
    assert (area > 0).all() and np.sum(dot(n, v[f[:, 0]])) > 0
    assert quality.min() > .24 and len(np.unique(v, axis=0)) == len(v)


def verify_intersections(packed, f):
    # Integer predicates on the actual uint16 lattice. A 3x3 determinant
    # fits in signed 64 bits (absolute value <= 6*65535**3).
    tri = packed.astype(np.int64)[f]
    center = tri.mean(1)
    r = np.max(norm(tri-center[:, None]), axis=1)
    i, j = cKDTree(center).query_pairs(2*r.max()+1, output_type="ndarray").T
    lo, hi = tri.min(1), tri.max(1)
    close = np.all((lo[i] <= hi[j]) & (lo[j] <= hi[i]), axis=1)
    i, j = i[close], j[close]
    i, j = np.r_[i, j], np.r_[j, i]
    # For incident triangles the common vertex/edge is allowed. An actual
    # crossing still has to involve an edge opposite their common vertex.
    for k in range(3):
        a, b = f[i, k], f[i, (k+1)%3]
        test = np.all((f[j] != a[:, None]) & (f[j] != b[:, None]), axis=1)
        p, q = packed[a[test]], packed[b[test]]
        x, y, z = tri[j[test]].transpose(1,0,2)
        edge1, edge2, direction = y-x, z-x, q-p
        cross1, cross2 = np.cross(direction, edge2), np.cross(p-x, edge1)
        det = dot(edge1, cross1)
        sign = np.sign(det)
        u = dot(p-x, cross1)*sign
        v = dot(direction, cross2)*sign
        raw = dot(edge2, cross2)
        t = raw*sign
        # Fail closed on ambiguous coplanar cases.
        assert not np.any((det == 0) & (raw == 0))
        assert not np.any((det != 0) & (u >= 0) & (v >= 0) & (u+v <= abs(det)) &
                          (t >= 0) & (t <= abs(det)))


def measure_geometry(work, id, cfg):
    check_geometry()
    data = np.load(work/(id+".npz"), allow_pickle=False)
    v0, f0 = data["v"], data["f"]
    original = TriangleQuery(v0, f0)
    samples = surface_samples(v0, f0)
    scale = np.ptp(v0, axis=0).max()
    a, b = edges(f0)
    graph = sparse.coo_matrix((np.ones(len(a), np.int8), (a, b)), shape=(len(v0),)*2)
    count = sparse.csgraph.connected_components(graph, directed=False, return_labels=False)
    info = dict(id=id, config=cfg, extentMM=scale*1000, sourceFaces=len(f0),
                sourceComponents=count, levels=[])
    for goal in (12000, 2000, 300):
        z = np.load(work/f"{id}-{goal}.npz", allow_pickle=False)
        v, f = z["v"], z["f"]
        verify_shell(v, f)
        result = measure(original, samples, v, f, scale)
        quality = faces(v, f)[2]
        result.update(faces=len(f), vertices=len(v), qMin=quality.min(),
                      qMedian=np.median(quality), q05=np.percentile(quality, 5))
        info["levels"].append(result)
    (work/f"{id}-geometry.json").write_text(json.dumps(info, indent=2)+"\n", encoding="utf8")


def quadrics(v, f):
    n, area, _ = faces(v, f)
    n = n/area[:, None]
    t = np.column_stack([n, -dot(n, v[f[:, 0]])])
    q = t[:, :, None]*t[:, None, :]*area[:, None, None]
    result = np.zeros((len(v), 4, 4))
    for i in range(3):
        np.add.at(result, f[:, i], q)
    return result


def contract(v, f, q, target, ban):
    a, b = edges(f)
    k = a < b
    a, b = a[k], b[k]
    key = a.astype(np.int64)*len(v)+b
    if len(ban):
        k = ~np.isin(key, ban)
        a, b, key = a[k], b[k], key[k]
    # Minimize summed plane residuals with weak midpoint regularization.
    Q = q[a]+q[b]
    mid = (v[a]+v[b])*.5
    reg = .006*np.trace(Q[:, :3, :3], axis1=1, axis2=2)
    A = Q[:, :3, :3]+np.eye(3)*reg[:, None, None]
    r = reg[:, None]*mid-Q[:, :3, 3]
    x = np.linalg.solve(A, r[:, :, None])[:, :, 0]
    diff = v[a]-v[b]
    d2 = dot(diff, diff)
    far = dot(x-mid, x-mid) > d2*.49
    x[far] = mid[far]
    y = np.column_stack([x, np.ones(len(x))])
    cost = dot(y, np.einsum("ijk,ik->ij", Q, y)) + reg*(dot(x-mid, x-mid)+d2*.22)
    best = np.full(len(v), np.inf)
    np.minimum.at(best, a, cost)
    np.minimum.at(best, b, cost)
    ids = np.where((best[a] == cost) & (best[b] == cost))[0]
    # Tie breaking including exact symmetries.
    order = np.full(len(v), len(a), np.int32)
    np.minimum.at(order, a[ids], ids)
    np.minimum.at(order, b[ids], ids)
    ids = ids[(order[a[ids]] == ids) & (order[b[ids]] == ids)]
    ids = ids[np.argsort(cost[ids])[:(len(f)-target)//2]]
    if not len(ids):
        raise ValueError("No valid collapse")
    a, b, key, x = a[ids], b[ids], key[ids], x[ids]
    n, area, quality = faces(v, f)
    accepted = np.ones(len(a), bool)
    while accepted.any():
        src, dst = b[accepted], a[accepted]
        updated = v.copy()
        updated[dst] = x[accepted]
        mapping = np.arange(len(v), dtype=np.int32)
        mapping[src] = dst
        newf = mapping[f]
        keep = np.all(newf != newf[:, [1, 2, 0]], axis=1)
        tf = newf[keep]
        nn, aa, qq = faces(updated, tf)
        invalid = ((dot(nn, n[keep]) < .36*aa*area[keep]) |
                   (qq < np.minimum(quality[keep]*.96, .30)) | (aa < 1.e-16))
        invalid[duplicate_edges(tf, len(v))] = True
        if not invalid.any():
            break
        bad = np.zeros(len(v), bool)
        bad[tf[invalid]] = True
        accepted &= ~bad[a]
    ban = np.r_[ban, key[~accepted]]
    if not accepted.any():
        return v, f, q, ban
    assert len(f)-len(tf) == 2*len(src)
    q[dst] += q[src]
    mask = np.ones(len(v), bool)
    mask[src] = False
    new = np.cumsum(mask, dtype=np.int32)-1
    i, j = ban//len(v), ban%len(v)
    k = mask[i] & mask[j]
    ban = new[i[k]].astype(np.int64)*np.count_nonzero(mask)+new[j[k]]
    return updated[mask], new[tf], q[mask], ban


def geometry(work, id):
    check_geometry()
    data = np.load(work/(id+".npz"), allow_pickle=False)
    v0, f0 = data["v"], data["f"]
    low, span = v0.min(0), np.ptp(v0, axis=0)
    if (not np.isfinite(v0).all() or not (.001 <= span.min() <= span.max() <= .5)
            or len(f0) not in (100_000, 200_000) or (faces(v0, f0)[1] < 1.e-16).any()):
        raise ValueError("Invalid Apollo scan dimensions or degenerate triangle")
    original = TriangleQuery(v0, f0)
    v, f, cfg = remesh(v0, f0)
    q = quadrics(v, f)
    for goal in (12000, 2000, 300):
        ban = np.empty(0, np.int64)
        while len(f) > goal:
            v, f, q, ban = contract(v, f, q, goal, ban)
        assert topology(v, f)
        fitted = refine(original, v, f, low, span)
        clipped = np.clip((fitted-low)/span, 0., 1.)
        decoded = low+(np.rint(clipped*65535)/65535)*span
        assert np.all(dot(faces(decoded, f)[0], faces(fitted, f)[0]) > 0)
        verify_shell(decoded, f)
        verify_intersections(np.rint(clipped*65535).astype(np.int64), f)
        np.savez(work/f"{id}-{goal}.npz", v=decoded, f=f)
        print(id, goal, cfg, np.percentile(faces(decoded, f)[2], [0,1,5,50]), flush=True)
    measure_geometry(work, id, cfg)


def geometry_report(out):
    rows = []
    for id in ("60019-4", "60025-241", "60639-0", "65035-0", "67016-2"):
        path = out/"work"/f"{id}-geometry.json"
        rows.append(json.loads(path.read_text(encoding="utf8")))
    lines = [
        "## 石の輪郭と面の検証",
        "",
        "原形には分離した小片、頂点だけでつながった部分、細い穴がある。"
        "例えば 60019-4 には 4 面が接する辺もある。"
        "最大辺を 184 等分した格子で鉛直線の交差を数え、最大の連結領域の外殻を採った。"
        "格子の符号が交互になる場所は境界に最も近い隅を調整した。"
        "65035-0 は半径 2 セルの閉処理と σ=0.85 セルの平滑化、ほかは σ=0.68 セルの平滑化を使った。"
        "そのため細い穴や浮いた小片は残らない。",
        "",
        "各セルの交点の重心をつないで三角形を作り、元の平面からの距離の二乗和を面積で重み付けした QEM で辺を縮めた。"
        "このとき法線の反転、辺の重複、極端な扁平化を起こす変更を除いた。"
        "各段で頂点と面の重心のずれを原形の最近点から 2 回補正して、原形の軸ごとの範囲で 16 ビット化した。",
        "",
        "|試料|原形の面数|原形の連結成分数|原形の最長軸 mm|",
        "|---|---:|---:|---:|",
    ]
    for r in rows:
        lines.append(f"|{r['id']}|{r['sourceFaces']:,}|{r['sourceComponents']}|{r['extentMM']:.3f}|")
    lines += [
        "",
        "各段の量子化後に、連結成分 1、各辺の両側が逆向きに 1 面ずつ、各頂点の周囲が 1 周、"
        "オイラー標数 2、体積正、同座標の重複・面積ゼロ・量子化での法線反転 0 を確認した。"
        "16 ビット座標上の辺と三角形の交差も整数で調べ、自己交差は検出されなかった。"
        "頂点数は UV 境界を分割する前で、12,000 / 2,000 / 300 面がそれぞれ 6,002 / 1,002 / 152 頂点。"
        "三角形の指標 Q は 4√3 × 面積 ÷ 3 辺の長さの二乗和。正三角形で 1、直線で 0 になる。",
        "",
        "距離は各方向 16,384 点を面積で層化抽出した。点から相手の三角形への最近距離を、"
        "面内の垂線の足または辺上の最近点で求めた。重心を中心に各三角形を包む球で候補を絞り、最近三角形を取りこぼさない。"
        "原形には分離した小片も含む。% の分母は原形の軸平行な境界箱の最長辺。"
        "最大値は標本内の値で、面全体の誤差上限は保証しない。",
        "",
        "|試料|面数|縮小→原形 mm 平均 / P95|縮小→原形 % 平均 / P95 / 最大|原形→縮小 % 平均 / P95 / 最大|Q 最小 / P05 / 中央|",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for r in rows:
        for lod in r["levels"]:
            a, b = lod["toSource"], lod["fromSource"]
            lines.append(f"|{r['id']}|{lod['faces']:,}|{a['meanMM']:.3f} / {a['p95MM']:.3f}|"
                         f"{a['meanPct']:.3f} / {a['p95Pct']:.3f} / {a['maxPct']:.3f}|"
                         f"{b['meanPct']:.3f} / {b['p95Pct']:.3f} / {b['maxPct']:.3f}|"
                         f"{lod['qMin']:.3f} / {lod['q05']:.3f} / {lod['qMedian']:.3f}|")
    lines += [
        "",
        "手計算と照合してから処理した。正四面体には 4 頂点、6 辺、4 面があり、"
        "閉じた球面の三角形分割なら 3F=2E、V−E+F=2 より F=2V−4。"
        "辺 (1,1,0) と (1,0,1) の外積は (1,−1,−1)。"
        "範囲 [−0.25,0.5] の内部値 21845 は −0.25+0.75×21845/65535=0。"
        "原点と X、Y の単位点が作る直角三角形では、(1,1,0) の最近点は (0.5,0.5,0)。",
    ]
    result = "\n".join(lines)+"\n"
    (out/"geometry-report.md").write_text(result, encoding="utf8")
    return result

"""Object-space normal and photograph transfer for closed lunar samples."""
from pathlib import Path
import json
import io
import numpy as np
from PIL import Image
from scipy import sparse, ndimage
from scipy.spatial import cKDTree

BAKE_TARGET = {'60019-4':.106, '60025-241':.155, '60639-0':.114,
               '65035-0':.137, '67016-2':.126}
BAKE_LUMA = np.array([.2126,.7152,.0722],dtype=np.float32)


def _rb_dot(a,b):
    return np.einsum('...i,...i->...',a,b)


def _rb_unit(v):
    return v / np.maximum(1e-18, np.linalg.norm(v,axis=-1,keepdims=True))


def _rb_cross(a,b):
    return a[...,0]*b[...,1]-a[...,1]*b[...,0]


def _rb_signed(t):
    return _rb_cross(t[:,1]-t[:,0],t[:,2]-t[:,0])


def _rb_srgb(rgb):
    rgb = np.clip(rgb,0,1)
    return np.where(rgb<=.0031308, rgb*12.92, 1.055*rgb**(1/2.4)-.055)


def _rb_linear(rgb):
    return np.where(rgb<=.04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)


def _rb_img(rgb):
    return Image.fromarray(np.rint(np.clip(rgb,0,1)*255).astype('u1'))


def _rb_raster(t,size):
    """Yield flat GL pixel ids, triangle ids, and barycentric weights."""
    p=t*size-.5
    lo=np.clip(np.ceil(p.min(1)).astype(int),0,size-1)
    hi=np.clip(np.floor(p.max(1)).astype(int),0,size-1)
    span=np.maximum(hi-lo+1,0)
    counts=span.prod(axis=1)
    total=np.cumsum(counts)
    if total[-1]>140_000_000:
        raise ValueError('invalid UV coverage')
    det=_rb_signed(p)
    for k in range(0,total[-1],350000):
        idx=np.arange(k,min(total[-1],k+350000))
        face=np.searchsorted(total,idx,side='right')
        off=idx-(total[face]-counts[face])
        y,x=np.divmod(off,span[face,0])
        x+=lo[face,0]
        y+=lo[face,1]
        a,b,c=p[face].transpose(1,0,2)
        d=np.column_stack([x,y])-a
        with np.errstate(invalid='ignore',divide='ignore'):
            v=_rb_cross(d,c-a)/det[face]
            w=_rb_cross(b-a,d)/det[face]
            u=1-v-w
        ok=(u>=-1e-9)&(v>=-1e-9)&(w>=-1e-9)
        yield x[ok]+y[ok]*size,face[ok],np.column_stack([u[ok],v[ok],w[ok]])


def _rb_interp(x,b):
    return np.einsum('ijk,ij->ik',x,b)


def _rb_match(points,tri,k):
    """Find closest point on each of k nearby triangles (plane and edges)."""
    centers=tri.mean(1)
    tree=cKDTree(centers)
    for start in range(0,len(points),16384):
        sl=slice(start,start+16384)
        x=points[sl,None,:]
        ids=tree.query(x[:,0],k=k,workers=2)[1]
        a,b,c=tri[ids].transpose(2,0,1,3)
        e=b-a
        g=c-a
        d=x-a
        ee=_rb_dot(e,e)
        eg=_rb_dot(e,g)
        gg=_rb_dot(g,g)
        de=_rb_dot(d,e)
        dg=_rb_dot(d,g)
        det=ee*gg-eg*eg
        with np.errstate(invalid='ignore',divide='ignore'):
            v=(gg*de-eg*dg)/det
            w=(ee*dg-eg*de)/det
            err=d-v[...,None]*e-w[...,None]*g
            best=np.where((v>=0)&(w>=0)&(v+w<=1),_rb_dot(err,err),np.inf)
        for i,(a0,b0) in enumerate(((a,b),(b,c),(c,a))):
            t=b0-a0
            y=x-a0
            u=np.clip(_rb_dot(y,t)/np.maximum(_rb_dot(t,t),1e-32),0,1)
            err=y-u[...,None]*t
            s=_rb_dot(err,err)
            take=s<best
            v=np.where(take,(u,1-u,0)[i],v)
            w=np.where(take,(0,u,1-u)[i],w)
            best=np.minimum(best,s)
        m=np.arange(len(x)),best.argmin(axis=1)
        yield sl,ids[m],np.column_stack([1-v[m]-w[m],v[m],w[m]])


def _rb_adjacency(f,n):
    s=f.ravel()
    t=np.roll(f,-1,axis=1).ravel()
    g=sparse.csr_matrix((np.ones(len(s)),(s,t)),shape=(n,n))
    g=g+g.T
    return sparse.diags(1/np.asarray(g.sum(1)).ravel()) @ g


def _rb_project(d,f):
    """Equal area octahedron with border triangles reflected into overscan."""
    x,y,z=d.T
    r=np.sqrt(np.maximum(1-np.abs(z),0))
    v=r*(2/np.pi)*np.arctan2(abs(y),abs(x))
    u=r-v
    q=np.column_stack([np.where(z>=0,u,1-v),np.where(z>=0,v,1-u)])
    sign=np.where(d[:,:2]<0,-1,1)
    t=(q*sign)[f]
    # Select a non-pole anchor per triangle. The shortest great-circle edge
    # crosses a seam if its coordinate changes sign below the equator.
    a=d[f]
    anchor=np.argmax(1-np.max(abs(a[:,:,:2]),axis=2),axis=1)
    base=a[np.arange(len(f)),anchor,None,:]
    sc=np.where(base[:,:,:2]<0,-1,1)
    flip=((a[:,:,:2]*base[:,:,:2]<0) &
          (a[:,:,2:]*abs(base[:,:,:2])+base[:,:,2:]*abs(a[:,:,:2])<0))
    flip&=np.max(abs(a[:,:,:2]),axis=2,keepdims=True)<1
    t=t * np.where(flip[...,0:1]!=flip[...,1:2],-1,1)
    t+=2*sc*flip[...,::-1]
    # Pick the equivalent tile requiring the smallest border.
    for shift in ((2,0),(-2,0),(0,2),(0,-2)):
        idx=abs(t).max(axis=(1,2))>1
        if not idx.any():
            break
        a=t[idx]
        b=shift-a
        improve=(abs(a).max(axis=(1,2))>abs(b).max(axis=(1,2)))
        t[np.flatnonzero(idx)[improve]]=b[improve]
    return .5+.5*t


def _rb_param(v,f):
    # Relax the watertight LOD on S²; recenter to prevent chart collapse.
    d=v-v.mean(0)
    d=_rb_unit(d/d.std(0))
    avg=_rb_adjacency(f,len(v))
    best=None
    for it in range(400):
        d1=.25*d+.75*(avg@d)
        d=_rb_unit(d1-d1.mean(0))
        if it%20==19:
            t=d[f]
            area=_rb_dot(t[:,0],np.cross(t[:,1],t[:,2]))
            if best is None or (area<=0).sum()<best[0]:
                best=((area<=0).sum(),d)
            if (area>0).all() and it>=99:
                break
    d=best[1]
    # Look for a rotation with little distortion near the seam endpoints.
    rng=np.random.default_rng(7223)
    best=None
    for _ in range(8):
        q=np.linalg.qr(rng.standard_normal((3,3)))[0]
        dn=d@q
        uv=_rb_project(dn,f)
        det=_rb_signed(uv)
        rank=((det<=0).sum(),np.max(abs(uv-.5)))
        if best is None or rank<best[0]:
            best=(rank,dn)
        if rank[0]==0 and rank[1]<.54:
            break
    return best[1]


def _rb_uv(v,f,d):
    avg=_rb_adjacency(f,len(v))
    # Pin all four half-turn seam endpoints to vertices of the sphere.
    poles=np.array([[1.,0,0],[-1.,0,0],[0.,1.,0],[0.,-1.,0]])
    pins=(d@poles.T).argmax(0)
    delta=poles-d[pins]
    for p,t in zip(pins,delta):
        offset=d-d[p]
        falloff=np.exp(-_rb_dot(offset,offset)*len(v)/22)
        d+=falloff[:,None]*t
    d[:]=_rb_unit(d)
    affected=np.zeros(len(v))
    for it in range(24):
        d[pins]=poles
        uv=_rb_project(d,f)
        bad=_rb_signed(uv)<=1e-7
        if not np.any(bad):
            break
        affected[f[bad]]=1
        if it%3==2:
            affected[(avg@affected)>0]=1
        ids=affected>0
        d[ids]=_rb_unit(.55*d[ids]+.45*(avg@d)[ids])
    return _rb_project(d,f)


def _rb_basis(n):
    x,y,z=n.T
    return np.column_stack((np.ones(len(n)),x,y,z,x*y,y*z,x*z,x*x-y*y,3*z*z-1))


def _rb_fit(n,light,weight):
    # Huber fit to avoid interpreting a few bright inclusions as lamps.
    X=_rb_basis(n)
    L=np.log(np.maximum(.004,light))
    w=weight/weight.sum()
    for _ in range(5):
        c=np.linalg.solve(X.T@(X*w[:,None]),X.T@(w*L))
        w=weight*np.minimum(1,.55/np.maximum(1e-6,abs(L-X@c)))
    return c


def _rb_sample(image,uv):
    xy=np.clip(uv*len(image)-.5,0,len(image)-1.000001)
    x,y=xy.astype(int).T
    a=(xy[:,0]-x)[:,None]
    b=(xy[:,1]-y)[:,None]
    return ((1-a)*image[y,x]+a*image[y,x+1])*(1-b)+((1-a)*image[y+1,x]+a*image[y+1,x+1])*b


def _rb_source(src,out,id,v,f,tex):
    path,=(src/('rock-'+id)/'files').glob('*.jpg')
    if path.stat().st_size>16_000_000: raise ValueError('oversized input')
    size=2048
    with Image.open(path,formats=['JPEG']) as photo:
        if not (photo.width==photo.height<=7000):
            raise ValueError('invalid source dimensions')
        pixels=photo.convert('RGB').resize((size,size), Image.Resampling.LANCZOS)
    rgb=_rb_linear(np.asarray(pixels,dtype='f')[::-1]/255)
    a,b,c=v[f].transpose(1,0,2)
    cross=np.cross(b-a,c-a)
    area=np.linalg.norm(cross,axis=1)
    vn=np.zeros_like(v)
    for idx in f.T:
        np.add.at(vn,idx,cross)
    vn=_rb_unit(vn)
    n=_rb_unit(vn[f].sum(1))
    uv=tex.mean(1)
    samples=_rb_sample(rgb,uv)
    light=samples@BAKE_LUMA
    coefs=_rb_fit(n,light,area)
    field=_rb_basis(vn)@coefs-coefs[0]
    field=np.clip(field,-.75,.75)
    fac=np.full(size*size,np.nan,dtype='f')
    for p,face,bary in _rb_raster(tex,size):
        fac[p]=_rb_dot(field[f[face]],bary)
    fac=fac.reshape(size,size)
    holes=np.isnan(fac)
    if holes.all():
        raise ValueError('empty photograph')
    iy,ix=ndimage.distance_transform_edt(holes,return_distances=False,return_indices=True)
    fac=fac[iy,ix]
    # Reduce the lab colour cast while preserving the sample's mineral colours.
    rgb*=np.exp(-fac[...,None])
    lum=np.maximum(.001,rgb@BAKE_LUMA)
    rgb=lum[...,None]+.35*(rgb-lum[...,None])
    rgb*=np.power(lum,-.16)[...,None]
    base=_rb_sample(rgb,uv)
    lo,hi=0.,20.
    for _ in range(24):
        gain=(lo+hi)*.5
        if np.average(np.clip(base*gain,0,1)@BAKE_LUMA,weights=area)<BAKE_TARGET[id]:
            lo=gain
        else:
            hi=gain
    rgb=np.clip(gain*rgb,0,1).astype('f')
    _rb_img(_rb_srgb(rgb[::-1])).save(out/'work'/f'{id}-ref.jpg',quality=92)
    result=_rb_sample(rgb,uv)
    after=_rb_fit(n,result@BAKE_LUMA,area)
    def directional_sd(coeff):
        x=_rb_basis(n)@coeff
        return float(np.sqrt(np.average((x-np.average(x,weights=area))**2,weights=area)))
    info=dict(target=BAKE_TARGET[id],gain=gain,raw=float(np.average(light,weights=area)),
              linearRGB=np.average(result,weights=area,axis=0).tolist(),
              directionalSD=[directional_sd(coefs),directional_sd(after)],
              sh=coefs[1:].tolist(),residualSH=after[1:].tolist())
    return vn,rgb,info


def _rb_checks():
    # Outward face +Z, fixed point round-trip, GL texel centre and barycentrics.
    t=np.array([[[0.,0,0],[1.,0,0],[0,1.,0]]])
    assert np.allclose(_rb_unit(np.cross(t[:,1],t[:,2])),[0,0,1])
    assert list(np.rint(np.array([0,.5,1])*65535))==[0,32768,65535]
    assert (1-.25)*1024-.5==767.5
    _,_,b=next(_rb_match(np.array([[.25,.5,1],[2,2,0]]),np.repeat(t,2,axis=0),2))
    assert np.allclose(b,[[.25,.25,.5],[0,.5,.5]])
    p,_,w=next(_rb_raster(t[:,:,:2],2))
    assert np.allclose(p,[0,1,2]) and np.allclose(w[0],[.5,.25,.25])
    # Along the second leg only, a 1x2 stretch doubles anisotropy.
    assert _rb_stretch(t,t[:,:,:2]*[1,2])['max']==2.


def _rb_local_frame(tri):
    a,b,c=tri.transpose(1,0,2)
    e=b-a
    g=c-a
    area2=np.linalg.norm(np.cross(e,g),axis=1)
    length=np.linalg.norm(e,axis=1)
    scale=np.sqrt(area2.sum()/2)
    return area2/area2.sum(),scale/length,-scale*_rb_dot(e,g)/(length*area2),scale*length/area2


def _rb_stretch(tri,uv):
    _,r,s,t=_rb_local_frame(tri)
    e=uv[:,1]-uv[:,0]
    g=uv[:,2]-uv[:,0]
    j=np.stack((r[:,None]*e,s[:,None]*e+t[:,None]*g),axis=1)
    sigma=np.linalg.svd(j,compute_uv=False)
    ratio=sigma[:,0]/sigma[:,1]
    return dict(p95=float(np.percentile(ratio,95)),p99=float(np.percentile(ratio,99)),
                max=float(ratio.max()),over4=int((ratio>4).sum()),
                worstFaceIds=ratio.argsort()[-1:-6:-1].tolist())


def _rb_regions(work,id,high,before,after):
    # Reproduce the two trouble areas in the reviewed 60019-4 close-up.
    from scipy.spatial.transform import Rotation
    source=np.load(work/f'{id}.npz')['v']
    span=np.ptp(source,axis=0)
    rot=Rotation.from_euler('XYZ',[.17,np.pi/2,.08]).as_matrix()
    p=((high-source.min(0)-span/2)/span.max())@rot.T
    p[:,:,1]+=.331-.34
    angle,pitch=.08,.14
    eye=np.array([np.sin(angle)*np.cos(pitch),np.sin(pitch),np.cos(angle)*np.cos(pitch)])
    right=_rb_unit(np.cross([0,1,0],eye))
    x=p.mean(1)@right
    y=p.mean(1)@np.cross(eye,right)
    a,b,c=p.transpose(1,0,2)
    front=np.cross(b-a,c-a)@eye>0
    result={}
    for name,sel in [('left',(x<-.365)&(y<.06)&(y>-.12)),('lowerRight',(x>.225)&(y<-.095))]:
        i=np.flatnonzero(front&sel)
        result[name]={'faces':int(len(i))}
        for phase,uv in [('initial',before),('packed',after)]:
            stats=_rb_stretch(high[i],uv[i])
            stats['worstFaceIds']=i[stats['worstFaceIds']].tolist()
            result[name][phase]=stats
    return result


def _rb_relax(v,f,uv,d):
    """Minimize area-weighted symmetric Dirichlet energy with pinned poles."""
    from scipy.optimize import minimize
    # Vary UVs in paired charts. Crossing one border rotates by half a turn.
    sign=(1-2*(((uv<0)|(uv>1)).sum(2)%2))[:,:,None]
    pins=np.max(abs(d[:,:2]),axis=1)>=1
    w,r,s,t=_rb_local_frame(v[f])
    def cost(x):
        a,b,c=(uv+sign*x.reshape(-1,2)[f]).transpose(1,2,0)
        u,v1=(b-a)*r
        p,q=(b-a)*s+(c-a)*t
        jac=u*q-v1*p
        safe=np.maximum(jac,1e-5)
        norm=u*u+v1*v1+p*p+q*q
        scale=1+1/safe**2
        w1=2*w*scale
        w2=2*w*norm/safe**3
        gu=w1*u-w2*q
        gv=w1*v1+w2*p
        gp=w1*p+w2*v1
        gq=w1*q-w2*u
        b0=np.stack((gu*r+gp*s,gv*r+gq*s),axis=1)
        c0=np.stack((gp*t,gq*t),axis=1)
        grad=np.zeros((len(d),2))
        np.add.at(grad,f,sign*np.stack((-b0-c0,b0,c0),axis=1))
        grad[pins]=0
        return np.sum(w*norm*scale),grad.ravel()
    sol=minimize(cost,np.zeros(len(d)*2),jac=True,method='L-BFGS-B',options=dict(maxiter=150,gtol=1e-6))
    t=uv+sign*sol.x.reshape(-1,2)[f]
    # Invert octahedral projection for the two coarser meshes.
    flat=np.zeros((len(d),2))
    flat[f]=t
    for axis in (0,1):
        idx=(flat[:,axis]<0)|(flat[:,axis]>1)
        flat[idx,1-axis]=1-flat[idx,1-axis]
        flat[idx,axis]=1-abs(1-abs(flat[idx,axis]))
    q=2*flat-1
    xy=np.abs(q)
    low=xy.sum(1)>1
    xy[low]=1-xy[low,::-1]
    rad=xy.sum(1)
    theta=np.pi*.5*xy[:,1]/np.maximum(rad,1e-12)
    z=np.where(low,-1,1)*(1-rad**2)
    d[:,2]=z
    d[:,:2]=np.sign(q)*np.sqrt(np.maximum(1-z*z,0))[:,None]*np.stack([np.cos(theta),np.sin(theta)],axis=1)
    return t


def _rb_atlas(work,id,info):
    uv={}
    size=1024
    info['uv']={}
    for level in (12000,2000,300):
        data=np.load(work/f'{id}-{level}.npz')
        v,f=data['v'],data['f']
        if level==12000:
            high=v[f]
            d=_rb_param(v,f)
            initial=_rb_uv(v,f,d)
            uv[level]=_rb_relax(v,f,initial,d)
            dirs=d[f]
        else:
            d=np.empty_like(v)
            for sl,i,b in _rb_match(v, high, 24):
                d[sl]=_rb_unit(_rb_interp(dirs[i],b))
            uv[level]=_rb_uv(v,f,d)
        a,b,c=v[f].transpose(1,0,2)
        area=np.linalg.norm(np.cross(b-a,c-a),axis=1)
        rel=_rb_signed(uv[level])/(2*area/area.sum())
        info['uv'][str(level)]={'areaRatioP05P95':np.percentile(rel,[5,95]).tolist()}
    # Shared UVs across all LODs, including reflected gutter for seam triangles.
    span=max(abs(t-.5).max() for t in uv.values())*2
    core=2*int((size-8)/(2*span))
    pad=(size-core)//2
    info['core']=core
    for level,t in uv.items():
        enc=np.rint(((t-.5)*(core/size)+.5)*65535).astype(np.uint16)
        u,ft=np.unique(enc.reshape(-1,2),axis=0,return_inverse=True)
        ft=ft.reshape(-1,3).astype('i4')
        uv[level]=enc/65535
        geo=np.load(work/f'{id}-{level}.npz')
        info['uv'][str(level)]['stretch']=_rb_stretch(geo['v'][geo['f']],uv[level])
        if level==12000:
            info['uv'][str(level)]['initialStretch']=_rb_stretch(high,initial)
            if id=='60019-4':
                info['uv'][str(level)]['sampleRegions']=_rb_regions(work,id,high,initial,uv[level])
            if info['uv'][str(level)]['stretch']['p95']>=info['uv'][str(level)]['initialStretch']['p95']:
                raise ValueError(f'UV optimization did not improve {id}')
        info['uv'][str(level)]['flips']=int((_rb_signed(uv[level])<=0).sum())
        if info['uv'][str(level)]['flips'] or abs(_rb_signed(t).sum()*.5-1)>.00001:
            raise ValueError(f'Invalid UVs on {id} {level}')
        np.savez(work/f'{id}-{level}-uv.npz',uv=u/65535,ft=ft)
    y,x=np.indices((size,size),dtype='i4')-pad
    outside=(x<0)|(x>=core)
    x=np.where(x<0,-1-x,np.where(x>=core,2*core-1-x,x))
    y=np.where(outside,core-1-y,y)
    outside=(y<0)|(y>=core)
    y=np.where(y<0,-1-y,np.where(y>=core,2*core-1-y,y))
    x=np.where(outside,core-1-x,x)
    tiles=y*core+x
    # Rasterize high LOD positions and physical area weights in folded atlas.
    pos=np.zeros((core*core,3))
    count=np.zeros(len(pos),dtype=int)
    weight=np.zeros(len(pos))
    a,b,c=high.transpose(1,0,2)
    w=np.linalg.norm(np.cross(b-a,c-a),axis=1)/np.maximum(_rb_signed(uv[12000]),1e-14)
    for p,face,bary in _rb_raster(uv[12000],size):
        q=tiles.ravel()[p]
        pos[q]=_rb_interp(high[face],bary)
        np.add.at(count,q,1)
        weight[q]=w[face]
    info['missingPct']=100*float((count==0).mean())
    info['overlapPct']=100*float((count>1).mean())
    iy,ix=ndimage.distance_transform_edt((count==0).reshape(core,core),
                                        return_distances=False,return_indices=True)
    remap=(np.cumsum(count>0)-1)[iy*core+ix]
    return pos[count>0],remap.ravel()[tiles],weight[count>0]


def _rb_save_jpg(im,path,subsampling,qmax,budget):
    lo,hi=26,qmax
    result=None
    while lo<=hi:
        q=(lo+hi)//2
        buf=io.BytesIO()
        im.save(buf,'JPEG',quality=q,subsampling=subsampling,optimize=True)
        raw=buf.getvalue()
        if len(raw)>budget:
            hi=q-1
        else:
            result=(q,raw)
            lo=q+1
    if result is None:
        raise ValueError('JPEG budget too small')
    path.write_bytes(result[1])
    return result[0],len(result[1])


def bake(src,out,id):
    _rb_checks()
    work=out/'work'
    rocks=out/'rocks'
    rocks.mkdir(exist_ok=True)
    data=np.load(work/f'{id}.npz')
    v,f=data['v'],data['f']
    tex=data['uv'][data['ft']]
    vn,rgb,info=_rb_source(src,out,id,v,f,tex)
    pos,tiles,weight=_rb_atlas(work,id,info)
    nmap=np.empty(pos.shape,dtype='f')
    cmap=np.empty_like(nmap)
    rgb=ndimage.gaussian_filter(rgb,(.62,.62,0))
    for sl,i,b in _rb_match(pos,v[f],12):
        nmap[sl]=_rb_unit(_rb_interp(vn[f[i]],b))
        cmap[sl]=_rb_sample(rgb,_rb_interp(tex[i],b))
    normal=_rb_img(.5+.5*nmap[tiles[::-1]])
    color=_rb_img(_rb_srgb(cmap[tiles[::-1]]))
    cpath=rocks/f'{id}-color.jpg'
    npath=rocks/f'{id}-normal.jpg'
    qc,bc=_rb_save_jpg(color,cpath,2,89,235000)
    qn,bn=_rb_save_jpg(normal,npath,0,92,580000-bc)
    info.update(colorQ=qc,colorBytes=bc,normalQ=qn,normalBytes=bn)
    info['color']='rocks/'+cpath.name
    info['normal']='rocks/'+npath.name
    core=info['core']
    pad=(len(tiles)-core)//2
    ix=tiles[pad:-pad,pad:-pad].ravel()
    with Image.open(npath) as im:
        nn=_rb_unit(np.asarray(im,dtype='f')[::-1][pad:-pad,pad:-pad].reshape(-1,3)/127.5-1)
    with Image.open(cpath) as im:
        cc=_rb_linear(np.asarray(im,dtype='f')[::-1][pad:-pad,pad:-pad].reshape(-1,3)/255)
    err=np.degrees(np.arccos(np.clip(_rb_dot(nn,nmap[ix]),-1,1)))
    info['normalDeg']=[float(err.mean()),float(np.percentile(err,95))]
    info['colorP05P95']=np.percentile(cc@BAKE_LUMA,[5,95]).tolist()
    info['atlasLinearRGB']=np.average(cc,weights=weight[ix],axis=0).tolist()
    if not .10 <= info['atlasLinearRGB'] @ BAKE_LUMA <= .16:
        raise ValueError(f'Rock albedo out of range on {id}')
    (work/f'{id}-bake.json').write_text(json.dumps(info,indent=2),encoding='utf8')
    return info


def _rb_registration(out,key):
    """Measure end-to-end normal error at triangle centroids, including UV transfer."""
    work=out/'work'
    src=np.load(work/f'{key}.npz')
    v,f=src['v'],src['f']
    a,b,c=v[f].transpose(1,0,2)
    area_vec=np.cross(b-a,c-a)
    n=np.zeros_like(v)
    for i in f.T:
        np.add.at(n,i,area_vec)
    n=_rb_unit(n)
    with Image.open(out/'rocks'/f'{key}-normal.jpg') as im:
        pixels=np.asarray(im,dtype='f')[::-1]/127.5-1
    values=[]
    for level in (12000,2000,300):
        geo=np.load(work/f'{key}-{level}.npz')
        chart=np.load(work/f'{key}-{level}-uv.npz')
        pos=geo['v'][geo['f']].mean(1)
        uv=chart['uv'][chart['ft']].mean(1)
        sample=_rb_unit(_rb_sample(pixels,uv))
        normal=np.empty_like(pos)
        for sl,i,b in _rb_match(pos,v[f],24):
            normal[sl]=_rb_unit(_rb_interp(n[f[i]],b))
        angle=np.degrees(np.arccos(np.clip(_rb_dot(normal,sample),-1,1)))
        values.append(f'{np.median(angle):.2f}° / {np.percentile(angle,95):.2f}°')
    return '|'+key+'|'+'|'.join(values)+'|'


def bake_report(out):
    metrics={key:json.loads((out/'work'/f'{key}-bake.json').read_text(encoding='utf8'))
             for key in BAKE_TARGET}
    notes=[
        '## 石の写真と法線',
        '',
        '元の写真は各石の OBJ の UV で読み、sRGB を線形 RGB に変換した。'
        '元の各面の重心で明度 Y = 0.2126 R + 0.7152 G + 0.0722 B を測定。'
        '面積で重み付けした log(max(Y, 0.004)) を、滑らかな法線の方向に対する 2 次までの球面調和関数に当てはめた。'
        '白い粒に引っ張られないよう Huber 重みを用いた。定数項を除いた方向成分 D を ±0.75 に制限し、'
        'RGB に exp(−D) を掛けて影と照明を相殺した。',
        '',
        'その後の明度を Y′ として、色の偏りを 35% 残し、各色に max(Y′, 0.001)^(−0.16) と下表の係数を掛けた。'
        '狙い値は月面用の見た目の設定で、試料の反射率の実測値ではない。'
        '方向成分の標準偏差は、補正前後の写真に同じ当てはめを行い、元の面積で重み付けした対数値。'
        '明るい鉱物が特定の面に集中すると本物の濃淡も一部弱まる。割れ目の局所的な陰は残る。',
        '',
        '|試料|元の Y|狙い Y|係数|復号後平均 Y|Y の 5–95%|方向成分の標準偏差 前 → 後|',
        '|---|---:|---:|---:|---:|---:|---:|']
    for key,m in metrics.items():
        lo,hi=m['colorP05P95']
        a,b=m['directionalSD']
        notes.append(f"|{key}|{m['raw']:.4f}|{m['target']:.3f}|{m['gain']:.5f}|"
                     f"{m['atlasLinearRGB']@BAKE_LUMA:.4f}|{lo:.3f}–{hi:.3f}|{a:.3f} → {b:.3f}|")
    notes.extend([
        '',
        '復号後平均は 12,000 面で実面積を考慮した推定値。5–95% は余白を除いた画素の分布。'
        'rocks.json の photo.sh は x, y, z, xy, yz, xz, x²−y², 3z²−1 の係数を順に記録。'
        '比較用の元形状にも同じ補正で 2,048 角の写真を使った。',
        '',
        '5 枚の元写真を縮小して全体を目視した範囲で、ノズル、台、番号、ラベル類は見当たらない。'
        '60019-4 と 65035-0 には切断痕らしい平行線がある。自然石として配置するときは、'
        'それぞれ物体座標で概ね (+0.12, −0.97, +0.13)、(−0.05, +0.98, +0.15) の方向を下に向けると目立たない。'
        'この向きは元の UV (0.29, 0.85)、(0.578, 0.55) の各半径 0.04 内に重心がある面の単位法線平均。'
        '60025-241、60639-0、65035-0 の一部には黄褐色がある。',
        '',
        '### UV と格納',
        '',
        '12,000 面の頂点を球面上で緩和し、等面積の八面体投影で正方形に展開。'
        '四つの境目の端を頂点に固定し、境目をまたぐ三角には 180° 回した余白を使う。'
        '他の段も同じ球面座標へ写し、3 段で画像を共有する。'
        '各画素から元形状の重心が近い 12 面を調べ、その中の最近接点で法線と写真 UV を重心座標補間した。'
        '極端な凹部では別の面を拾うことがある。',
        '',
        '法線は物の座標系で +X, +Y, +Z を RGB に各 (n + 1) / 2 で保存。'
        '段ごとに変わる三角形の接線や UV の向きに依存せず、同じ細部を保てる。'
        '色は sRGB。法線は色変換なしで 2 × RGB − 1 とし、物の変換行列の 3×3 部の逆転置を掛けて正規化する。'
        '非一様拡大と各インスタンスの向きも反映する。UV の原点は左下。'
        '通常の JPEG 画像を使うときは three.js の Texture.flipY を true とする。',
        '',
        '|試料|色 JPEG Q / byte|法線 JPEG Q / byte|法線誤差 平均 / 95%|有効幅 px|UV 反転 3 段計|未被覆 / 二重被覆 %|',
        '|---|---:|---:|---:|---:|---:|---:|'])
    for key,m in metrics.items():
        a,b=m['normalDeg']
        flips=sum(t['flips'] for t in m['uv'].values())
        notes.append(f"|{key}|{m['colorQ']} / {m['colorBytes']:,}|{m['normalQ']} / {m['normalBytes']:,}|"
                     f"{a:.2f}° / {b:.2f}°|{m['core']}|{flips}|{m['missingPct']:.5f} / {m['overlapPct']:.5f}|")
    notes.extend([
        '',
        '各 1,024 角。法線は JPEG 4:4:4 とし、圧縮前後の法線の角度を有効範囲の全画素で比較。'
        '反転は 16 ビット化後の UV の符号付き面積が 0 以下の三角数。'
        '被覆は 12,000 面を画素中心で数え、境界の重複も含めた。未被覆は最寄りの画素で埋めた。'
        'UV 面積と表面積の相対比の分布は rocks.json の photo.uv に収録した。',
        ''])
    notes.extend([
        '### 写真の引き伸ばしを抑えた結果',
        '',
        '12,000 面で、面内の直交座標を UV に写す 2×2 行列の最大特異値と最小特異値の比を調べた。'
        '真円が何対何の楕円になるかを表し、1 が理想。手計算でも縦だけ 2 倍なら 2 になる。'
        '境目をつないだまま 4 端点を固定し、順変換と逆変換の二乗和を実面積で重み付けした値を'
        ' L-BFGS-B で最小化し、元の写真と法線を焼き直した。'
        '表は初期投影の浮動小数点値 → 修正後に 16 ビットから戻した値。'
        '全段の 95%、99%、最大、4 倍を超えた面の数、上位の面番号は rocks.json の photo.uv 内の stretch に記録した。',
        '',
        '|試料|95% 前 → 後|最大 前 → 後|4 倍超の面数 前 → 後|',
        '|---|---:|---:|---:|'])
    for key,m in metrics.items():
        hi=m['uv']['12000']
        a,b=hi['initialStretch'],hi['stretch']
        notes.append(f"|{key}|{a['p95']:.2f} → {b['p95']:.2f}|{a['max']:.2f} → {b['max']:.2f}|"
                     f"{a['over4']} → {b['over4']}|")
    notes.extend(['',
        '60019-4 の旧プレビューと同じ向きで、正面向きの面の重心を画面に平行な平面へ投影して区域別にも調べた。'
        '背後に隠れる面も含む。面番号は 12,000 面の索引順で 0 始まり。'])
    for label,region in metrics['60019-4']['uv']['12000']['sampleRegions'].items():
        name='左端の突起' if label=='left' else '右下'
        a,b=region['initial'],region['packed']
        ids=', '.join(map(str,a['worstFaceIds']))
        notes.append(f"- {name}（{region['faces']} 面）の修正前上位は {ids}。"
                     f"最大 {a['max']:.2f} → {b['max']:.2f}、4 倍超は {a['over4']} → {b['over4']} 面。")
    notes.extend([
        '',
        '### 簡略化による細部の位置ずれ',
        '',
        '各段の全三角形の重心で、復号した法線を線形補間し、元形状の近傍 24 面から求めた最近接点の'
        '補間法線と比較した。下表は角度の中央値 / 95% で、圧縮誤差に加え、細部を拾う位置のずれも含む。'
        '簡略化で面が大きくなると凹凸の反対側を拾うこともある。画面上で大きい石には 12,000 面を使い、'
        '遠景ではミップマップで細かい法線を平均してから再正規化する。',
        '',
        '|試料|12,000 面|2,000 面|300 面|',
        '|---|---:|---:|---:|'])
    notes.extend(_rb_registration(out,key) for key in metrics)
    notes.append('')
    (out/'bake-report.md').write_text('\n'.join(notes),encoding='utf8')

def placement(key):
    """Outward object-space normals. Rotate toward local soil down, then bury by height."""
    from math import sqrt
    normal, depth, kind = {
        '60019-4': ([.12692278, -.98658062, .10270971], .26, 'plane'),
        '60025-241': ([.08130771, .98850429, .12746889], .24, 'plane'),
        '60639-0': (None, .28, 'none'),
        '65035-0': ([-.05476987, .98450972, .16655594], .25, 'plane'),
        '67016-2': ([-.03706329, -.28786674, -.95695300], .32, 'grooves'),
    }[key]
    if normal is not None:
        length = sqrt(sum(x*x for x in normal))
        normal = [x/length for x in normal]
    return dict(cutNormal=normal, buryFraction=depth, cutType=kind)


def placement_report():
    return """### 土に隠す面

原形を ±X、±Y、±Z の 6 方向から投影し、平らな部分を斜めからも調べた。60019-4（−Y 側）、60025-241（+Y 側）、65035-0（+Y 側）には平行な筋が並ぶ平面がある。原形の三角形の重心に平面を当てはめると、法線の内積が 0.95 を超え、厚さ ±0.32 mm の帯に入る面は、全表面積の約 8.2%、12.3%、11.2% をそれぞれ占めた。67016-2 の −Z 側には平行な直線状の溝が 2 本ある。ここは 2 本とその縁を含む領域の近似平面の外向き法線を使う。60639-0 の −Y 側は滑らかだが、凹みや不規則な縁があり、明確な切断跡を確認できなかった。

`rocks.json` の `cutNormal` は原形の物体座標系で土へ向ける外向き単位ベクトル。`cutType` は平面なら `plane`、溝なら `grooves`、切り口を確認できない場合は `none`（法線は `null`）。不均一に拡縮した場合は法線に逆転置行列を掛けて正規化する。これを地表の下向きに合わせ、地表の法線を軸に向きを変える。`buryFraction` は回転後の地表法線方向の全高のうち最低点から埋める割合。試料順に 26%、24%、28%、25%、32% を目安とした。"""

import base64, argparse, subprocess, os
from io import BytesIO

def quantize(values):
    return np.rint(np.clip(values,0,1)*65535).astype('<u2')

def mesh_bytes(data,chart,low,span,source=False):
    # First T entries of the draw list are the T welded positions, in order.
    # Only the UV seam duplicates need an extra position index.
    v,f = data['v'],data['f']
    uv,ft = chart['uv'],chart['ft']
    if not source and (np.min(uv)<-1e-6 or np.max(uv)>1.000001):
        raise ValueError('atlas out of bounds')
    if (f.shape!=ft.shape or ft.min()<0 or ft.max()>=len(uv) or
        not np.isfinite(v).all() or not np.isfinite(uv).all()):
        raise ValueError('mesh/uv')
    v16 = quantize((v-low)/span)
    uv16 = quantize(uv)
    pairs, idx = np.unique((f.astype(np.int64)<<32) | (uv16[ft,0].astype(np.int64)<<16) | uv16[ft,1],return_inverse=True)
    vids = pairs>>32
    first = np.r_[True, vids[1:]!=vids[:-1]]
    if not np.array_equal(vids[first],np.arange(len(v))):
        raise ValueError('unused position')
    order=np.r_[np.flatnonzero(first),np.flatnonzero(~first)]
    remap=np.empty_like(order)
    remap[order]=np.arange(len(order))
    tc = np.stack((pairs[order]>>16,pairs[order]&65535),1).astype('<u2')
    iw = '<u4' if source else '<u2'
    if not source and len(tc)>65535: raise ValueError('uint16 overflow')
    faces=remap[idx.reshape(-1,3)].astype(iw)
    extra=vids[~first].astype(iw)
    padding = bytes((-v16.nbytes)%np.dtype(iw).itemsize)
    raw=v16.tobytes()+padding+b''.join(a.tobytes() for a in [extra,tc,faces])
    # Read the actual packed stream, including UV splits.
    off=6*len(v)+len(padding)
    restore=np.r_[np.arange(len(v)),np.frombuffer(raw,iw,len(extra),off)]
    off+=len(extra)*np.dtype(iw).itemsize
    ruv=np.frombuffer(raw,'<u2',2*len(tc),off).reshape(-1,2)
    ri=np.frombuffer(raw,iw,offset=off+4*len(tc)).reshape(-1,3)
    assert np.array_equal(restore[ri],f) and np.array_equal(ruv[ri],uv16[ft])
    if not source:
        p=low+span*(np.frombuffer(raw,'<u2',3*len(v)).reshape(-1,3)/65535.)
        assert abs(p-v).max()<=span.max()*.50001/65535
        tri=p[restore[ri]]
        cross=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
        assert (np.linalg.norm(cross,axis=1)>0).all() and (cross*tri[:,0]).sum()>0
        a=restore[ri].ravel()
        b=np.roll(restore[ri],-1,axis=1).ravel()
        e=np.sort(a*len(v)+b)
        assert not np.any(e[1:]==e[:-1]) and np.array_equal(e,np.sort(b*len(v)+a))
    return dict(vertices=len(v),uvVertices=len(tc),faces=len(f),bytes=len(raw)),raw

def pack_rocks(out):
    rocks={}
    work=out/'work'
    for key in ROCK_IDS:
        data=np.load(work/(key+'.npz'))
        v=data['v']
        low,span=v.min(0),np.ptp(v,axis=0)
        photo=json.loads((work/f'{key}-bake.json').read_text(encoding='utf8'))
        item=dict(minM=low.tolist(),spanM=span.tolist(),normal=f'rocks/{key}-normal.jpg',
                  color=f'rocks/{key}-color.jpg',photo=photo,lods=[])
        for target in LEVELS:
            name=f'{key}-{target}'
            geometry=np.load(work/(name+'.npz'))
            chart=np.load(work/(name+'-uv.npz'))
            meta,raw=mesh_bytes(geometry,chart,low,span)
            meta['path']='rocks/'+name+'.bin'
            (out/meta['path']).write_bytes(raw)
            item['lods'].append(meta)
        item.update(placement(key))
        rocks[key]=item
    (out/'rocks.json').write_text(json.dumps(rocks,indent=2,ensure_ascii=False)+'\n',encoding='utf8')

def read_manifest(out,group):
    return json.loads((out/(group+'.json')).read_text(encoding='utf8'))

def encoded(buf):
    return base64.b64encode(buf).decode('ascii')

def viewer_data(out):
    mats,rocks = read_manifest(out,'materials'),read_manifest(out,'rocks')
    blobs={}
    def include(name):
        blobs[name]='data:image/'+{'.webp':'webp','.jpg':'jpeg','.png':'png'}[Path(name).suffix]+';base64,'+encoded((out/name).read_bytes())
    for key,item in mats.items():
        include(item['A'])
        include(item['B'])
    for key,item in rocks.items():
        include(item['normal'])
        include(item['color'])
        for level in item['lods']:
            level['data']=encoded((out/level['path']).read_bytes())
        data=np.load(out/'work'/(key+'.npz'))
        info,raw=mesh_bytes(data,data,np.array(item['minM']),np.array(item['spanM']),True)
        item['reference']=dict(**info,data=encoded(raw),original=True)
        blobs[key]='data:image/jpeg;base64,'+encoded((out/'work'/f'{key}-ref.jpg').read_bytes())
    return json.dumps(dict(mats=mats,rocks=rocks,blobs=blobs),separators=(',',':'))

def make_preview(out,modules):
    # Only bundled, locally installed JS. No OBJ text or path supplied by an OBJ is embedded.
    js = """const fs=require('node:fs'),p=require('node:path'),mods=p.resolve(process.argv[1]);
const bundle=require(p.join(mods,'esbuild')).buildSync({
 stdin:{contents:fs.readFileSync(0,'utf8'), resolveDir:p.dirname(mods)},bundle:true,
 nodePaths:[mods],platform:'browser',format:'iife',minify:true,legalComments:'inline',write:false});
process.stdout.write(bundle.outputFiles[0].contents)"""
    bundle=subprocess.run(['node','-e',js,str(modules)],input=VIEW_JS.encode(),stdout=subprocess.PIPE,check=True).stdout.decode()
    html=VIEW_HTML.replace('/*SCRIPT*/',bundle.replace('</script','<\\/script')).replace('/*DATA*/',viewer_data(out).replace('<','\\u003c'))
    (out/'preview.html').write_text(html,encoding='utf8')

def capture(out,views):
    path=out/'work'/'shoot.cjs'
    path.write_text(SHOOT_JS,encoding='utf8')
    subprocess.run(['node',str(path),str(out),*views],check=True)
    for v in views:
        with Image.open(out/('preview-'+v.split(':')[0]+'.png')) as image:
            assert image.size==(1920,1080) and image.convert('L').getextrema()[1]>120

def rock_proofs(out):
    """Independent CPU proof sheet. Run locally with python -I -B rock-proof.py."""
    import json
    from pathlib import Path
    import numpy as np
    from PIL import Image,ImageDraw,ImageFont
    from scipy import ndimage
    from scipy.spatial.transform import Rotation

    WORK=out/'work'
    ROOT=WORK.parent
    INDEX=json.loads((ROOT/'rocks.json').read_text(encoding='utf8'))
    LIGHT=np.array([-.78*np.cos(np.deg2rad(40)),np.sin(np.deg2rad(40)),.626*np.cos(np.deg2rad(40))])

    def unit(v):
        return v/np.maximum(1e-9,np.linalg.norm(v,axis=-1,keepdims=True))

    def basis(z):
        z=unit(z)
        x=unit(np.cross([0,1,0],z))
        return np.stack([x,np.cross(z,x),z],1)

    def sample(tex,p):
        h,w=tex.shape[:2]
        xy=np.clip(p*[w,h]-.5,0,np.array([w,h])-1.001)
        x,y=xy.astype(int).T
        a,b=(xy-np.stack([x,y],1)).T
        a=a[:,None]
        b=b[:,None]
        return (tex[y,x]*(1-a)+tex[y,x+1]*a)*(1-b)+(tex[y+1,x]*(1-a)+tex[y+1,x+1]*a)*b

    def srgb(rgb):
        return np.where(rgb<=.0031308,12.92*rgb,np.maximum(0,rgb)**(1/2.4)*1.055-.055)

    def image(path,side,color):
        with Image.open(path) as img:
            if side<img.width:
                img=img.resize((side,side),Image.Resampling.LANCZOS)
            t=np.asarray(img,dtype='f')[::-1]/255
        if color:
            return np.where(t<.04045,t/12.92,((t+.055)/1.055)**2.4)
        return 2*t-1

    def load(id,level,detail):
        m=INDEX[id]
        span=np.array(m['spanM'])
        if not level:
            src=np.load(WORK/(id+'.npz'),allow_pickle=False)
            p=(src['v']-m['minM'])/span
            f=src['f']
            uv=src['uv'][src['ft']]
            rgb=image(WORK/(id+'-ref.jpg'),2048 if detail else 768,True)
            norm=None
        else:
            g=m['lods'][level-1]
            n,u=g['vertices'],g['uvVertices']
            raw=np.frombuffer((ROOT/g['path']).read_bytes(),'<u2')
            k=3*n+u-n
            p=raw[:3*n].reshape(-1,3)/65535
            ids=np.r_[np.arange(n),raw[3*n:k]]
            st=raw[k:k+2*u].reshape(-1,2)/65535
            i=raw[k+2*u:].reshape(-1,3)
            assert i.shape==(g['faces'],3)
            f=ids[i]
            uv=st[i]
            rgb=image(ROOT/m['color'],1024 if detail else 384,True)
            norm=image(ROOT/m['normal'],1024 if detail else 384,False)
        rot=Rotation.from_euler('XYZ',[.17,np.pi/2,np.pi if id in ('65035-0','60025-241') else .08]).as_matrix()
        if m['cutNormal']:
            axis=rot@np.asarray(m['cutNormal'])
            rot=Rotation.align_vectors([0,-1.,0],axis)[0].as_matrix()@rot
        p=((p-.5)*span/span.max())@rot.T
        depth=m['buryFraction'] if m['cutType']=='grooves' else .18 if id=='60025-241' else .06
        p[:,1]-=p[:,1].min()+np.ptp(p[:,1])*depth
        a,b,c=p[f].transpose(1,0,2)
        ns=np.cross(b-a,c-a)
        assert np.sum(a*ns)>0
        vn=np.zeros_like(p)
        for idx in f.T:
            np.add.at(vn,idx,ns)
        return p,f,uv,rgb,norm,rot,unit(vn)

    def cross(x,y):
        return x[...,0]*y[...,1]-x[...,1]*y[...,0]

    def raster(p,f,w,h):
        """Project oriented triangles in a right handed frame with +Y up, +Z out."""
        a,b,c=p[f].transpose(1,0,2)
        e=b-a
        g=c-a
        ar=cross(e,g)
        lo=np.maximum(0,np.ceil(np.minimum(np.minimum(a,b),c)[:,:2]-.5).astype(int))
        hi=np.minimum([w-1,h-1],np.floor(np.maximum(np.maximum(a,b),c)[:,:2]-.5).astype(int))
        size=np.maximum(0,hi-lo+1)
        counts=size.prod(1)*(ar>1e-12)
        end=counts.cumsum()
        d=np.full(h*w,-1e9)
        tri=np.full(h*w,-1,dtype='i4')
        for k in range(0,end[-1],300000):
            i=np.arange(k,min(end[-1],k+300000))
            j=np.searchsorted(end,i,side='right')
            y,x=np.divmod(i-end[j]+counts[j],size[j,0])
            x+=lo[j,0]
            y+=lo[j,1]
            q=np.column_stack((x,y))+.5-a[j,:2]
            u=cross(q,g[j])/ar[j]
            v=cross(e[j],q)/ar[j]
            ok=(u>=0)&(v>=0)&(u+v<=1)
            z=(a[j,2]+u*e[j,2]+v*g[j,2])[ok]
            r=(y*w+x)[ok]
            np.maximum.at(d,r,z)
            visible=d[r]==z
            tri[r[visible]]=j[ok][visible]
        idx=np.flatnonzero(tri>=0)
        j=tri[idx]
        q=np.stack([idx%w,idx//w],1)+.5-a[j,:2]
        u=cross(q,g[j])/ar[j]
        v=cross(e[j],q)/ar[j]
        return d.reshape(h,w),idx,j,np.stack((1-u-v,u,v),1)

    def projection(p,frame,center,width,w,h):
        q=(p-center)@frame
        q[:,:2]=q[:,:2]*(w/width)+[w*.5,h*.5]
        return q

    def shade(id,level,detail):
        W,H=(960,1080) if detail else (480,216)
        aa=1 if detail else 2
        w,h=W*aa,H*aa
        p,f,uv,color,normal,rot,vn=load(id,level,detail)
        anchor=np.array([0,.35,0])
        sun=basis(LIGHT)
        S=1280 if detail else 640
        sunw=1.42
        sh=raster(projection(p,sun,anchor,sunw,S,S),f,S,S)[0]
        def lighttest(pos,bias,filtered=False):
            q=projection(pos,sun,anchor,sunw,S,S)
            x,y=np.clip(q[:,:2].astype(int),0,S-1).T
            if not filtered:
                return q[:,2]+bias>sh[y,x]
            # A one-texel neighbourhood prevents the finite depth raster from
            # leaving dark stripes at grazing angles on the coarsest triangles.
            total=np.zeros(len(pos))
            for i in (-1,0,1):
                for j in (-1,0,1):
                    dz=q[:,2]+bias-sh[np.clip(y+j,0,S-1),np.clip(x+i,0,S-1)]
                    total+=np.clip(.5+dz/(bias*1.8),0,1)
            return total/9
        angle=.08
        pitch=.17
        view=basis([np.sin(angle)*np.cos(pitch),np.sin(pitch),np.cos(angle)*np.cos(pitch)])
        width=1.14 if detail else 2.02
        target=np.array([0,.345 if detail else .385,0])
        _,offset,j,bary=raster(projection(p,view,target,width,w,h),f,w,h)
        interp=lambda t: np.einsum('nki,nk->ni',t,bary)
        pos=interp(p[f[j]])
        tc=interp(uv[j])
        macro=unit(interp(vn[f[j]]))
        n=macro if normal is None else unit(sample(normal,tc)@rot.T)
        keep=pos[:,1]>=0
        albedo=sample(color,tc)
        a,b,c=p[f].transpose(1,0,2)
        grazing=abs(unit(np.cross(b-a,c-a))[j]@LIGHT)
        bias=np.clip(1.3*sunw/S/np.maximum(grazing,.06),.003,.024)
        light=lighttest(pos,bias,True)
        lambert=np.clip(n@LIGHT,0,1)
        bounce=.075*(.78-.50*n[:,1])*np.clip(pos[:,1]*8+.18,.18,1)
        rock=albedo*(light*lambert*3.3+bounce)[:,None]
        # Each proof uses the same floor and framing across levels.
        y,x=np.indices((h,w))
        camX=(x+.5-w*.5)*(width/w)
        camY=(y+.5-h*.5)*(width/w)
        groundD=-(target[1]+view[1,1]*camY)/view[1,2]
        ground=target+np.stack([camX,camY,groundD],-1)@view.T
        gh=ground[...,2]
        rng=np.random.default_rng(72)
        grain=rng.standard_normal((h,w))
        grain=.17*grain+.32*ndimage.gaussian_filter(grain,[1,1])+.75*ndimage.gaussian_filter(grain,[3,5])
        grain+=1.9*ndimage.gaussian_filter(grain,[8,21])
        grain*=np.clip((gh+2.5)*.56,.25,1)
        floor=gh>(-1.62-.06*np.sin(ground[...,0]*5)-.014*np.cos(ground[...,0]*12))
        sunlit=lighttest(ground.reshape(-1,3),.002).reshape(h,w)
        shade=ndimage.gaussian_filter(sunlit.astype('f'),1.6)
        ao=1-.85*np.exp(-(ground[...,0]**2/.14+gh**2/.055))
        soil=np.clip(1+grain,.36,2)*(.185*shade+.012)*ao
        out=np.full((h,w,3),.0045,dtype='f')
        out[floor]=soil[floor,None]*[1.,1.,.988]
        out.reshape(-1,3)[offset[keep]]=rock[keep]
        out=out/(1+out*.61)+.0014
        im=Image.fromarray(np.rint(np.clip(srgb(out[::-1]),0,1)*255).astype('u1'))
        if aa>1:
            im=im.resize((W,H),Image.Resampling.LANCZOS)
        draw=ImageDraw.Draw(im)
        font=ImageFont.load_default(size=24 if detail else 16)
        small=ImageFont.load_default(size=16 if detail else 13)
        x,y=(35,42) if detail else (13,10)
        title='SOURCE' if not level else f'LOD {level}'
        draw.text((x,y),id,font=font,fill='#deded8')
        draw.text((W-x,y),f'{title}   /   {len(f):,}',anchor='ra',font=small,fill='#bbbbaf')
        draw.line((W-1,0,W-1,H),fill='#272727')
        draw.line((0,H-1,W,H-1),fill='#272727')
        print(id,level,len(f),len(j),np.round(np.mean(n@view[:,2]<0),5),flush=True)
        return im

    def make_proofs():
        for detail in (True,False):
            im=Image.new('RGB',(1920,1080))
            for row,id in enumerate(list(INDEX)[:1 if detail else 5]):
                for col in range(2 if detail else 4):
                    cell=shade(id,col,detail)
                    im.paste(cell,(cell.width*col,cell.height*row))
            im.save(ROOT/('proof-rock-near.png' if detail else 'proof-rocks.png'))


    make_proofs()


VIEW_JS = r'''import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const {mats,rocks,blobs}=window.PACK;
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const nav={materials:'素材一覧',foil:'断熱箔',paint:'塗装',cloth:'断熱布',rocks:'月の石', 'rock-near':'石の比較'};
const captions={
 materials:'平板 1 m × 1 m　 /　円筒 Ø 0.6 m　 /　泥よけ R 0.34 m　　　各素材の幅を右上に表示',
 foil:'断熱材　 /　アルミ蒸着層と金色の外皮　　Foil002　 400 mm',
 paint:'泥よけ　 /　銅色塗装、露出した下地とほこり　　PaintedMetal001　 350 mm',
 cloth:'保温カバーと固定ベルト　 /　Fabric048　 480 mm　＋　Fabric019　 60 mm',
 rocks:'Apollo 16　 /　左から元の形、12,000、2,000、300 面　　行をクリックで拡大',
 'rock-near':'Apollo 16　 /　元の形と軽量版　　クリックで面数を切り替え'
};
const W=1920,H=948,pi=Math.PI,sin=Math.sin,cos=Math.cos;
const order=['Foil002','PaintedMetal001','Metal038','Metal009','Metal062C','Fabric048','Fabric019','Plastic018B','Concrete034','Scratches005','Smear001','SurfaceImperfections015'];
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
r.setSize(W,H);r.setClearColor(0x101113);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
$('#holder').prepend(r.domElement);
const sun = new T.DirectionalLight(0xfffcf8,4.8);
sun.castShadow=true;
const loader = new T.TextureLoader(),loaded=new Map(),models=new Map();
async function image(name,srgb,wrap){
 if(!loaded.has(name))loaded.set(name,(async()=>{
  const tex=await loader.loadAsync(blobs[name]);
  if(wrap)tex.wrapS=tex.wrapT=T.RepeatWrapping;
  if(srgb)tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=8;
  return tex;
 })());
 return loaded.get(name);
}
let mode='materials',elev=40,rockKey=Object.keys(rocks)[0],level=0,az=0,el=0,zoom=1,views=[];
const tint=rgb=>new T.Color(...rgb);
function mesh(scene,geo,mat,x=0,y=0,z=0){
 const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;scene.add(o);return o;
}
function box(s,mat,w,h,d,x,y,z,round=.003){
 return mesh(s,new RoundedBoxGeometry(w,h,d,3,round),mat,x,y,z);
}
const soilRGB=[.1375,.1345,.1295];
const lights={value:.64};
const shaderHead=`
uniform float elevation;
varying vec3 P;
float rand2(vec2 p) {
 vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(rand2(i),rand2(i+vec2(1,0)),f.x),mix(rand2(i+vec2(0,1)),rand2(i+1.),f.x),f.y);
}
`;
const bounce=`
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 vec3 wr=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float floorView=smoothstep(-.025-material.roughness*.86,.04+material.roughness*.8,-wr.y);
 float shade=mix(.55,1.,smoothstep(-.01,.23,P.y));
 float down=clamp(.52-.48*wn.y,0.,1.);
 vec3 soil=vec3(.165,.167,.158)*(.23+elevation)*shade;
 reflectedLight.indirectDiffuse+=material.diffuseColor*soil*(.11+down*.94);
 reflectedLight.indirectSpecular+=material.specularColor*soil*(.036+floorView*(.94-.37*material.roughness));
`;
const tone=`
 vec3 x=max(vec3(0.),gl_FragColor.rgb)*1.48;
 float hi=max(x.x,max(x.y,x.z)),soft=max(hi-.48,0.);
 x*= (.48+soft/(1.+soft*1.93))/max(.48,hi);
 x=mix(x,vec3(dot(x,vec3(.213,.715,.072))),.16*smoothstep(1.,4.,hi));
 gl_FragColor.rgb=.0045+x*(.989+.027*(rand2(gl_FragCoord.xy)-.5));
`;
const sampleSurface=`
 vec2 p=vMapUv;
 vec3 A=texture2D(map,p).rgb,B=texture2D(aux,p).rgb;
 vec2 xy=A.xy*2.-1.;
 if(cover>0.){
   mat2 rot=mat2(.8,.6,-.6,.8);
   vec2 q=(rot*(p*tileSize))/tileSize*1.237+vec2(.37,.13);
   vec3 h=texture2D(map,q).rgb,k=texture2D(aux,q).rgb;
   float w=smoothstep(.20,.75,noise2(p*.89))*cover;
   xy=mix(xy,(h.xy*2.-1.)*rot,w);
   A.z=mix(A.z,h.z,w);B=mix(B,k,w);
 }
 vec2 margin=min(coord,vec2(1.)-coord);
 float edge=min(margin.x,margin.y);
 float b=2.*B.r*gain;
 float rough=clamp(A.b,.075,.99),metal=metalness;
 float dusty=0.;
 if(kind==1) {
   metal=.96;
   rough=.15+.48*rough;
 } else if(kind==2){
   float threshold=.64;
   if(wear>0.) threshold=.986-.18*(1.-smoothstep(.015,.135,edge))-.074*noise2(p*4.);
   float worn=smoothstep(threshold-.035,threshold+.035,B.g);
   rough=mix(.32+.19*(rough-.5),.48,worn);
   metal=mix(.62,.93,worn);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.54,.54),worn);
   xy*=.25+.75*worn;
   dusty=(1.-smoothstep(.0,.15,margin.y))*(.33+.67*(1.-B.b))*(.15+.85*noise2(15.*p));
 } else if(kind==3) {
   metal=clamp(B.g+.1,0.,1.);
 } else if(kind==4) {
   rough=max(.76,rough);b*=.78+.24*B.b;
 } else if(kind==5){
   float mask=B.g;
   rough=.14+.68*mask;
   b=1.+.5*mask;
   xy*=mask;
 }
 diffuseColor.rgb*=max(.14,mix(1.,b,kind==3?1.:.78));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1375,.1345,.1295),dusty);
 xy*=strength;
 float l2=dot(xy,xy);
 vec3 detailN=normalize(vec3(xy,sqrt(max(.002,1.-l2))));
`;
function standard(options,kind=0,params={}){
 const mat=new T.MeshStandardMaterial(options);
 mat.customProgramCacheKey=()=>kind===-1?'soil':kind>0?'scan':'base';
 mat.onBeforeCompile=sh=>{
  const add=(key,value)=>sh.uniforms[key]={value};
  sh.uniforms.elevation=lights;
  sh.vertexShader='varying vec3 P;varying vec2 coord;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   P=(modelMatrix*vec4(position,1.)).xyz;
   coord=uv;`);
  sh.fragmentShader=shaderHead+sh.fragmentShader.replace('#include <aomap_fragment>',bounce).replace('#include <tonemapping_fragment>',tone);
  if(kind>0){
   for(const [k,v] of Object.entries({...params,kind}))add(k,v);
   sh.fragmentShader='uniform sampler2D aux;uniform vec2 tileSize;uniform float strength,cover,gain,wear;uniform int kind;varying vec2 coord;\n'+sh.fragmentShader
    .replace('#include <map_fragment>',sampleSurface)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(rough,.88,dusty);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal*(1.-dusty);')
    .replace('#include <normal_fragment_maps>',`normal=normalize(tbn*detailN);`);
  }
  if(kind===-1){
   sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
    float d=noise2(P.xz*5.)*.27+noise2(P.xz*27.)*.16+noise2(P.xz*106.)*.26;
    d+=noise2(P.xz*279.)*.22+.09*rand2(gl_FragCoord.xy);
    diffuseColor.rgb*=.59+.8*d;
   `);
  }
 };
 return mat;
}
const palettes={
 Foil002:[[.94,.53,.129],.97,.92,1,.83],PaintedMetal001:[[.42,.208,.079],.58,.78,2,.86],
 Metal038:[[.57,.58,.59],.9,1,3,.66],Metal009:[[.72,.74,.75],.94,1,3,0],
 Metal062C:[[.47,.485,.49],.86,1,6,.84],Fabric048:[[.71,.69,.61],0,.82,4,0],
 Fabric019:[[.41,.39,.31],0,.95,4,0],Plastic018B:[[.137,.161,.17],.02,.78,6,.88],
 Concrete034:[[.29,.286,.268],0,1,6,.78],Scratches005:[[.42,.47,.49],.71,1,5,.88],
 Smear001:[[.29,.39,.435],.55,1,5,0],SurfaceImperfections015:[[.24,.246,.232],.42,.9,5,.95]
};
async function scan(name,w,h,color,amount=1){
 const m=mats[name], [base,metal,strength,kind,cover]=palettes[name];
 const [a,b]=await Promise.all([image(m.A,false,m.tile),image(m.B,false,m.tile)]);
 const t=a.clone();
 t.needsUpdate=true;
 t.repeat.set(w/m.sizeM[0],h/m.sizeM[1]);
 if(!m.tile)t.offset.set(.5-.5*t.repeat.x,.5-.5*t.repeat.y);
 return standard({map:t,normalMap:t,color:tint(color||base),metalness:metal},kind,
  {aux:b,tileSize:new T.Vector2(...m.sizeM),gain:m.brightnessGain,cover,strength:strength*amount,wear:mode==='paint'?1:0});
}
const metal=()=>standard({color:tint([.48,.493,.49]),metalness:.9,roughness:.39});
const dark=()=>standard({color:tint([.043,.046,.042]),metalness:.49,roughness:.63});
function arc(s,m,width,radius,arcAngle,x,y,z,phase=0,bulge=0){
 const g=new T.PlaneGeometry(width,arcAngle*radius,85,145),pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const a=pos.getY(i)/radius+phase,u=pos.getX(i);
  const R=radius+bulge*(sin(a*9+u*13)*.5+.27*cos(a*18+u*17)+.22*sin(u*61+sin(a*11)));
  pos.setXYZ(i,u,R*sin(a),R*cos(a));
 }
 g.computeVertexNormals();return mesh(s,g,m,x,y,z);
}
function tube(s,m,path,r,n=64){
 return mesh(s,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v))),n,r,10,false),m);
}
function edgeBand(s,m,x,y,z,r,a0,a1,thick){
 return tube(s,m,Array.from({length:49},(_,i)=>{const a=a0+(a1-a0)*i/48;return [x,y+r*sin(a),z+r*cos(a)]}),thick);
}
function disk(s,m,r,len,x,y,z,n=80){
 const o=mesh(s,new T.CylinderGeometry(r,r,len,n),m,x,y,z);o.rotation.z=pi/2;return o;
}
async function specimens(s,key){
 const rim=metal(),h=.84;
 const sheet=await scan(key,1,1);
 box(s,dark(),1.006,1.006,.026,-.745,.503,-.046);
 mesh(s,new T.PlaneGeometry(1,1),sheet,-.745,.503,-.032);
 const drum=await scan(key,pi*.6,h);
 mesh(s,new T.CylinderGeometry(.3,.3,h,128,1,true),drum,.145,h*.5,0);
 for(const y of [.008,h-.008])mesh(s,new T.CylinderGeometry(.306,.306,.016,128),rim,.145,y,0);
 const a=pi,R=.34;
 const hood=await scan(key,.57,R*a);
 hood.side=T.DoubleSide;
 const f=new T.Group();s.add(f);f.position.set(.91,.002,0);f.rotation.y=-.70;
 arc(f,hood,.57,R,a,0,0,0,pi/2);
 for(const x of [-.284,.284])edgeBand(f,rim,x,0,0,R,pi*.5-a*.5,pi*.5+a*.5,.008);
}

async function hero(s,name){
 const rim=metal(),joint=dark();
 if(name==='foil'){
  const a=await scan('Foil002',.53,1.88);
  const silver=await scan('Foil002',.2,1.88,[.82,.835,.83]);
  const wide=pi*2;
  const f=new T.Group();s.add(f);f.rotation.z=-.15;f.position.y=.52;
  disk(f,joint,.292,1.12,0,0,0);
  for(const x of [-.275,.275])arc(f,a,.532,.30,wide,x,0,0,0,.006);
  arc(f,silver,.2,.311,wide,.015,0,0,0,.004);
  for(const x of [-.09,.115,-.531,.531]){
   edgeBand(f,joint,x,0,0,Math.abs(x)>.4?.304:.311,-pi,pi,Math.abs(x)>.4?.011:.008);
   edgeBand(f,rim,x,0,0,Math.abs(x)>.4?.312:.316,-pi,pi,.006);
   box(f,rim,.034,.06,.017,x,.06,.317);
   for(const y of [.044,.078]){const b=disk(f,joint,.005,.006,x,y,.326,6);b.rotation.set(pi/2,0,0)}
  }
  disk(f,joint,.297,.024,.544,0,0);
  disk(f,rim,.266,.017,.564,0,0);
  disk(f,joint,.202,.02,.568,0,0);
  for(let i=0;i<12;i++)disk(f,rim,.012,.015,.58,.235*cos(pi*i/6),.235*sin(pi*i/6),6);
 }else if(name==='paint'){
  const w=.65,a=2.94,R=.34,f=new T.Group();s.add(f);f.rotation.y=-.81;f.position.y=.25;
  const copper=await scan('PaintedMetal001',w,R*a);
  const hood=arc(f,copper,w,R,a,0,0,0,pi/2,.0017);
  hood.material.side=T.DoubleSide;
  const back=arc(f,joint,w,R-.007,a,0,0,0,pi/2);
  back.material.side=T.BackSide;
  for(const x of [-w/2,w/2]){
   edgeBand(f,rim,x,0,0,R-.004,pi*.5-a*.5,pi*.5+a*.5,.008);
   edgeBand(f,joint,x,0,0,R-.015,pi*.5-a*.5,pi*.5+a*.5,.006);
   edgeBand(f,copper,x*.83,0,0,R,.12,3.02,.0025);
   for(let i=0;i<8;i++){
    let u=.22+i*.375;
    const y=R*sin(u),z=R*cos(u);

    const b=disk(f,rim,.0085,.006,x*.91,y,z,6);
    b.rotation.set(pi/2-u,0,0);
   }
  }
  box(f,rim,w,.014,.015,0,.034,R-.004);
  for(const x of [-.22,.22]){
   box(f,rim,.034,.413,.025,x,-.058,.247).rotation.x=.225;
   const pin=disk(f,rim,.008,.009,x,.143,.308,6);pin.rotation.set(1.135,0,0);
   box(f,joint,.037,.022,.024,x,.136,.289,.003).rotation.x=-.44;
   box(f,joint,.064,.18,.046,x,-.148,.224).rotation.x=.225;
  }
 }else{
  const f=new T.Group();s.add(f);f.position.y=.45;f.rotation.z=.08;
  const m=await scan('Fabric048',.88,.64),tape=await scan('Fabric019',.064,.68,[.3,.235,.15]);
  box(f,standard({color:tint([.48,.46,.393]),roughness:.91}),.88,.64,.105,0,0,-.009,.046);
  const g=new T.PlaneGeometry(.88,.64,245,175),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    p.setZ(i,.088-.015*(Math.pow(x/.44,12)+Math.pow(y/.32,12))+.012*sin(x*5+y*3)-.022*Math.exp(-Math.pow((x-.148)/.047,2)));
  }
  g.computeVertexNormals();
  mesh(f,g,m);
  const seam=standard({color:tint([.4,.387,.33]),roughness:.87});
  for(const x of [-.438,.438])box(f,seam,.014,.64,.049,x,0,.065,.007);
  for(const y of [-.316,.316])box(f,seam,.88,.014,.04,0,y,.063,.007);
  box(f,tape,.064,.68,.011,.15,0,.096,.004);
  for(const x of [.109,.191])box(f,rim,.012,.079,.016,x,-.041,.109,.004);
  for(const y of [-.077,-.041,-.004])box(f,rim,.09,.012,.017,.15,y,.112,.004);
  const tail=await scan('Fabric019',.057,.12,[.30,.235,.15]);
  box(f,tail,.057,.12,.01,.15,-.11,.125,.003).rotation.z=.044;
  const thread=standard({color:tint([.43,.378,.272]),roughness:.91});
  for(const x of [.123,.177]){
   for(let j=0;j<2;j++)box(f,thread,.0012,.26,.001,x,j===0?.145:-.23,.102,.0004);
  }
  for(const y of [-.154,-.159])box(f,thread,.049,.0015,.001,.152,y,.1302,.0003).rotation.z=.044;
 }
}
function decode(a,item){
 const ab=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0)).buffer;
 const V=a.vertices,U=a.uvVertices,I=a.original?Uint32Array:Uint16Array,k=I.BYTES_PER_ELEMENT;
 const base=Math.ceil(6*V/k)*k;
 const pos=new Uint16Array(ab,0,V*3), offset=base+k*(U-V), tc=new Uint16Array(ab,offset,U*2);
 const extras=new I(ab,base,U-V), index=new I(ab,offset+4*U,a.faces*3);
 const points=new Float32Array(U*3), uv=new Float32Array(U*2);
 for(let i=0;i<U;i++){
  const j=i<V?i:extras[i-V];
  for(let l=0;l<3;l++)points[3*i+l]=(pos[3*j+l]/65535-.5)*item.spanM[l];
  uv[2*i]=tc[2*i]/65535;uv[2*i+1]=tc[2*i+1]/65535;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(points,3));
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 g.setIndex(new T.BufferAttribute(index.map(i=>i<V?i:extras[i-V]),1));g.computeVertexNormals();
 const n=g.attributes.normal.array;
 for(let i=V;i<U;i++)n.set(n.subarray(extras[i-V]*3,extras[i-V]*3+3),i*3);
 g.setIndex(new T.BufferAttribute(index,1));return g;
}
async function specimen(s,id,i){
 const a=rocks[id], part=i===0?a.reference:a.lods[i-1];
 const options={map:await image(i===0?id:a.color,true,false),roughness:.87};
 if(i!==0){options.normalMap=await image(a.normal,false,false);options.normalMapType=T.ObjectSpaceNormalMap}
 const k=id+'/'+i;
 if(!models.has(k))models.set(k,decode(part,a));
 const rock=mesh(s,models.get(k),standard(options));
 rock.scale.setScalar(1/Math.max(...a.spanM));
 rock.rotation.set(.17,pi/2,id==='65035-0'||id==='60025-241'?pi:.08);
 if(a.cutNormal){
  const v=new T.Vector3(...a.cutNormal).applyQuaternion(rock.quaternion);
  rock.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(v,new T.Vector3(0,-1,0)));
 }
 rock.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(rock,true);
 // Keep most of the silhouette visible in the comparison.
 const bury=a.cutType==='grooves'?a.buryFraction:(id==='60025-241'?.18:.06);
 rock.position.y=-bounds.min.y-bury*(bounds.max.y-bounds.min.y);
}
let ground;
function surface(s,size){
 if(!ground){
  ground=new T.PlaneGeometry(18,18,210,210);
  const p=ground.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getY(i)*.62-2.6;p.setY(i,z);
   const u=Math.min(1,Math.max(0,(Math.hypot(x,z)-1.5)/4));
   const n=sin(x*1.83+z*1.2)*cos(z*.81-x*.32)+.4*sin(x*4.4-z*2.9)+.16*sin(x*11+z*5);
   p.setZ(i,.005*n+u*.22*(.5+.35*n)+.0015*sin(i*43.35));
  }
  ground.computeVertexNormals();
 }
 const floor=mesh(s,ground,standard({color:tint(soilRGB),roughness:1},-1));
 floor.castShadow=false;floor.rotation.x=-pi/2;
}
function draw(){
 const radians=pi*elev/180;lights.value=sin(radians);
 sun.position.set(-.78*cos(radians)*6,6*sin(radians),.626*cos(radians)*6);
 sun.intensity=4.9;
 const close=views.length<3;
 const size=close?2048:1024;
 if(sun.shadow.map&&sun.shadow.map.width!==size){
  sun.shadow.map.dispose();sun.shadow.map=null;
 }
 sun.shadow.mapSize.setScalar(size);
 Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:1.5,bottom:-1.5,near:.1,far:12});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.bias=-.00012;sun.shadow.normalBias=.0011;
 r.setScissorTest(false);r.setClearColor(0x35383a);r.clear();
 r.setScissorTest(true);r.setClearColor(0x101113);
 for(const v of views){
  const {s,x,y,w,h,angle,pitch,height,target,width}=v;
  s.add(sun);
  const wide=width/zoom,H2=wide*h/(2*w);
  const cam=new T.OrthographicCamera(-wide/2,wide/2,H2,-H2,.01,35);
  const a=angle+az,e=Math.min(1.48,Math.max(.015,pitch+el));
  cam.position.set(target+7*sin(a)*cos(e),height+7*sin(e),7*cos(a)*cos(e));
  cam.lookAt(target,height,0);
  r.setViewport(x,H-y-h,w,h);r.setScissor(x,H-y-h,w,h);
  r.render(s,cam);
 }
 r.setScissorTest(false);
}
function dispose(){
 for(const {s} of views)s.traverse(o=>{
  if(!o.isMesh)return;
  if(o.geometry!==ground&&!Array.from(models.values()).includes(o.geometry))o.geometry.dispose();
  if(o.material.normalMap===o.material.map&&o.material.map)o.material.map.dispose();
  o.material.dispose();
 });
 views=[];$('#labels').replaceChildren();
}
function cell(x,y,w,h,tag,label,info,opts){
 const s=new T.Scene();
 surface(s);
 const d=document.createElement('div');d.className='tag'+(h>500?' large':'');
 Object.assign(d.style,{left:x+'px',top:y+'px',width:w+'px'});
 d.innerHTML='<b>'+tag+'</b><strong>'+label+'</strong><span>'+info+'</span>';$('#labels').appendChild(d);
 views.push({x,y,w:w-2,h:h-2,s,target:0,...opts});return s;
}
async function openView(key,sunAngle=40){
 mode=key;elev=sunAngle;az=0;el=0;zoom=1;
 const keys=Object.keys(rocks);
 dispose();
 $('#caption').textContent=captions[mode];
 all('nav button').forEach(b=>b.classList.toggle('active',b.dataset.key===key));
 all('#lighting button').forEach(b=>b.classList.toggle('active',parseInt(b.textContent)===elev));
 if(key==='materials'){
  for(const [i,k] of order.entries()){
   const s=cell(i%4*480,Math.floor(i/4)*316,480,316,String(i+1).padStart(2,'0'),k,Math.round(mats[k].sizeM[0]*1000)+' mm',
    {angle:.08,pitch:.154,height:.56,width:2.94});
   await specimens(s,k);
  }
 }else if(key==='rocks'||key==='rock-near'){
  const detail=key==='rock-near';
  for(const [j,id] of (detail?[rockKey]:keys).entries()){
   const item=rocks[id];
   for(const [col,i] of (detail?[0,level+1]:[0,1,2,3]).entries()){
    const count=(i===0?item.reference:item.lods[i-1]).faces;
    const w=detail?960:480,h=detail?948:189.6;
    const s=cell(w*col,Math.round(h*j),w,Math.round(h),i===0?'OBJ':'LOD '+i,id,count.toLocaleString('en-US')+' △',
    {angle:.08,pitch:.14,height:detail?.34:.395,width:detail?1.12:2.36});
    await specimen(s,id,i);
   }
  }
 }else{
  const title={foil:['01','Foil002','Au  /  Al'],paint:['02','PaintedMetal001','Cu finish'],cloth:['06','Fabric048  +  Fabric019','Quilt  /  Webbing']}[key];
  if(!title)throw Error('Unknown view');
  const s=cell(0,0,W,H,...title,{
   foil:{angle:.37,pitch:.31,height:.558,width:1.26},
   paint:{angle:.04,pitch:.28,height:.43,width:1.2},
   cloth:{angle:-.33,pitch:.21,height:.455,width:.86}
  }[key]);
  await hero(s,key);
 }
 draw();$('#err').textContent='';
 await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)));
 if(r.getContext().getError()!==0)throw Error('WebGL error');
 return true;
}
let busy=false;
async function show(key,angle){
 if(busy)return;busy=true;
 try{return await openView(key,angle)}catch(e){$('#err').textContent=e.message;throw e}finally{busy=false}
}
for(const [key,title] of Object.entries(nav)){
 const b=document.createElement('button');b.dataset.key=key;b.textContent=title;b.onclick=()=>show(key,elev);$('nav').append(b);
}
all('#lighting button').forEach(b=>b.onclick=()=>{elev=parseInt(b.textContent);all('#lighting button').forEach(t=>t.classList.toggle('active',t===b));draw()});
const pane=$('#labels');let pointer;
pane.onpointerdown=e=>{pane.setPointerCapture(e.pointerId);pointer=[e.clientX,e.clientY,az,el]};
pane.onpointermove=e=>{
 if(!pointer||busy)return;
 const [x,y,a,b]=pointer;
 az=a-(e.clientX-x)*.004;el=b+(e.clientY-y)*.003;draw();
};
pane.onpointerup=e=>{
 if(!pointer)return;
 const click=Math.hypot(e.clientX-pointer[0],e.clientY-pointer[1])<4;
 pointer=null;
 if(click&&mode==='rocks'){
  const b=pane.getBoundingClientRect();
  rockKey=Object.keys(rocks)[Math.min(4,Math.floor((e.clientY-b.y)*5/b.height))];
  level=Math.max(0,Math.floor((e.clientX-b.x)*4/b.width)-1);
  show('rock-near',elev);
 }else if(click&&mode==='rock-near'){level=(level+1)%3;show(mode,elev)}
};
pane.onwheel=e=>{e.preventDefault();zoom=Math.min(6,Math.max(.6,zoom*Math.exp(-e.deltaY*.001)));draw()};
pane.ondblclick=()=>{az=el=0;zoom=1;draw()};
function resize(){$('main').style.transform='translate(-50%,-50%) scale('+Math.min(innerWidth/1920,innerHeight/1080)+')'}
resize();window.onresize=resize;window.showSample=show;
if(location.hash!=='#capture')show('materials',40);
'''

VIEW_HTML = r'''<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>月面素材 · Scan library</title>
<style>
*{box-sizing:border-box}html,body{background:#0d0f10;margin:0;overflow:hidden;color:#eee;font:18px 'Segoe UI',Arial,sans-serif}
main{position:absolute;left:50%;top:50%;width:1920px;height:1080px;transform-origin:center;background:#101214}
header,nav,footer,#lighting,.unit,.tag{display:flex;align-items:center}
header{height:84px;padding:0 40px;background:#15181a;border-bottom:1px solid #393d3f}
h1{font-size:23px;letter-spacing:3px;margin:0 76px 0 18px;font-weight:600}
i{display:inline-block;width:28px;height:28px;border-radius:50%;background:linear-gradient(120deg,#e6bd83 0 48%,#514a40 49% 100%)}
nav{gap:35px;height:100%}button{background:none;color:#afb6b8;border:none;font:inherit;cursor:pointer;padding:0}
nav button{font-size:20px;height:100%;border-bottom:3px solid transparent;padding:2px 6px 0}
button:hover,button.active{color:white}nav button.active{border-color:#edba70}
#lighting{margin-left:auto;gap:6px}#lighting button{font:19px Consolas,monospace;border:1px solid #444a4e;border-radius:3px;padding:9px 22px}
#lighting button.active{background:#e6bd83;color:#111;border-color:#e6bd83}
small{font:15px Consolas,monospace;letter-spacing:2px;color:#b2b6ba;margin-right:16px}
#holder{position:relative;width:1920px;height:948px;overflow:hidden}
canvas,#labels{position:absolute;inset:0}#labels{touch-action:none;cursor:grab;user-select:none}#labels:active{cursor:grabbing}
.tag{position:absolute;top:0;height:43px;gap:14px;padding:0 20px;background:linear-gradient(180deg,#0c0e10e0,transparent);text-shadow:1px 1px 2px black;letter-spacing:.3px}
.tag b{font:16px Consolas,monospace;color:#edc188}.tag strong{font-weight:500;font-size:19px}
.tag span{font:16px Consolas,monospace;margin-left:auto;color:#c6cbcd}
.tag.large{padding:20px 40px;align-items:flex-start;height:118px;gap:21px}
.tag.large b,.tag.large span{font-size:19px;line-height:32px}.tag.large strong{font-size:25px}
footer{padding:0 38px;height:48px;justify-content:space-between;font-size:16px;letter-spacing:.45px;color:#afb5b9;border-top:1px solid #393d3f}
#caption{color:#d0d4d6}#err{position:absolute;top:40%;width:100%;text-align:center;pointer-events:none;white-space:pre-wrap}
</style>
<main><header><i></i><h1>LUNAR SURFACES</h1><nav></nav><div id="lighting"><small>SUN ELEVATION</small><button>12°</button><button>40°</button></div></header>
<div id="holder"><div id="labels"></div></div><footer><span id="caption"></span><span>ドラッグで回転　 /　ホイールで拡大　 /　ダブルクリックで戻る</span></footer><div id="err">Preparing scans …</div></main>
<script>window.PACK=/*DATA*/;</script>
<script>/*SCRIPT*/</script></html>
'''

SHOOT_JS = r'''// Launch the locally installed browser. No server needed for the sandboxed viewer.
const fs = require('node:fs'), path = require('node:path'),{spawn}=require('node:child_process');
const [dir,...shots] = process.argv.slice(2);
const chrome=[process.env.CHROME,
 ...['ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA'].flatMap(n=>['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'].map(app=>path.join(process.env[n]||'',app))),
 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'
].find(s=>s&&fs.existsSync(s));
if(!chrome)throw Error("Set CHROME to installed browser path");
const tmp=path.resolve(dir,'work','profile');
fs.mkdirSync(tmp,{recursive:true});
const browser=spawn(chrome,[

 '--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking',
 '--disable-sync','--disable-extensions','--disable-component-update','--disable-breakpad','--disable-crash-reporter',
 '--disable-default-apps','--window-size=1920,1080','--enable-webgl','--ignore-gpu-blocklist',
 '--force-device-scale-factor=1','--hide-scrollbars','--mute-audio','--remote-debugging-port=0',
 '--user-data-dir='+tmp,'--disk-cache-dir='+path.join(tmp,'cache'),'--host-resolver-rules=MAP * ~NOTFOUND','about:blank'
],{windowsHide:true,env:{...process.env,TMP:tmp,TEMP:tmp}});
let timer;
function limit(){clearTimeout(timer);timer=setTimeout(()=>{browser.kill();console.error("60 s shot limit");process.exit(1)},58000)}
limit();
let msg='',active=false;
browser.stderr.on('data',b=>{
 if(active){if(process.env.SHOT_DEBUG)console.log(b.toString().slice(0,2000));return;}
 msg+=b.toString();
 const url=msg.match(/DevTools listening on (ws:\/\/\S+)/);
 if(url){active=true;shoot(url[1]).catch(e=>{console.error(e);browser.kill();process.exit(1)})}
});
let done=false;
browser.on('exit',code=>{clearTimeout(timer);if(!done){console.error('Early exit',code,msg);process.exit(1)}});
async function shoot(url){
 const ws = new WebSocket(url), pending = new Map();
 let sid,n=0,errors=[];
 ws.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.method==='Inspector.targetCrashed'){console.error('Render tab crashed');browser.kill();process.exit(1)}
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}
  if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method==='Runtime.consoleAPICalled'){
   let s=m.params.args.map(x=>x.value??x.description).join(' ');
   if(m.params.type==='error')errors.push(s);else console.log(s.slice(0,600));
  }
 };
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++n,{resolve,reject});ws.send(JSON.stringify({method,params,id:n,sessionId:sid}))});
 console.log('Chrome connected');
 const {targetId}=await cmd('Target.createTarget',{url:'about:blank'});
 sid=(await cmd('Target.attachToTarget',{targetId,flatten:true})).sessionId;
 await cmd('Page.enable'); await cmd('Runtime.enable');
 await cmd('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
 const evaluate=async expression=>{
  if(errors.length)throw Error(errors.join('\n').slice(0,3000));
  let r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  return r.result.value;
 };
 const uri=require('node:url').pathToFileURL(path.resolve(dir,'preview.html')).href;
 const loaded=new Promise(resolve=>ws.addEventListener('message',function onload(e){
  if(e.data.includes('Page.loadEventFired')){ws.removeEventListener('message',onload);resolve()}
 }));
 await cmd('Page.navigate',{url:uri+'#capture'});await loaded;
 while(!await evaluate('!!window.showSample'))await new Promise(r=>setTimeout(r,80));
 console.log('ready');for(const shot of shots){
  let [key,sun='40',tag='']=shot.split(':');
  let t=Date.now();
  await evaluate('window.showSample('+JSON.stringify(key)+','+Number(sun)+')');
  const {data}=await cmd('Page.captureScreenshot',{format:'png',fromSurface:true});
  if(errors.length)throw Error(errors.join('\n').slice(0,4000));
  if(!/^[a-z0-9-]+$/.test(key+tag))throw Error('invalid filename');
  fs.writeFileSync(path.join(dir,'preview-'+key+tag+'.png'),Buffer.from(data,'base64'));
  console.log(key, sun, Date.now()-t+' ms');
  limit();
 }
 done=true; clearTimeout(timer);sid=undefined;
 ws.send(JSON.stringify({method:'Browser.close',params:{},id:++n}));
 ws.close();
}
'''

BLEND = r'''# 模様が目につくときの混ぜ方

Foil002、Metal038、Metal062C、Plastic018B、Concrete034、SurfaceImperfections015 に使う例。両方のテクスチャを色変換なし、Repeat、ミップマップ付きで読む。UV の原点は左下。面に沿う実寸 p と、部品ごとに固定したずれ phase を渡す。移動しても模様が部品についてくる。箱に貼るときは向きごとに、右手系の接線と従法線を決める。

```glsl
// GLSL ES 3.00 fragment. A = normal XY / roughness, B = luminance / mask / height.
void scanLayer(sampler2D texA, sampler2D texB, vec2 p, vec2 sizeM,
               vec2 phase, float gain, out vec3 n, out float rough, out vec3 b) {
    mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
    vec2 u = p / sizeM + phase;
    vec2 v = 1.237 * (R * p) / sizeM + vec2(.37, .13) - phase;
    float t = .5 + .25 * sin(dot(u, vec2(2.17, 1.93)))
                 + .25 * sin(dot(u, vec2(-1.71, 3.12)));
    float w = smoothstep(.24, .76, t);
    vec3 a0 = texture(texA, u).rgb, a1 = texture(texA, v).rgb;
    vec2 xy = mix(2. * a0.rg - 1., (2. * a1.rg - 1.) * R, w);
    n = normalize(vec3(xy, sqrt(max(1.e-5, 1. - dot(xy,xy)))));
    rough = mix(a0.b, a1.b, w);
    b = mix(texture(texB, u).rgb, texture(texB, v).rgb, w);
    b.r *= 2. * gain;
}
```

2 枚目の UV は物理空間で回してから縦横の寸法で割る。法線の XY だけは逆回転して元の接線空間へ戻す。たとえば回転後の +U は元の (0.8, −0.6) に戻る。物の向きに合わせた TBN を n に掛ける。遠くではミップに加えて画面微分から 1 画素の占める長さを見積もり、平均の粗さと色、法線 (0,0,1) へ滑らかに寄せる。微分を取る前の fract は避ける。

- 細い線の向きが重要な Metal009 は grainUV の向きで 1 回。布の縫い目と織り目も回さない。Smear001 は繰り返さず B.g で重ねる。
- PaintedMetal001 では各 UV の B.g にしきい値を掛けてから混ぜると、傷が薄れにくい。例えば `smoothstep(.93,.97,B.g)` を角と握る部分の重みで制限する。遠景ではしきい値より先にフィルタが掛かるので被覆率を別に近似する。
- 高さで砂を残す例は `dustSupply * (1.0 - smoothstep(.2,.7,b.b))`。低い所でも供給のない面には載せない。
'''

REVIEW = r'''## 撮影と修正の記録

1. 最初の Chrome 撮影で、銀帯を金色の箔が突き抜け、板に雲状の繰り返しが出ていた。銀帯の半径と留め具、研磨筋と結晶のコントラスト、塗装のはげの分布を修正した。元形状の 32 ビット索引も 4 byte 境界にそろえた。
2. Chrome の 12°・40° 計 12 枚と、別に描いた CPU の比較画像で、板の接地影、布の左端の切れ目、泥よけを貫く支柱を点検。画面切り替え時の影用画像を作り直すようにし、布の芯と縫い代、ベルトの折り返し、支柱とピンを修正した。
3. 軽量版の板、塗装、布を同じ three.js 形状から CPU で再描画。板でははげが縮小で消えるため、見本のしきい値を調整した。支柱の角度と長さを再調整した。石の全周と接写の確認で切断面と写真の伸びが見つかり、石の配置と UV を 5 個とも修正した。
4. 焼き直した石、軽量版の箔・塗装を CPU で再描画し、60019-4 の突出部と右下を比較した。箔の端に留め具と地のすき間が残ったため、外側の輪の半径と黒い裏当ての厚さを修正し、泥よけと支柱の接合部に座を追加した。箔の 4 倍拡大で、通常版と軽量版とも画素そのものの段差はあるが、WebP のように斜めの反射が帯に潰れる現象は見当たらない。

この作業環境では Chrome の描画プロセスが停止した。掲載した preview-*.png は依頼側で撮影された Chrome 画像。撮影時点と最終の HTML では圧縮、金具、布、石の配置と UV が異なる。最新の石は [一覧](proof-rocks.png) と [接写](proof-rock-near.png) でも確認できる。この 2 枚は同じ位置・UV・復号画像から別の CPU 描画で作っており、照明、床、影と画面構成には差がある。再生成には `--cpu-proofs` を追加する。ブラウザーが使える環境では既定の撮影処理がその時点の HTML から 6 枚を更新する。

比較画面は輪郭を見るため、石をゲームでの推奨値より浅く埋めたものがある。切断面と溝は下へ向けた。法線の細部は 12,000 面でも元の写真より少し柔らかく、300 面を大きく映すと輪郭の角が見える。板の一覧では 1 m が約 160 画素なので、織り目、細い研磨筋や擦り傷の確認には拡大が必要。
'''

DEFAULT_VIEWS=['materials:40','foil:40','paint:12','cloth:40','rocks:40','rock-near:40']

def size_table(out):
    rows=[]
    raw,encoded_total=0,0
    for group,limit,expected in [('materials',9_000_000,24),('rocks',4_000_000,25)]:
        manifest=out/(group+'.json')
        sizes=[p.stat().st_size for p in (out/group).iterdir() if p.is_file()]
        assert len(sizes)==expected
        n=sum(sizes)+manifest.stat().st_size
        b=sum(4*((s+2)//3) for s in sizes)+manifest.stat().st_size
        assert n<=limit,group
        raw+=n
        encoded_total+=b
        rows.append(f'|{group}|{expected} + JSON|{n:,}|{limit:,}|{b:,}|')
    rows.append(f'|合計|49 + 2 JSON|{raw:,}|13,000,000|{encoded_total:,}|')
    return '\n'.join(rows),encoded_total

def report(out,compact):
    table,encoded_total=size_table(out)
    if compact and encoded_total>=15_000_000: raise ValueError('page budget')
    rocks=read_manifest(out,'rocks')
    rows=[]
    for key,item in rocks.items():
        row=[key,' × '.join(f'{d*1000:.3f}' for d in item['spanM'])]
        for level in item['lods']:
            row.append(f"{level['vertices']:,} → {level['uvVertices']:,} / {level['bytes']:,}")
        rows.append('|'+'|'.join(row)+'|')
    header=f"""# 月面素材の変換記録　72s

{'軽量版' if compact else '通常版'}。ゲームへ渡すものは `materials/`、`materials.json`、`rocks/`、`rocks.json` のみ。比較用の原形、補正した元写真、HTML、撮影画像、中間データは同梱しない。1 MB = 1,000,000 bytes。

|組|ファイル数|実体 bytes|上限 bytes|Base64 と生 JSON の合計 bytes|
|---|---:|---:|---:|---:|
{table}

最後の列はファイルごとに 4 × ceil(bytes / 3) とし、目録だけは生のまま足した値。HTML の構文、データ URI、読み込み・描画コードは含めていない。72c の 15 MB 制限には `--compact` を推奨。既定も軽量版。通常版（--full）と同じ画像寸法で AC 量子化を少し強める。実際のページ増分は組み込んだ側で要確認。

## 再生成

リポジトリ直下で実行する。道具を移動した場合は先頭のスクリプトの位置だけを変える。2 引数は元の 17 フォルダーの親と専用の出力先。新しいライブラリ、通信、ビルド処理は不要。

```text
python -I -B tools/scan-pack.py INPUT OUTPUT
python -I -B tools/scan-pack.py INPUT OUTPUT --full --no-shots
```

- 確認環境は Python 3.12、Pillow 12.2、NumPy 2.4、SciPy 1.17、Node 24、three 0.180、esbuild 0.25。JPEG・WebP のエンコーダーが変わると容量や数値も変わり得る。上限と端の検査で停止する。
- 既存の node_modules はカレントディレクトリから探す。他の配置では `--modules` を指定。写真と OBJ はデータとしてのみ開く。OBJ の mtl やその参照はたどらない。入力側のスクリプトやアーカイブは開かない。生成物の中間ファイルは出力先の work/ に置く。
- 既定では生成後、インストール済み Chrome または Edge でローカル HTML を開いて 1920 × 1080 の 6 枚を保存する。必要なら環境変数 CHROME で実行ファイルを指定。各撮影は 58 秒で打ち切る。ブラウザーが使えないときは `--no-shots` で HTML まで、あとから同じ 2 引数と `--shots-only` で撮影だけを行える。
- [preview.html](preview.html) はファイルから直接開く。各タブで 12° と 40° を切り替え、ドラッグで回転、ホイールで拡大。月の石は試料の行をクリックし、比較画面でクリックして段を切り替える。比較では長辺を同じ長さにそろえ、元写真にも同じ明暗補正を適用。太陽は平行光 1 灯で、床からの拡散反射と映り込みを面の向きから近似する。実機の照明やレンズ処理を忠実に再現する試験ではない。
- [材質](preview-materials.png) ・ [箔](preview-foil.png) ・ [塗装](preview-paint.png) ・ [布](preview-cloth.png) ・ [石](preview-rocks.png) ・ [原形と 12,000 面](preview-rock-near.png)
- 箔は 80〜150 mm 程度の大きなたるみを形状で作り、20〜40 mm 程度の細かい折れを法線で加える。1 m 板は細部のみの比較。塗装は銅色、箔は金と銀、布は象牙色を見本として設定した。元画像の色を再現した見本とは限らない。[二方向を混ぜる GLSL 例](blend.glsl.md) を参照。
"""
    decode=f"""## 石のバイナリを読む

各列は「位置数 → 描画頂点数 / bytes」。座標は OBJ と同じ右手系。物体の X、Y、Z 順。

|試料|元の寸法 mm|12,000 面|2,000 面|300 面|
|---|---|---:|---:|---:|
{chr(10).join(rows)}

ファイルはヘッダーなし、リトルエンディアンの符号なし 16 ビット整数。rocks.json の各 lods 要素にある vertices を V、uvVertices を U、faces を F とする。UV で分かれた頂点は位置番号に戻せる。

|先頭 byte|要素数|内容|
|---:|---:|---|
|0|3V|xyz。位置 m = minM + spanM × 値 / 65535|
|6V|U−V|追加の描画頂点が参照する位置番号|
|6V + 2(U−V)|2U|uv。値 / 65535|
|6V + 2(U−V) + 4U|3F|描画頂点の番号、0 始まり|

先頭 V 点には位置番号をそのまま使う。追加点 j ≥ V の位置は追加配列の j−V。閉じた形を検査する時はこの対応で元の位置番号へ戻す。OBJ 比較用の 32 ビット索引は HTML 内だけにあり、4 byte 境界にそろえた。3 段とも法線は物の座標系で共有。遠距離はミップマップを使い、投影サイズが小さいときだけ 300 面を選ぶ。"""
    credit="""## 出典

材質は ambientCG の CC0 1.0。素材ごとの作者ページは上表参照。石は [NASA Astromaterials 3D](https://ares.jsc.nasa.gov/astromaterials3d/) 公有の Apollo 16 試料 60019-4、60025-241、60639-0、65035-0、67016-2 の Web Resolution Coordinate Registered モデルと写真。ここでの簡略化、色補正、材質・照明の選択は本作業による。NASA の推奨や監修を意味しない。

[NASA 指定の表記](https://ares.jsc.nasa.gov/astromaterials3d/faqs.htm)

Apollo Lunar Sample Credit: NASA/These 3D reconstructed image data were produced at the Lunar Sample Laboratory Facility for Astromaterials 3D in NASA’s Acquisition & Curation Office and were funded by NASA Planetary Data Archiving, Restoration, and Tools Program, Proposal No.: 15-PDART15_2-0041."""
    sections=[header]+[(out/(name+'-report.md')).read_text(encoding='utf8') for name in ('materials','geometry','bake')]+[decode,placement_report(),REVIEW,credit]
    (out/'REPORT.md').write_text('\n\n'.join(x.strip() for x in sections)+'\n',encoding='utf8')
    print(table,flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--modules',type=Path,default=Path('node_modules'))
    variant=parser.add_mutually_exclusive_group()
    variant.add_argument('--compact',dest='compact',action='store_true',help='smaller JPEGs for inline data (default)')
    variant.add_argument('--full',dest='compact',action='store_false',help='less quantization for standalone use')
    parser.set_defaults(compact=True)
    parser.add_argument('--cpu-proofs',action='store_true',help='also render two independent CPU reference comparisons')
    group=parser.add_mutually_exclusive_group()
    group.add_argument('--no-shots',action='store_true')
    group.add_argument('--shots-only',action='store_true')
    args=parser.parse_args()
    src,out=args.source.resolve(),args.output.resolve()
    if src==out or out.is_relative_to(src):
        parser.error('choose a separate output directory')
    work=out/'work'
    work.mkdir(exist_ok=True,parents=True)
    if not args.shots_only:
        check_manual()
        check_geometry()
        _mat_tests()
        _rb_checks()
        pack_materials(src,out,args.compact)
        for key in ROCK_IDS:
            original(src,work,key)
            geometry(work,key)
            bake(src,out,key)
        geometry_report(out)
        bake_report(out)
        pack_rocks(out)
        (out/'blend.glsl.md').write_text(BLEND,encoding='utf8')
        report(out,args.compact)
        make_preview(out,args.modules.resolve())
    if args.cpu_proofs: rock_proofs(out)
    if not args.no_shots:
        capture(out,DEFAULT_VIEWS)

if __name__=='__main__':
    main()
