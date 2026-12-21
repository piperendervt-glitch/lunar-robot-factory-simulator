// Both maps use the same height scale for a given example. Keep each sample
// distinct so that a small rock lost to coarse sampling stays visible as such.
const colors = [[21, 43, 49], [62, 104, 104], [145, 151, 120], [221, 174, 97], [255, 242, 197]]

function drawHeights(canvas, values, low, high) {
  const n = canvas.width = canvas.height = Math.sqrt(values.length)
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(n, n)
  for (let i = 0; i < values.length; i++) {
    const p = (values[i] - low) / (high - low || 1) * (colors.length - 1)
    const j = Math.min(Math.floor(p), colors.length - 2)
    for (let c = 0; c < 3; c++) {
      image.data[4 * i + c] = colors[j][c] + (p - j) * (colors[j + 1][c] - colors[j][c])
    }
    image.data[4 * i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
}

export function terrainPanel(host, item, {truth, obs}, result, t) {
  host.classList.add('luna-terrain')
  const low = Math.min(...truth, ...obs), high = Math.max(...truth, ...obs)
  const cm = m => (m * 100).toFixed(1) + ' cm'
  const gradient = colors.map(rgb => 'rgb(' + rgb.join(',') + ')').join(',')
  const metric = (name, value, exceeds) =>
    `<div><span>${name}</span><b${exceeds ? ' class="lu-over"' : ''}>${exceeds ? '▲ ' : ''}${value}</b></div>`
  const map = (name, n, {angle, rough}) =>
    `<figure>
      <figcaption>${name} · ${n} × ${n}</figcaption>
      <canvas role="img" aria-label="${name} ${n} × ${n}"></canvas>
      ${metric(t('傾き', 'Slope'), angle.toFixed(2) + '°', angle >= 5)}
      ${metric(t('最大のずれ', 'Max deviation'), cm(rough), rough >= .3)}
    </figure>`
  // Use the source's unrounded reference metrics, not the 0.1 mm display grid.
  host.innerHTML = `
    <div class="lu-land-title"><span class="lu-tag">${t('計算結果', 'Calculated')}</span>
      <strong>${t('合成地形', 'Synthetic terrain')} · 10 × 10 m</strong></div>
    <div class="lu-land-pair">
      ${map(t('元地形', 'Ground truth'), 100, item)}
      ${map(t('観測', 'Observed'), 20, result)}
    </div>
    <div class="lu-land-scale">${t('高さ', 'Height')} ${cm(low)}
      <span style="background:linear-gradient(to right,${gradient})"></span>${cm(high)}</div>
    <div class="lu-land-rule"><span class="lu-tag lu-assume">${t('仮定', 'Assumed')}</span>
      <span><b class="lu-over">▲</b> ${t('傾き 5° 以上またはずれ 30 cm 以上で除外', 'Exclude if slope ≥ 5° or deviation ≥ 30 cm')}</span></div>`
  const [fine, coarse] = host.querySelectorAll('canvas')
  drawHeights(fine, truth, low, high)
  drawHeights(coarse, obs, low, high)
}
