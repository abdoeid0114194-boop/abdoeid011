import React, { useEffect, useRef, useState } from 'react';
import { Send, Trash2, Volume2, RefreshCw, HeartHandshake, Target, Image as ImageIcon, BookOpen } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { EXPLANATION_MODES, t } from '../lib/i18n';
import { buildVisualExplanationSpec } from '../utils/visualExplainerEngine';
import { VisualExplanationCard } from './VisualExplanationCard';
import type {
  AppLanguage,
  DocumentRecord,
  ExplanationMode,
  GroundedCitation,
  LessonSummary,
  TutorMessage,
  VisualAidSpec,
} from '../types';

interface SmartTutorViewProps {
  lang: AppLanguage;
  lessons: LessonSummary[];
  documents?: DocumentRecord[];
  initialLessonId?: string | null;
  initialDocumentId?: string | null;
  onOpenCoach?: () => void;
  onOpenGoals?: () => void;
}

interface LocalTutorMessage extends TutorMessage {
  pending?: boolean;
  failed?: boolean;
}

export const SmartTutorView: React.FC<SmartTutorViewProps> = ({
  lang,
  lessons,
  documents = [],
  initialLessonId,
  initialDocumentId,
  onOpenCoach,
  onOpenGoals,
}) => {
  const [messages, setMessages] = useState<LocalTutorMessage[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(initialLessonId || '');
  const [selectedDocId, setSelectedDocId] = useState<string>(initialDocumentId || '');
  const [mode, setMode] = useState<ExplanationMode>('egyptian');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showVisualCards, setShowVisualCards] = useState(true);
  const [lastQueryForFallback, setLastQueryForFallback] = useState('');
  const [loadingLocalExplain, setLoadingLocalExplain] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialLessonId) {
      setSelectedLessonId(initialLessonId);
      setSelectedDocId('');
    }
  }, [initialLessonId]);

  useEffect(() => {
    if (initialDocumentId) {
      setSelectedDocId(initialDocumentId);
      setSelectedLessonId('');
    }
  }, [initialDocumentId]);

  useEffect(() => {
    apiFetch<{ messages: TutorMessage[] }>('/ai/conversations')
      .then((res) => setMessages(Array.isArray(res?.messages) ? res.messages.filter(Boolean) : []))
      .catch(() => {});
  }, []);

  async function submitQuestion(rawQuestion: string, retryTempId?: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;

    const tempId = retryTempId || `pending_${Date.now()}`;
    setError(null);
    setLoading(true);

    if (retryTempId) {
      setMessages((prev) =>
        prev.map((m) => (m.id === retryTempId ? { ...m, pending: true, failed: false } : m))
      );
    } else {
      const optimisticUserMsg: LocalTutorMessage = {
        id: tempId,
        role: 'user',
        content: trimmed,
        mode,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);
    }

    try {
      const res = await apiFetch<{
        userMessage: TutorMessage;
        assistantMessage: TutorMessage;
      }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          question: trimmed,
          mode,
          language: lang,
          lessonId: selectedLessonId || undefined,
          documentId: selectedDocId || undefined,
        }),
      });

      if (!res?.userMessage || !res?.assistantMessage) {
        throw new ApiError(
          t(lang, 'استجابة الشات غير مكتملة من الخادم. لم يتم حفظ الرد.', 'Incomplete response from chat server.'),
          502,
          'INCOMPLETE_CHAT_RESPONSE'
        );
      }

      setMessages((prev) => {
        const cleaned = prev.filter((m) => m.id !== tempId);
        return [...cleaned, res.userMessage, res.assistantMessage];
      });
      if (!retryTempId) {
        setInput('');
      }
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } catch (err) {
      setLastQueryForFallback(trimmed);
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m))
      );
      setError(
        err instanceof ApiError
          ? err.message
          : t(lang, 'تعذر الحصول على رد من المعلم الذكي.', 'Failed to get tutor reply.')
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLocalCurriculumExplain(explicitQuery?: string) {
    const q = (explicitQuery || lastQueryForFallback || input).trim();
    if (!q && !selectedLessonId && !selectedDocId) return;
    setLoadingLocalExplain(true);
    try {
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (selectedLessonId) qs.set('lessonId', selectedLessonId);
      if (selectedDocId) qs.set('documentId', selectedDocId);

      const res = await apiFetch<{
        isAiGenerated: false;
        found: boolean;
        disclaimer: string;
        matchedLessonTitle?: string;
        subjectName?: string;
        explanationText: string;
        citations: GroundedCitation[];
        visualAid: VisualAidSpec;
      }>(`/curriculum/search-explain?${qs.toString()}`);

      const localMsg: LocalTutorMessage = {
        id: `local_${Date.now()}`,
        role: 'assistant',
        content: `${res.explanationText}\n\nℹ️ ${res.disclaimer}`,
        citations: res.citations,
        visualAid: res.visualAid,
        isLocalFallback: true,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, localMsg]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } catch {
      // ignore fallback search failure
    } finally {
      setLoadingLocalExplain(false);
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    submitQuestion(input);
  }

  async function handleClearHistory() {
    try {
      await apiFetch('/ai/conversations', { method: 'DELETE' });
      setMessages([]);
      setError(null);
    } catch {
      // ignore
    }
  }

  async function handleSpeak(msg: TutorMessage) {
    setSpeakingId(msg.id);
    try {
      const res = await apiFetch<{ base64Wav: string }>('/ai/tts', {
        method: 'POST',
        body: JSON.stringify({ mode: 'single', text: msg.content.slice(0, 700), voiceName: 'Puck' }),
      });
      const audio = new Audio(`data:audio/wav;base64,${res.base64Wav}`);
      audio.onended = () => setSpeakingId(null);
      await audio.play();
    } catch {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance((msg.content || '').slice(0, 700));
          utter.lang = lang === 'en' ? 'en-US' : 'ar-EG';
          utter.onend = () => setSpeakingId(null);
          utter.onerror = () => setSpeakingId(null);
          window.speechSynthesis.speak(utter);
        } catch {
          setSpeakingId(null);
        }
      } else {
        setSpeakingId(null);
      }
    }
  }

  return (
    <div className="flex min-h-[480px] h-[calc(100dvh-9rem)] flex-col gap-4">
      {/* Configuration Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50/70 via-white to-indigo-50/70 p-4 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="tutor-lesson" className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t(lang, 'مرجع الدرس (اختياري)', 'Lesson Context (Optional)')}
            </label>
            <select
              id="tutor-lesson"
              value={selectedLessonId}
              onChange={(e) => {
                setSelectedLessonId(e.target.value);
                if (e.target.value) setSelectedDocId('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">{t(lang, 'بحث تلقائي في كل المناهج والملفات', 'Auto-search all grounded sources')}</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === 'en' ? l.titleEn : l.titleAr}
                </option>
              ))}
            </select>
          </div>

          {documents.length > 0 && (
            <div>
              <label htmlFor="tutor-doc" className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {t(lang, 'مرجع PDF مرفوع', 'Uploaded PDF Context')}
              </label>
              <select
                id="tutor-doc"
                value={selectedDocId}
                onChange={(e) => {
                  setSelectedDocId(e.target.value);
                  if (e.target.value) setSelectedLessonId('');
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="">{t(lang, '— بدون تحديد ملف —', '— Any PDF —')}</option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fileName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="tutor-mode" className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t(lang, 'أسلوب الشرح', 'Explanation Style')}
            </label>
            <select
              id="tutor-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as ExplanationMode)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {EXPLANATION_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {lang === 'en' ? m.en : m.ar}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowVisualCards((v) => !v)}
            aria-pressed={showVisualCards}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              showVisualCards
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{t(lang, 'شرح بالصور والرسوم', 'Visual Illustrations')}</span>
          </button>
          {onOpenGoals && (
            <button
              type="button"
              onClick={onOpenGoals}
              className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 whitespace-nowrap dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
            >
              <Target className="h-3.5 w-3.5" />
              <span>{t(lang, 'أهداف الدرس والتسميع', 'Lesson Goals')}</span>
            </button>
          )}
          {onOpenCoach && (
            <button
              type="button"
              onClick={onOpenCoach}
              className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 whitespace-nowrap dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
            >
              <HeartHandshake className="h-3.5 w-3.5" />
              <span>{t(lang, 'مساعد المذاكرة', 'Study Coach')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleClearHistory}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t(lang, 'مسح السجل (الخصوصية)', 'Clear Chat History')}</span>
          </button>
        </div>
      </section>

      {/* Messages Stream */}
      <section className="min-h-0 flex-1 space-y-4 overflow-y-auto rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/85 via-indigo-50/55 to-teal-50/80 p-5 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="relative mb-3 overflow-hidden rounded-2xl border border-amber-200/80 bg-white/90 shadow-sm dark:border-slate-700 dark:bg-slate-950">
              <img
                src="/src/assets/images/smart_tutor_welcome_art_1795884755965.jpg"
                alt={t(lang, 'مكتب المعلم الذكي المضيء للعلوم', 'Colorful smart tutor study desk with glowing lamp and science prism')}
                className="h-36 w-56 object-cover sm:h-40 sm:w-64 animate-hero-breath"
              />
              <div className="pointer-events-none absolute start-2 top-2 animate-float-slow" aria-hidden="true">
                <svg className="h-8 w-8 drop-shadow" viewBox="0 0 36 36" fill="none">
                  <circle cx="18" cy="18" r="14" fill="#4F46E5" fillOpacity="0.9" />
                  <circle cx="18" cy="18" r="5" fill="#FDE047" />
                </svg>
              </div>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t(lang, 'اسأل المعلم الذكي عن أي درس أو قانون', 'Ask the Smart Tutor anything')}
            </h2>
            <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
              {t(
                lang,
                'جرب: "اشرح لي درس الاتزان الكيميائي للصف الثالث الثانوي باللهجة المصرية" أو اختر أسلوب الشرح أعلاه.',
                'Try asking about Chemical Equilibrium or Newton’s Second Law in your preferred explanation mode.'
              )}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {[
                'اشرح لي درس الاتزان الكيميائي للصف الثالث الثانوي',
                'ما الفرق بين الدعامة الفسيولوجية والتركيبية؟',
                'اشرح قانون أوم للدوائر المغلقة بمثال عددي',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setInput(sample)}
                  className="rounded-xl border border-sky-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.filter(Boolean).map((msg, idx) => (
            <div
              key={msg.id || `msg_${idx}`}
              className={`flex flex-col ${msg.role === 'user' ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm'
                    : 'border border-teal-200/80 bg-white/90 text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100'
                }`}
              >
                {msg.role === 'assistant' && showVisualCards && (
                  <VisualExplanationCard
                    spec={
                      msg.visualAid ||
                      buildVisualExplanationSpec({
                        text: msg.content || '',
                        citations: msg.citations,
                        lessonTitle: lessons.find((l) => l.id === selectedLessonId)?.titleAr,
                      })
                    }
                    lang={lang}
                    isLocalFallback={msg.isLocalFallback}
                  />
                )}

                <div className="whitespace-pre-wrap">{msg.content || ''}</div>

                {msg.pending && (
                  <p className="mt-1.5 text-[11px] opacity-85">
                    {t(lang, 'جاري الإرسال للمعلم الذكي...', 'Sending to Smart Tutor...')}
                  </p>
                )}

                {msg.failed && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/25 pt-2 text-[11px]">
                    <span>{t(lang, 'تعذر إكمال رد الذكاء الاصطناعي — راجع التنبيه بالأسفل', 'AI reply failed — see alert below')}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleLocalCurriculumExplain(msg.content)}
                        disabled={loadingLocalExplain}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
                      >
                        <BookOpen className="h-3 w-3" />
                        <span>{t(lang, 'عرض الشرح المصوّر من المنهج (بدون AI)', 'Show Illustrated Lesson (No AI)')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => submitQuestion(msg.content, msg.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-white/20 px-2.5 py-1 font-bold hover:bg-white/30"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>{t(lang, 'إعادة الإرسال', 'Retry')}</span>
                      </button>
                    </div>
                  </div>
                )}

                {msg.role === 'assistant' && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <div className="flex flex-wrap items-center gap-2">
                      {Array.isArray(msg.citations) && msg.citations.length > 0 ? (
                        <span>
                          {t(lang, 'المصادر:', 'Sources:')}{' '}
                          {msg.citations.map((c) => `${c.sourceTitle}${c.pageNumber ? ` (ص ${c.pageNumber})` : ''}`).join(' · ')}
                        </span>
                      ) : (
                        <span>{t(lang, 'إجابة تعليمية عامة (لا يوجد نص كتاب مطابق)', 'General educational explanation')}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSpeak(msg)}
                      className="flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-sky-400"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>{speakingId === msg.id ? t(lang, 'جاري القراءة...', 'Speaking...') : t(lang, 'استمع', 'Listen')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex justify-end">
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-medium text-sky-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {t(lang, 'المعلم الذكي يراجع المصادر ويجهز الشرح...', 'Smart Tutor is retrieving grounded sources...')}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
        >
          <span className="flex-1">{error}</span>
          <button
            type="button"
            disabled={loadingLocalExplain}
            onClick={() => handleLocalCurriculumExplain()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 text-xs font-extrabold text-white shadow-xs hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>
              {loadingLocalExplain
                ? t(lang, 'جاري تجهيز الشرح المصوّر...', 'Loading illustrated guide...')
                : t(lang, 'عرض الشرح المصوّر الموثق من المنهج (بدون AI)', 'Show Illustrated Lesson From Curriculum (No AI)')}
            </span>
          </button>
        </div>
      )}

      {/* Input Composer */}
      <form onSubmit={handleSend} className="flex items-center gap-2">
        <label htmlFor="tutor-input" className="sr-only">
          {t(lang, 'اكتب سؤالك هنا', 'Type your question')}
        </label>
        <input
          id="tutor-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t(lang, 'اكتب سؤالك أو اسم الدرس... (مثال: اشرح لي الاتزان الكيميائي)', 'Ask a question or request a lesson explanation...')}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50 whitespace-nowrap"
        >
          <Send className="h-4 w-4" />
          <span>{t(lang, 'إرسال', 'Send')}</span>
        </button>
      </form>
    </div>
  );
};
