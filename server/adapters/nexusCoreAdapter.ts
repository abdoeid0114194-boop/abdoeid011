export function isAllowedNexusUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Block cloud metadata SSRF targets
    if (host === '169.254.169.254' || host === 'metadata.google.internal') {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export interface NexusHealthResult {
  status: 'connected' | 'offline';
  configuredUrl: string | null;
  message: string;
}

export async function probeNexusCoreHealth(): Promise<NexusHealthResult> {
  const nexusUrl = process.env.NEXUS_ENGINE_URL?.trim() || null;
  if (!nexusUrl) {
    return {
      status: 'offline',
      configuredUrl: null,
      message:
        'محرك NEXUS المحلي غير متصل (لم يتم ضبط NEXUS_ENGINE_URL في بيئة التشغيل — يتم التوجيه عبر NEXUS Multi-Model Router إلى خادم Gemini).',
    };
  }

  if (!isAllowedNexusUrl(nexusUrl)) {
    return {
      status: 'offline',
      configuredUrl: nexusUrl,
      message: 'عنوان NEXUS_ENGINE_URL غير صالح أمنيًا.',
    };
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1800);
    const headers: Record<string, string> = {};
    const apiKey = process.env.NEXUS_ENGINE_API_KEY?.trim();
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    const res = await fetch(`${nexusUrl.replace(/\/$/, '')}/health`, {
      signal: ctrl.signal,
      headers,
    });
    clearTimeout(timer);
    if (res.ok) {
      return {
        status: 'connected',
        configuredUrl: nexusUrl,
        message: 'متصل بمحرك NEXUS الأساسي بنجاح.',
      };
    }
    return {
      status: 'offline',
      configuredUrl: nexusUrl,
      message: `محرك NEXUS غير مستجيب (HTTP ${res.status}) — تم التحويل تلقائيًا إلى Gemini.`,
    };
  } catch {
    return {
      status: 'offline',
      configuredUrl: nexusUrl,
      message: 'تعذر الوصول إلى خادم NEXUS الخارجي؛ يتم استخدام موجه النماذج الخادمي.',
    };
  }
}

export async function tryNexusCoreText(params: {
  task: string;
  systemInstruction: string;
  prompt: string;
}): Promise<{ ok: true; text: string; model: string } | { ok: false; reason: string }> {
  const nexusUrl = process.env.NEXUS_ENGINE_URL?.trim();
  if (!nexusUrl) {
    return { ok: false, reason: 'NEXUS_ENGINE_URL_NOT_SET' };
  }
  if (!isAllowedNexusUrl(nexusUrl)) {
    return { ok: false, reason: 'NEXUS_ENGINE_URL_BLOCKED' };
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const apiKey = process.env.NEXUS_ENGINE_API_KEY?.trim();
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const res = await fetch(`${nexusUrl.replace(/\/$/, '')}/v1/generate`, {
      method: 'POST',
      signal: ctrl.signal,
      headers,
      body: JSON.stringify({
        task: params.task,
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
      }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { ok: false, reason: `NEXUS_HTTP_${res.status}` };
    }
    const data = (await res.json()) as { text?: string; model?: string };
    if (!data.text?.trim()) {
      return { ok: false, reason: 'NEXUS_EMPTY_RESPONSE' };
    }
    return { ok: true, text: data.text.trim(), model: data.model || 'nexus-core' };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'NEXUS_NETWORK_ERROR' };
  }
}
