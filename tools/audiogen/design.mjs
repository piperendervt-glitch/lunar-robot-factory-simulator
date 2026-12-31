// Voice design with ElevenLabs. The key is read from the user's DPAPI store in this process only; never printed.
//   node tools/audiogen/design.mjs design <spec.json>          -> previews (mp3) + ids in spec.out
//   node tools/audiogen/design.mjs save <generated_voice_id> <name> <description>   -> prints the new voice id
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
export function readKey() {
  const store = path.join(process.env.USERPROFILE, 'AppData', 'Local', 'Partwise3DStudio', 'N7', 'kinako.dpapi');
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
async function post(url, body) {
  const resp = await fetch(url, {method: 'POST', headers: {'xi-api-key': readKey(), 'content-type': 'application/json'}, redirect: 'error',
    body: JSON.stringify(body), signal: AbortSignal.timeout(300000)});
  let j = null; try { j = await resp.json(); } catch {}
  if (!resp.ok) {
    const d = j?.detail; const msg = typeof d === 'string' ? d : (d?.status || d?.code || '') + ' ' + (typeof d?.message === 'string' ? d.message.slice(0, 200) : JSON.stringify(d ?? '').slice(0, 300));
    console.error('HTTP ' + resp.status + ' ' + msg); process.exit(5);
  }
  return j;
}
if (import.meta.main) {
const [mode, ...rest] = process.argv.slice(2);
if (mode === 'design') {
  const spec = JSON.parse(fs.readFileSync(rest[0], 'utf8'));
  fs.mkdirSync(spec.out, {recursive: true});
  const found = [];
  for (const c of spec.candidates) {
    const j = await post('https://api.elevenlabs.io/v1/text-to-voice/design', {voice_description: c.description, text: spec.text, model_id: spec.model});
    (j.previews || []).forEach((p, n) => {
      const id = c.id + '-' + (n + 1);
      fs.writeFileSync(path.join(spec.out, id + '.mp3'), Buffer.from(p.audio_base_64, 'base64'));
      found.push({id, generated_voice_id: p.generated_voice_id, description: c.description, seconds: p.duration_secs ?? null});
      console.log(id + ' ' + p.generated_voice_id);
    });
  }
  fs.writeFileSync(path.join(spec.out, 'previews.json'), JSON.stringify(found, null, 1));
} else if (mode === 'save') {
  const j = await post('https://api.elevenlabs.io/v1/text-to-voice', {voice_name: rest[1], voice_description: rest[2], generated_voice_id: rest[0]});
  console.log('voice_id ' + j.voice_id);
} else { console.error('usage: design <spec.json> | save <generated_voice_id> <name> <description>'); process.exit(2); }
}
