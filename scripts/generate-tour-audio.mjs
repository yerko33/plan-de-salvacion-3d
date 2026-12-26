/**
 * Script opcional para pre-generar los archivos WAV de narración con la voz Puck (Gemini TTS)
 * y guardarlos en public/audio/tour/<id>.wav.
 *
 * Uso:
 *   GEMINI_API_KEY="tu_clave" node scripts/generate-tour-audio.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATIONS, TOUR_SEQUENCE } from '../src/data/planData.js';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Falta GEMINI_API_KEY en las variables de entorno.');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../public/audio/tour');
fs.mkdirSync(outDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const id of TOUR_SEQUENCE) {
  const st = STATIONS.find((s) => s.id === id);
  if (!st) continue;
  const outFile = path.join(outDir, `${id}.wav`);
  if (fs.existsSync(outFile)) {
    console.log(`Ya existe, omitiendo: ${outFile}`);
    continue;
  }
  const text = st.narration || `${st.title}. ${st.subtitle}.`;

  let done = false;
  for (let attempt = 1; attempt <= 4 && !done; attempt++) {
    console.log(`Generando narración Puck para "${st.title}" (intento ${attempt})...`);
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gemini-3.8-flash-tts',
        input: [
          {
            type: 'user_input',
            content: [
              {
                type: 'text',
                text,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: 'warm, clear, reverent Spanish documentary narrator'
                  }
                ]
              }
            ]
          }
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice: 'Puck' }]
        }
      })
    });

    if (res.status === 429) {
      console.log('Límite de frecuencia alcanzado, esperando 22s...');
      await sleep(22000);
      continue;
    }

    if (!res.ok) {
      console.error(`Error en ${id}:`, await res.text());
      process.exit(1);
    }

    const data = await res.json();
    let audioBase64 = data?.output_audio?.data || null;
    if (!audioBase64 && Array.isArray(data?.steps)) {
      for (let i = data.steps.length - 1; i >= 0; i--) {
        const part = data.steps[i]?.content?.find((c) => c?.type === 'audio' && c?.data);
        if (part) {
          audioBase64 = part.data;
          break;
        }
      }
    }

    if (!audioBase64) {
      console.error(`Sin audio para ${id}`);
      process.exit(1);
    }

    fs.writeFileSync(outFile, Buffer.from(audioBase64, 'base64'));
    console.log(`Guardado: ${outFile}`);
    done = true;
    await sleep(21000);
  }
}
