// Generates voice, sound effects and music with ElevenLabs from a manifest.
// The API key is read from the user's DPAPI store inside this process only.
// It is never printed, logged, written to disk or passed as an argument.
//
//   node tools/audiogen/eleven.mjs manifest.json [--dry] [--only id,id]
//
// manifest: { "out": "src/audio", "items": [
//   { "id": "op-01", "kind": "voice", "text": "…", "voice": "<voice id>", "model": "eleven_v4", "language": "ja" },
//   { "id": "sfx-relay", "kind": "sfx", "text": "…", "seconds": 1.5, "loop": false, "influence": 0.4 },
//   { "id": "bgm-day", "kind": "music", "text": "…", "seconds": 90 } ] }
//
// Finished files are reused. Every call is appended to tools/audiogen/ledger.jsonl.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const args = process.argv.slice(2);
const file = args.find(a => !a.startsWith('--'));
if (!file) { console.error('usage: node tools/audiogen/eleven.mjs manifest.json [--dry] [--only id,id]'); process.exit(2); }
const dry = args.includes('--dry');
const onlyAt = args.indexOf('--only');
const only = onlyAt >= 0 ? new Set(args[onlyAt + 1].split(',')) : null;
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
const outDir = manifest.out;
const ledger = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'ledger.jsonl');

function request(item) {
  if (item.kind === 'voice') {
    return {
      url: 'https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(item.voice) + '?output_format=mp3_44100_128',
      body: {text: item.text, model_id: item.model, language_code: item.language, ...(item.settings ? {voice_settings: item.settings} : {})},
    };
  }
  if (item.kind === 'sfx') {
    return {
      url: 'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128',
      body: {text: item.text, duration_seconds: item.seconds, loop: !!item.loop, prompt_influence: item.influence ?? 0.3, ...(item.model ? {model_id: item.model} : {})},
    };
  }
  if (item.kind === 'music') {
    return {
      url: 'https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128',
      body: {prompt: item.text, music_length_ms: Math.round(item.seconds * 1000), force_instrumental: true, ...(item.model ? {model_id: item.model} : {})},
    };
  }
  throw Error('unknown kind ' + item.kind);
}

const items = manifest.items.filter(i => !only || only.has(i.id)).map(item => {
  const r = request(item);
  const body = JSON.stringify(r.body);
  const uid = createHash('sha256').update(r.url + body).digest('hex').slice(0, 10);
  return {...item, url: r.url, body, target: path.join(outDir, item.id + '.mp3'), stamp: path.join(outDir, '.' + item.id + '.' + uid)};
});
const todo = items.filter(i => !(fs.existsSync(i.target) && fs.existsSync(i.stamp)));
const chars = todo.reduce((n, i) => n + i.text.length, 0);
console.log('items ' + items.length + ', to generate ' + todo.length + ' (' + todo.filter(i => i.kind === 'voice').length + ' voice, ' +
  todo.filter(i => i.kind === 'sfx').length + ' sfx, ' + todo.filter(i => i.kind === 'music').length + ' music), ' + chars + ' prompt characters');
if (dry || !todo.length) process.exit(0);

function readKey() {
  const store = path.join(process.env.USERPROFILE, 'AppData', 'Local', 'Partwise3DStudio', 'N7', 'kinako.dpapi');
  if (!fs.existsSync(store)) { console.error('No registered ElevenLabs key was found.'); process.exit(3); }
  const cmd = "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $v=[Console]::In.ReadToEnd(); " +
    "$scope=[System.Security.Cryptography.DataProtectionScope]::CurrentUser; $context=[Text.Encoding]::UTF8.GetBytes('Partwise3DStudio/N7/Kinako'); " +
    "[Console]::Out.Write([Text.Encoding]::UTF8.GetString([System.Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($v),$context,$scope)))";
  const shell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  try {
    const key = execFileSync(shell, ['-NoProfile', '-NoLogo', '-NonInteractive', '-Command', cmd],
      {input: fs.readFileSync(store, 'ascii'), encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, timeout: 20000}).trim();
    if (!/^[A-Za-z0-9._\-]{16,256}$/.test(key)) throw Error();
    return key;
  } catch { console.error('The registered key could not be read.'); process.exit(3); }
}

const key = readKey();
fs.mkdirSync(outDir, {recursive: true});
let failed = 0;
for (const item of todo) {
  let status = 0, code = '', bytes = 0;
  try {
    const resp = await fetch(item.url, {method: 'POST', headers: {'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg'},
      redirect: 'error', body: item.body, signal: AbortSignal.timeout(300000)});
    status = resp.status;
    if (resp.ok) {
      const data = Buffer.from(await resp.arrayBuffer());
      bytes = data.length;
      if (bytes < 800) throw Error('short');
      for (const old of fs.readdirSync(outDir)) if (old.startsWith('.' + item.id + '.')) fs.rmSync(path.join(outDir, old));
      fs.writeFileSync(item.target, data);
      fs.writeFileSync(item.stamp, '');
    } else {
      try { const j = await resp.json(); const a = j?.detail?.status ?? j?.detail?.code; if (typeof a === 'string' && /^[\w-]{1,60}$/.test(a)) code = a; } catch {}
      failed++;
    }
  } catch (e) { failed++; code = code || 'network'; }
  fs.appendFileSync(ledger, JSON.stringify({t: new Date().toISOString(), id: item.id, kind: item.kind, characters: item.text.length,
    seconds: item.seconds ?? null, status, code, bytes}) + '\n');
  console.log(item.id + ' ' + item.kind + ' HTTP ' + status + (code ? ' ' + code : '') + ' ' + bytes + ' bytes');
  if (status === 401 || status === 403) { console.error('The key was refused for this kind of generation. Stopping.'); break; }
}
process.exit(failed ? 5 : 0);
