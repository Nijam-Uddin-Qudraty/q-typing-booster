// Turns raw voice recordings into clear, deep, even clips for the app (needs ffmpeg).
// In:  voice-src/<lang>/<id>.(wav|mp3|m4a|ogg|flac)   Out: public/voice/<lang>/<id>.mp3
// Chain: remove rumble → reduce noise → slightly deeper pitch → warm low end + crisp presence →
// gentle compression → loudness −16 LUFS (same level for every clip) → trim silence at both ends.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const PITCH = Number(process.env.VOICE_PITCH ?? 0.94); // < 1 = deeper (0.94 ≈ one semitone down)
const RATE = 44100;
const filters = [
  'highpass=f=70',
  'afftdn=nf=-25',
  `asetrate=${RATE}*${PITCH},aresample=${RATE},atempo=${(1 / PITCH).toFixed(4)}`,
  'equalizer=f=120:t=q:w=1:g=3',
  'equalizer=f=300:t=q:w=1.2:g=-2',
  'equalizer=f=3500:t=q:w=1.5:g=3',
  'equalizer=f=9000:t=q:w=2:g=1.5',
  'acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2',
  'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08',
  'areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse',
  'loudnorm=I=-16:TP=-1.5:LRA=7',
].join(',');

let done = 0;
for (const lang of ['en', 'bn']) {
  const src = join('voice-src', lang);
  if (!existsSync(src)) continue;
  const out = join('public', 'voice', lang);
  mkdirSync(out, { recursive: true });
  for (const file of readdirSync(src)) {
    if (!/\.(wav|mp3|m4a|ogg|flac)$/i.test(file)) continue;
    const id = basename(file, extname(file));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(src, file), '-af', filters, '-ac', '1', '-ar', String(RATE), '-b:a', '96k', join(out, `${id}.mp3`)], { stdio: 'inherit' });
    done++;
  }
}
console.log(`${done} clips → public/voice/`);
