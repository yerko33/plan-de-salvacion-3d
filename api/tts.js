/**
 * Vercel Serverless Function para sintetizar narración del tour guiado
 * usando Gemini TTS (modelo gemini-3.8-flash-tts, voz Puck).
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      fallback: true,
      error: 'GEMINI_API_KEY not configured'
    });
  }

  const { text } = req.body || {};
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return res.status(400).json({ error: 'Missing text' });
  }

  try {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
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
                  text: text.trim().slice(0, 900),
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
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({
        fallback: true,
        error: `Gemini TTS error: ${errText.slice(0, 300)}`
      });
    }

    const data = await response.json();
    let audioBase64 = data?.output_audio?.data || null;

    if (!audioBase64 && Array.isArray(data?.steps)) {
      for (let i = data.steps.length - 1; i >= 0; i--) {
        const step = data.steps[i];
        if (step?.type === 'model_output' && Array.isArray(step.content)) {
          const audioPart = step.content.find((c) => c?.type === 'audio' && c?.data);
          if (audioPart) {
            audioBase64 = audioPart.data;
            break;
          }
        }
      }
    }

    if (!audioBase64) {
      return res.status(502).json({
        fallback: true,
        error: 'No audio returned by Gemini TTS'
      });
    }

    const wavBuffer = Buffer.from(audioBase64, 'base64');
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    return res.status(200).send(wavBuffer);
  } catch (err) {
    return res.status(500).json({
      fallback: true,
      error: err?.message || 'TTS synthesis failed'
    });
  }
}
