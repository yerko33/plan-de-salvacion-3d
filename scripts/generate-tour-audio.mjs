/**
 * Script opcional para pre-generar los archivos WAV de narración con la voz Puck (Gemini TTS)
 * y guardarlos en public/audio/tour/<id>.wav.
 *
 * Uso:
 *   GEMINI_API_KEY="tu_clave" node scripts/generate-tour-audio.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { STATIONS, TOUR_SEQUENCE } from '../src/data/planData.js';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Falta GEMINI_API_KEY en las variables de entorno.');
  process.exit(1);
}

const outDir = path.resolve('public/audio/tour');
fs.mkdirSync(outDir, { recursive: true });

for (const id of TOUR_SEQUENCE) {
  const st = STATIONS.find((s) => s.id === id);
  if (!st) continue;
  const text = st.narration || `${st.title}. ${st.subtitle}.`;

  console.log(`Generando narración Puck para "${st.title}"...`);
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

  const outFile = path.join(outDir, `${id}.wav`);
  fs.writeFileSync(outFile, Buffer.from(audioBase64, 'base64'));
  console.log(`Guardado: ${outFile}`);
}
