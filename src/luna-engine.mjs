// Luna60 — scalar Rayleigh–Sommerfeld point quadrature, on the trained 20 × 20 grid.
// Coordinates increase in row-major order. Distances are in mm except terrain in m.
// Adapted from the owner's engine.js. Only the standalone lab calls this loader.
import packed from './luna-data.mjs'

let loaded
export function loadLab() {
  return loaded ??= unpackLab()
}

async function unpackLab() {
  const binary = atob(packed)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i)
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const raw = new Uint8Array(await new Response(stream).arrayBuffer())
  const newline = raw.indexOf(10)
  const DB = JSON.parse(new TextDecoder().decode(raw.subarray(0, newline)))
  let pos = newline + 1
  function floats(count) {
    const block = new DataView(raw.buffer, pos, 4 * count)
    pos += 4 * count
    const out = new Float32Array(count)
    for (let i = 0; i < count; i++) out[i] = block.getFloat32(4 * i, true)
    return out
  }
  for (const item of DB.items) {
    item.h = raw.subarray(pos, pos + 20000)
    pos += 20000
    item.z = floats(400)
  }
  for (const model of Object.values(DB.models)) {
    model.phase = floats(1200)
    model.mask = raw.subarray(pos, pos + 1200)
    pos += 1200
  }
  if (pos !== raw.length) throw Error('Unexpected wave lab data size')
  return { DB, Sim: engine(DB) }
}

// Inverse of tools/luna-pack.mjs. Only unpack a display grid when it is viewed.
// The inference loop uses the original 400 observations without reading truth.
const terrainCache = new WeakMap()
function heights(item) {
  if (!terrainCache.has(item)) {
    const values = new Int32Array(10000)
    for (let i = 0; i < values.length; i++) {
      const v = item.h[i] | (item.h[i + 10000] << 8)
      values[i] = (v >>> 1) ^ -(v & 1)
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < values.length; i++) if (i % 100) values[i] += values[i - 1]
      for (let i = 100; i < values.length; i++) values[i] += values[i - 100]
    }
    terrainCache.set(item, { truth: Float32Array.from(values, h => h / 10000), obs: item.z })
  }
  return terrainCache.get(item)
}

function engine(DB) {
  const N = 20, M = N * N, S = 2 * N - 1, pitch = 2.5, tau = Math.PI * 2;
  const kernels = new Map();

  function complex() {
    return { re: new Float64Array(M), im: new Float64Array(M) };
  }

  function kernel(d, frequency) {
    const key = d + '/' + frequency;
    if (kernels.has(key)) return kernels.get(key);
    const kr = new Float64Array(S * S), ki = new Float64Array(S * S);
    const k = tau * frequency / 299.792458;
    for (let i = 0; i < S * S; ++i) {
      const x = i % S - (N - 1), y = (i / S | 0) - (N - 1);
      const r = Math.sqrt(d * d + pitch * pitch * (x * x + y * y));
      const c = Math.cos(k * r), s = Math.sin(k * r), a = pitch * pitch * d / (tau * r * r);
      kr[i] = a * (c / r + k * s);
      ki[i] = a * (s / r - k * c);
    }
    const entry = { kr, ki };
    if (kernels.size >= 64) kernels.delete(kernels.keys().next().value);
    kernels.set(key, entry);
    return entry;
  }

  // A slice is a diagnostic of the field. It never replaces the single propagation
  // across the whole interlayer gap, since resampling would add another aperture.
  function slice(field, distanceMm = 25, frequencyGHz = 60) {
    const d = Number(distanceMm), f = Number(frequencyGHz);
    if (!Number.isFinite(d) || d < pitch || !Number.isFinite(f) || f <= 0)
      throw new RangeError('A slice needs a distance ≥ 2.5 mm and a positive frequency.');
    const { kr, ki } = kernel(d, f), { re, im } = field, next = complex();
    for (let p = 0; p < M; ++p) {
      let sumR = 0, sumI = 0;
      let q = (N - 1 - (p / N | 0)) * S + N - 1 - p % N;
      for (let row = 0; row < M; row += N, q += S) {
        for (let x = 0; x < N; ++x) {
          const a = re[row + x], b = im[row + x], c = kr[q + x], s = ki[q + x];
          sumR += a * c - b * s;
          sumI += a * s + b * c;
        }
      }
      next.re[p] = sumR;
      next.im[p] = sumI;
    }
    return next;
  }

  // Synthetic electronic height-to-phase encoding, not a radar return.
  function encode(obs, boost, gain) {
    let mean = 0, ax = 0, ay = 0, den = 0;
    for (let i = 0; i < M; ++i) {
      const x = (i % N - 9.5) * .5, y = ((i / N | 0) - 9.5) * .5;
      mean += obs[i]; ax += x * obs[i]; ay += y * obs[i]; den += x * x;
    }
    mean /= M; ax /= den; ay /= den;
    const angle = Math.atan(Math.hypot(ax, ay)) * 360 / tau;
    const field = complex();
    let total = 0, rough = 0;
    for (let i = 0; i < M; ++i) {
      const x = (i % N - 9.5) * .5, y = ((i / N | 0) - 9.5) * .5;
      const dz = obs[i] - mean;
      const res = Math.abs(dz - ax * x - ay * y);
      rough = Math.max(rough, res);
      const amp = boost ? 1 + (res / .15) ** 3 : 1;
      total += amp * amp;
      field.re[i] = amp * Math.cos(3 * dz);
      field.im[i] = amp * Math.sin(3 * dz);
    }
    const scale = Math.sqrt(gain * M / total);
    for (let i = 0; i < M; ++i) {
      field.re[i] *= scale;
      field.im[i] *= scale;
    }
    return { input: field, angle, rough };
  }

  const wrapPhase = a => ((a % tau) + tau) % tau;

  // Return the unedited parameters. Sheets past the three trained sheets start blank.
  function original(model, layer, index) {
    if (typeof model === 'string') model = DB.models[model];
    if (!model) throw new RangeError('Unknown trained model');
    if (!Number.isInteger(layer) || layer < 0 || layer > 7 ||
        !Number.isInteger(index) || index < 0 || index >= M) throw new RangeError('Invalid cell');
    const j = layer * M + index;
    return { phase: wrapPhase(model.phase[j] ?? 0), mask: model.mask[j] ?? 0 };
  }

  function calc(item, model = 'boostsingle_11', options = {}) {
    if (typeof model === 'string') model = DB.models[model];
    if (!model) throw new RangeError('Unknown trained model');
    const { frequency = 60, gap = 25, gain = 1, enabled = [], edits = {},
            quant = 0, nonlinear = 1, count = 3, gaps = [] } = options;
    if (!Number.isInteger(count) || count < 1 || count > 8)
      throw new RangeError('Choose between 1 and 8 sheets.');
    if (!Number.isFinite(+gain) || gain <= 0) throw new RangeError('Input power must be positive.');
    const layers = [];
    const { input, angle, rough } = encode(item.z, options.boost ?? model.boost, +gain);
    let field = input;
    // gaps[0] is the input to first sheet interval, gaps[count] ends at the receiver.
    for (let l = 0; l < count; ++l) {
      field = slice(field, gaps?.[l] ?? gap, frequency);
      const on = enabled[l] !== false && enabled[l] !== 0;
      const phase = new Float64Array(M), mask = new Uint8Array(M), trans = new Float64Array(M);
      const { re, im } = field;
      for (let i = 0; i < M; ++i) {
        const edit = edits[l + ':' + i];
        const j = l * M + i;
        let a = on ? wrapPhase(edit?.phase ?? model.phase[j] ?? 0) : 0;
        if (quant > 0) a = (Math.round(a / tau * quant) % quant) * tau / quant;
        phase[i] = a;
        mask[i] = on && nonlinear && (edit?.mask ?? model.mask[j] ?? 0) ? 1 : 0;
        const r = re[i], b = im[i], I = r * r + b * b, q = I * I * I;
        trans[i] = on ? .95 - .90 * mask[i] * q / (q + .064) : 1;
        const amp = Math.sqrt(trans[i]), c = amp * Math.cos(a), s = amp * Math.sin(a);
        re[i] = r * c - b * s;
        im[i] = r * s + b * c;
      }
      layers.push({ ...field, phase, mask, trans });
    }
    const out = slice(field, gaps?.[count] ?? gap, frequency), power = [0, 0];
    for (let side = 0; side < 2; ++side) {
      for (let y = 7; y < 13; ++y) {
        for (let x = 2; x < 8; ++x) {
          const i = y * N + x + 10 * side;
          power[side] += out.re[i] ** 2 + out.im[i] ** 2;
        }
      }
      power[side] /= M * gain;
    }
    return { input, layers, out, power, angle, rough };
  }

  return Object.freeze({ heights, calc, slice, original });
}
