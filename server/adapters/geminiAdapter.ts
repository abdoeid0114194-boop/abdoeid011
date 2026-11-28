import { GoogleGenAI, Type } from '@google/genai';

export const GEMINI_PRIMARY_TEXT_MODEL = 'gemini-4-hydrogen';
export const GEMINI_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
export const GEMINI_SINGLE_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
export const GEMINI_DUAL_TTS_MODEL = 'gemini-3.8-flash-tts';

export function resolveGeminiApiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '').trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY' || raw === 'YOUR_API_KEY') {
    return null;
  }
  return raw;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const GEMINI_FALLBACK_TEXT_MODEL = 'gemini-3.1-flash-lite';

export function isNonRetryableAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('GEMINI_API_KEY_MISSING') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('UNAUTHENTICATED') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API key not valid') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED')
  );
}

export function isFallbackEligibleError(err: unknown): boolean {
  if (isNonRetryableAuthError(err)) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('EMPTY_MODEL_RESPONSE')
  );
}

function isDailyQuotaExhausted(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('PerDay') || msg.includes('requests per day');
}

export async function withGeminiRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (isNonRetryableAuthError(err) || isDailyQuotaExhausted(err)) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

export async function geminiGenerateText(params: {
  prompt: string;
  systemInstruction: string;
  model?: string;
}): Promise<{ text: string; model: string }> {
  const model = params.model || GEMINI_PRIMARY_TEXT_MODEL;
  const ai = getGeminiClient();
  let usedModel = model;

  const callModel = async (targetModel: string): Promise<string> => {
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: targetModel,
        contents: params.prompt,
        config: { systemInstruction: params.systemInstruction },
      })
    );
    const t = response.text?.trim();
    if (!t) {
      throw new Error('EMPTY_MODEL_RESPONSE');
    }
    return t;
  };

  try {
    const text = await callModel(model);
    return { text, model: usedModel };
  } catch (err) {
    if (model === GEMINI_PRIMARY_TEXT_MODEL && isFallbackEligibleError(err)) {
      usedModel = GEMINI_FALLBACK_TEXT_MODEL;
      const text = await callModel(usedModel);
      return { text, model: usedModel };
    }
    throw err;
  }
}

export async function geminiGenerateJson<T>(params: {
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  model?: string;
}): Promise<{ data: T; model: string }> {
  const model = params.model || GEMINI_PRIMARY_TEXT_MODEL;
  const ai = getGeminiClient();
  let usedModel = model;

  const callModel = async (targetModel: string): Promise<T> => {
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: targetModel,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema as any,
        },
      })
    );
    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new Error('EMPTY_MODEL_RESPONSE');
    }
    return JSON.parse(rawText) as T;
  };

  try {
    const data = await callModel(model);
    return { data, model: usedModel };
  } catch (err) {
    if (model === GEMINI_PRIMARY_TEXT_MODEL && isFallbackEligibleError(err)) {
      usedModel = GEMINI_FALLBACK_TEXT_MODEL;
      const data = await callModel(usedModel);
      return { data, model: usedModel };
    }
    throw err;
  }
}

export async function geminiExtractPdfOcrPages(params: {
  pdfBuffer: Buffer;
  fileName: string;
  maxPagesHint?: number;
}): Promise<Array<{ pageNumber: number; text: string }>> {
  const ai = getGeminiClient();
  const base64Pdf = params.pdfBuffer.toString('base64');

  const runOcr = (targetModel: string) =>
    withGeminiRetry(() =>
      ai.models.generateContent({
        model: targetModel,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: base64Pdf,
                },
              },
              {
                text: `استخرج النص الكامل من هذا الملف (${params.fileName}) صفحة بصفحة باستخدام OCR الدقيق.
اشمل أي جداول بصيغة نصية واضحة واشرح بإيجاز أي رسوم توضيحية أو معادلات.
أرجع JSON array يحتوي على pageNumber و text لكل صفحة.`,
              },
            ],
          },
        ],
        config: {
          systemInstruction:
            'أنت محرك OCR تعليمي عالي الدقة. استخرج النص العربي والإنجليزي والمعادلات والجداول بدقة حسب رقم كل صفحة دون اختصار مخل.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                pageNumber: { type: Type.INTEGER },
                text: { type: Type.STRING },
              },
              required: ['pageNumber', 'text'],
            },
          },
        },
      })
    );

  let response;
  try {
    response = await runOcr(GEMINI_PRIMARY_TEXT_MODEL);
  } catch (err) {
    if (isFallbackEligibleError(err)) {
      response = await runOcr(GEMINI_FALLBACK_TEXT_MODEL);
    } else {
      throw err;
    }
  }

  const pages = JSON.parse((response.text ?? '[]').trim()) as Array<{ pageNumber: number; text: string }>;
  return pages
    .filter((p) => p && typeof p.text === 'string' && p.text.trim().length > 0)
    .map((p, idx) => ({
      pageNumber: Number(p.pageNumber) || idx + 1,
      text: p.text.trim(),
    }));
}

export async function geminiTranscribeSpeech(params: {
  audioBase64: string;
  mimeType: string;
}): Promise<{ transcript: string; model: string }> {
  const ai = getGeminiClient();
  const model = GEMINI_TRANSCRIBE_MODEL;
  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: params.mimeType || 'audio/webm',
                data: params.audioBase64,
              },
            },
            {
              text: 'حوّل هذا التسجيل الصوتي للطالب إلى نص عربي/إنجليزي دقيق وواضح بدون إضافات.',
            },
          ],
        },
      ],
    })
  );
  const transcript = response.text?.trim() || '';
  if (!transcript) {
    throw new Error('EMPTY_TRANSCRIPT');
  }
  return { transcript, model };
}

export async function geminiGenerateTtsAudio(params: {
  mode: 'single' | 'dual';
  text?: string;
  voiceName?: string;
  turns?: Array<{ speaker: string; text: string; voiceName: string; style: string }>;
}): Promise<{ base64Wav: string; modelUsed: string }> {
  const ai = getGeminiClient();
  const model = params.mode === 'dual' ? GEMINI_DUAL_TTS_MODEL : GEMINI_SINGLE_TTS_MODEL;

  if (params.mode === 'dual' && params.turns && params.turns.length >= 2) {
    const speakers = params.turns.slice(0, 2);
    const scriptParts = params.turns.map((t) => ({
      text: `${t.speaker}: ${t.text}`,
      speechMetadata: {
        speaker: t.speaker,
        style: t.style,
      },
    }));

    const uniqueSpeakers: Array<{ speaker: string; voiceName: string }> = [];
    for (const s of speakers) {
      if (!uniqueSpeakers.some((u) => u.speaker === s.speaker)) {
        uniqueSpeakers.push({ speaker: s.speaker, voiceName: s.voiceName });
      }
    }
    if (uniqueSpeakers.length < 2) {
      uniqueSpeakers.push({ speaker: 'TeacherB', voiceName: 'Kore' });
    }

    const response = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts: scriptParts }],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: uniqueSpeakers.slice(0, 2).map((u) => ({
              speaker: u.speaker,
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: u.voiceName },
              },
            })),
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error('EMPTY_TTS_AUDIO');
    return { base64Wav: base64Audio, modelUsed: model };
  }

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text || '',
            speechMetadata: { style: 'Clear, warm Arabic educational tutor' },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: params.voiceName || 'Puck' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error('EMPTY_TTS_AUDIO');
  return { base64Wav: base64Audio, modelUsed: model };
}
