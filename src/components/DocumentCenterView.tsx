import React, { useState } from 'react';
import { Upload, FileText, Trash2, GitFork, ClipboardCheck, Send, Volume2, RefreshCw, MessageSquare } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import type { AppLanguage, DocumentRecord } from '../types';

interface DocumentCenterViewProps {
  lang: AppLanguage;
  documents: DocumentRecord[];
  onDocumentsChange: (docs: DocumentRecord[]) => void;
  onGenerateMindMapFromDoc: (docId: string) => void;
  onGenerateExamFromDoc: (docId: string) => void;
  onExplainDocumentWithTutor: (docId: string) => void;
}

export const DocumentCenterView: React.FC<DocumentCenterViewProps> = ({
  lang,
  documents,
  onDocumentsChange,
  onGenerateMindMapFromDoc,
  onGenerateExamFromDoc,
  onExplainDocumentWithTutor,
}) => {
  const [selectedDocId, setSelectedDocId] = useState<string>(documents[0]?.id || '');
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [enableOcr, setEnableOcr] = useState(false);
  const [pageFrom, setPageFrom] = useState(1);
  const [pageTo, setPageTo] = useState(10);
  const [askPage, setAskPage] = useState('');
  const [askQuestion, setAskQuestion] = useState('');
  const [askAnswer, setAskAnswer] = useState<{ answer: string; citations: Array<{ sourceTitle: string; pageNumber?: number }> } | null>(null);
  const [asking, setAsking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDoc = documents.find((d) => d.id === selectedDocId) || documents[0] || null;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('pageFrom', String(pageFrom));
      form.append('pageTo', String(pageTo));
      form.append('enableOcr', String(enableOcr));
      const res = await apiFetch<{ document: DocumentRecord }>('/documents/upload', {
        method: 'POST',
        body: form,
      });
      onDocumentsChange([res.document, ...documents]);
      setSelectedDocId(res.document.id);
      setPageFrom(1);
      setPageTo(Math.min(res.document.pageCount, 10));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'فشل رفع الملف أو تحليله.', 'Failed to upload document.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleReanalyzeRange() {
    if (!selectedDoc) return;
    setError(null);
    setAnalyzing(true);
    try {
      const res = await apiFetch<{ analysis: DocumentRecord['analysis'] }>(`/documents/${selectedDoc.id}/analyze`, {
        method: 'POST',
        body: JSON.stringify({ pageFrom, pageTo }),
      });
      const updated = documents.map((d) =>
        d.id === selectedDoc.id ? { ...d, status: 'analyzed' as const, analysis: res.analysis } : d
      );
      onDocumentsChange(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر تحليل الصفحات المحددة.', 'Analysis failed.'));
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleAskDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoc || !askQuestion.trim()) return;
    setAsking(true);
    setError(null);
    try {
      const res = await apiFetch<{ answer: string; citations: Array<{ sourceTitle: string; pageNumber?: number }> }>(
        `/documents/${selectedDoc.id}/ask`,
        {
          method: 'POST',
          body: JSON.stringify({
            question: askQuestion.trim(),
            pageNumber: askPage ? Number(askPage) : undefined,
          }),
        }
      );
      setAskAnswer(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذرت الإجابة عن السؤال.', 'Question failed.'));
    } finally {
      setAsking(false);
    }
  }

  async function handleDeleteDoc(id: string) {
    try {
      await apiFetch(`/documents/${id}`, { method: 'DELETE' });
      const rest = documents.filter((d) => d.id !== id);
      onDocumentsChange(rest);
      if (selectedDocId === id) {
        setSelectedDocId(rest[0]?.id || '');
      }
    } catch {
      // ignore
    }
  }

  async function handleSpeakSummary() {
    if (!selectedDoc?.analysis?.summary) return;
    setSpeaking(true);
    try {
      const res = await apiFetch<{ base64Wav: string }>('/ai/tts', {
        method: 'POST',
        body: JSON.stringify({ mode: 'single', text: selectedDoc.analysis.summary.slice(0, 700), voiceName: 'Puck' }),
      });
      const audio = new Audio(`data:audio/wav;base64,${res.base64Wav}`);
      audio.onended = () => setSpeaking(false);
      await audio.play();
    } catch {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(selectedDoc.analysis.summary.slice(0, 700));
        u.lang = 'ar-EG';
        u.onend = () => setSpeaking(false);
        window.speechSynthesis.speak(u);
      } else {
        setSpeaking(false);
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t(lang, 'مركز رفع وتحليل ملفات PDF والمذكرات', 'PDF & Study Document Intelligence')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(
                lang,
                'يدعم ملفات PDF (النصية والمصورة عبر OCR) و TXT حتى 15 ميجابايت مع تحديد نطاق الصفحات.',
                'Supports text & scanned PDFs (via Gemini OCR) and TXT up to 15MB with page-range analysis.'
              )}
            </p>
            <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={enableOcr}
                onChange={(e) => setEnableOcr(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>{t(lang, 'تفعيل القراءة الضوئية OCR للجداول والصفحات المصورة (يعمل تلقائيًا للملفات المصورة)', 'Force multimodal OCR for scanned pages & tables (auto-enabled when sparse)')}</span>
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap">
            <Upload className="h-4 w-4" />
            <span>{uploading ? t(lang, 'جاري الرفع والتحليل...', 'Uploading...') : t(lang, 'رفع ملف PDF / TXT', 'Upload PDF / TXT')}</span>
            <input
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={handleFileUpload}
              disabled={uploading}
              className="sr-only"
            />
          </label>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Uploaded Files List */}
        <aside className="space-y-2.5 lg:col-span-4">
          <h3 className="font-display text-sm font-bold text-slate-700 dark:text-slate-300">
            {t(lang, `ملفاتك المرفوعة (${documents.length})`, `Uploaded Documents (${documents.length})`)}
          </h3>
          {documents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              {t(lang, 'لم ترفع أي ملف بعد. ارفع كتابًا أو ملخصًا للبدء.', 'No files uploaded yet.')}
            </div>
          ) : (
            <ul className="space-y-2">
              {documents.map((doc) => (
                <li
                  key={doc.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                    selectedDoc?.id === doc.id
                      ? 'border-blue-600 bg-blue-50/70 dark:border-sky-500 dark:bg-sky-950/40'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedDocId(doc.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-start"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-blue-700 dark:text-sky-400" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{doc.fileName}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {doc.pageCount} {t(lang, 'صفحة', 'pages')} · {(doc.fileSizeBytes / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${doc.fileName}`}
                    onClick={() => handleDeleteDoc(doc.id)}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* 10-Point Document Analysis Dashboard */}
        <section className="space-y-5 lg:col-span-8">
          {!selectedDoc ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              {t(lang, 'اختر ملفًا من القائمة أو ارفع ملفًا جديدًا لعرض التحليل الكامل.', 'Select or upload a file to view its 10-point analysis.')}
            </div>
          ) : (
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              {/* Header + Page Range Control */}
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedDoc.analysis?.status || selectedDoc.status} · <span className="tabular-nums">{selectedDoc.pageCount} {t(lang, 'صفحة', 'pages')}</span>
                    {(selectedDoc.ocrUsed || selectedDoc.analysis?.ocrUsed) ? ` · ${t(lang, 'قراءة ضوئية OCR', 'OCR Extracted')}` : ''}
                  </p>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">{selectedDoc.fileName}</h3>
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label htmlFor="pg-from" className="mb-1 block text-[11px] font-semibold text-slate-500">
                      {t(lang, 'من صفحة', 'From')}
                    </label>
                    <input
                      id="pg-from"
                      type="number"
                      min={1}
                      max={selectedDoc.pageCount}
                      value={pageFrom}
                      onChange={(e) => setPageFrom(Number(e.target.value))}
                      className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label htmlFor="pg-to" className="mb-1 block text-[11px] font-semibold text-slate-500">
                      {t(lang, 'إلى صفحة', 'To')}
                    </label>
                    <input
                      id="pg-to"
                      type="number"
                      min={1}
                      max={selectedDoc.pageCount}
                      value={pageTo}
                      onChange={(e) => setPageTo(Number(e.target.value))}
                      className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleReanalyzeRange}
                    disabled={analyzing}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{analyzing ? t(lang, 'جاري التحليل...', 'Analyzing...') : t(lang, 'تحليل النطاق', 'Analyze Pages')}</span>
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onExplainDocumentWithTutor(selectedDoc.id)}
                  className="flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>{t(lang, 'اشرح الملف بالمعلم الذكي', 'Explain with Tutor')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onGenerateMindMapFromDoc(selectedDoc.id)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
                >
                  <GitFork className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                  <span>{t(lang, 'أنشئ خريطة ذهنية', 'Create Mind Map')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onGenerateExamFromDoc(selectedDoc.id)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                  <span>{t(lang, 'أنشئ امتحانًا', 'Generate Exam')}</span>
                </button>
                {selectedDoc.analysis?.summary && (
                  <button
                    type="button"
                    onClick={handleSpeakSummary}
                    disabled={speaking}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                    <span>{speaking ? t(lang, 'جاري القراءة...', 'Speaking...') : t(lang, 'اشرح بالصوت', 'Audio Summary')}</span>
                  </button>
                )}
              </div>

              {selectedDoc.analysis ? (
                <div className="space-y-5">
                  {/* Metadata Grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                      <p className="text-[11px] text-slate-500">{t(lang, 'الموضوعات المكتشفة', 'Detected Subjects')}</p>
                      <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                        {selectedDoc.analysis.detectedSubjects.join(' · ') || '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                      <p className="text-[11px] text-slate-500">{t(lang, 'الدروس الموجودة', 'Lessons Found')}</p>
                      <p className="mt-1 text-xs font-bold text-slate-900 tabular-nums dark:text-white">
                        {selectedDoc.analysis.detectedLessons.length}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                      <p className="text-[11px] text-slate-500">{t(lang, 'نطاق الصفحات', 'Pages Analyzed')}</p>
                      <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                        {selectedDoc.analysis.analyzedPagesRange}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                      <p className="text-[11px] text-slate-500">{t(lang, 'مستوى الصعوبة', 'Difficulty')}</p>
                      <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                        {selectedDoc.analysis.difficultyLevel}
                      </p>
                    </div>
                  </div>

                  {/* Summary */}
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {t(lang, 'الملخص التنفيذي', 'Summary')}
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {selectedDoc.analysis.summary}
                    </p>
                  </div>

                  {/* Key Concepts & Lessons */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {t(lang, 'الدروس والعناوين', 'Detected Lessons')}
                      </h4>
                      <ul className="mt-2 list-disc space-y-1 ps-5 text-xs text-slate-700 dark:text-slate-300">
                        {selectedDoc.analysis.detectedLessons.map((l, i) => (
                          <li key={i}>{l}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {t(lang, 'أهم المفاهيم', 'Key Concepts')}
                      </h4>
                      <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {selectedDoc.analysis.keyConcepts.join(' · ')}
                      </p>
                    </div>
                  </div>

                  {/* Definitions & Laws with Page Citations */}
                  {selectedDoc.analysis.definitionsAndLaws.length > 0 && (
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {t(lang, 'التعريفات والقوانين المستخرجة', 'Extracted Definitions & Laws')}
                      </h4>
                      <ul className="mt-2 space-y-2">
                        {selectedDoc.analysis.definitionsAndLaws.map((dl, idx) => (
                          <li key={idx} className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
                            <span className="font-bold text-slate-900 dark:text-white">{dl.title}</span>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span className="text-blue-700 tabular-nums dark:text-sky-400">ص {dl.page}</span>
                            <p className="mt-1 text-slate-600 dark:text-slate-300">{dl.text}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Extracted Questions */}
                  {selectedDoc.analysis.extractedQuestions.length > 0 && (
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {t(lang, 'الأسئلة المستخرجة من الملف', 'Extracted Questions')}
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                        {selectedDoc.analysis.extractedQuestions.map((q, idx) => (
                          <li key={idx} className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 p-2.5 dark:border-slate-800">
                            <span>{q.question}</span>
                            <span className="shrink-0 text-slate-500 tabular-nums">ص {q.page}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  {t(lang, 'تم استخراج النص وحفظه. اضغط على "تحليل النطاق" لتوليد التحليل الذكي.', 'Text extracted. Click Analyze Pages to run AI analysis.')}
                </p>
              )}

              {/* Ask About Specific Page */}
              <form onSubmit={handleAskDocument} className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'اسأل عن أي صفحة داخل الملف', 'Ask About Any Page')}
                </h4>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="number"
                    min={1}
                    max={selectedDoc.pageCount}
                    value={askPage}
                    onChange={(e) => setAskPage(e.target.value)}
                    placeholder={t(lang, 'رقم الصفحة (اختياري)', 'Page #')}
                    className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={askQuestion}
                    onChange={(e) => setAskQuestion(e.target.value)}
                    placeholder={t(lang, 'اسأل عن فقرة أو مسألة في هذا الملف...', 'Ask a question about this document...')}
                    className="min-w-52 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    disabled={asking || !askQuestion.trim()}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{asking ? t(lang, 'جاري البحث...', 'Searching...') : t(lang, 'اسأل', 'Ask')}</span>
                  </button>
                </div>
                {askAnswer && (
                  <div className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-800 dark:bg-slate-800/60 dark:text-slate-100">
                    <p className="whitespace-pre-wrap">{askAnswer.answer}</p>
                    {askAnswer.citations.length > 0 && (
                      <p className="mt-2 text-[11px] text-slate-500">
                        {t(lang, 'المراجع:', 'Citations:')}{' '}
                        {askAnswer.citations.map((c) => `ص ${c.pageNumber ?? '?'}`).join(' · ')}
                      </p>
                    )}
                  </div>
                )}
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
