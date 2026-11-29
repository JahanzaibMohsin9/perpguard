// Dev check: transcribe narration WAVs (16 kHz mono) to verify the TTS said exactly the script.
import { readFileSync } from 'node:fs';
import { loadWhisper, pcm16ToFloat32 } from '../src/voice.ts';
const model = await loadWhisper();
for (const f of process.argv.slice(2)) {
  const r = await model(pcm16ToFloat32(readFileSync(f).subarray(44)), { max_new_tokens: 200 } as Record<string, unknown>);
  console.log(`${f.split(/[\/]/).pop()}: ${(Array.isArray(r) ? r.map((x) => x.text).join(' ') : r.text).trim()}`);
}
