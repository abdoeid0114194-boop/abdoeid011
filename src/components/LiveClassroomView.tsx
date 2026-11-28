import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Mic,
  Square,
  Send,
  RotateCcw,
  Sparkles,
  Volume2,
  Save,
  Forward,
  History,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import type { AppLanguage, ClassroomTurn, LessonSummary, VoiceSessionRecord } from '../types';

interface LiveClassroomViewProps {
  lang: AppLanguage;
  lessons: LessonSummary[];
  initialLessonId?: string | null;
}

export const LiveClassroomView: React.FC<LiveClassroomViewProps> = ({
  lang,
  lessons,
  initialLessonId,
}) => {
  const [selectedLessonId, setSelectedLessonId] = useState(initialLessonId || 'les_chem_eq');
  const [customTopic, setCustomTopic] = useState('');
  const [durationMode, setDurationMode] = useState<'short' | 'medium' | 'deep'>('medium');
  const [speed, setSpeed] = useState(1);
  const [teacherAVoice, setTeacherAVoice] = useState('Puck');
  const [teacherBVoice, setTeacherBVoice] = useState('Kore');

  const [topicTitle, setTopicTitle] = useState('');
  const [turns, setTurns] = useState<ClassroomTurn[]>([]);
  const [activeTurnIdx, setActiveTurnIdx] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [continuing, setContinuing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSessions, setSavedSessions] = useState<VoiceSessionRecord[]>([]);
  const [activeSummary, setActiveSummary] = useState<string | null>(null);
  const [interruptInput, setInterruptInput] = useState('');
  const [recordingMic, setRecordingMic] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [audioBackendNote, setAudioBackendNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (initialLessonId) setSelectedLessonId(initialLessonId);
  }, [initialLessonId]);

  useEffect(() => {
    apiFetch<{ sessions: VoiceSessionRecord[] }>('/ai/classroom/sessions')
      .then((res) => setSavedSessions(Array.isArray(res?.sessions) ? res.sessions : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  function stopAudio() {
    isPlayingRef.current = false;
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function handleStartSession() {
    stopAudio();
    setError(null);
    setActiveSummary(null);
    setAudioBackendNote(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ topic: string; turns: ClassroomTurn[] }>('/ai/classroom/generate', {
        method: 'POST',
        body: JSON.stringify({
          lessonId: customTopic.trim() ? undefined : selectedLessonId,
          topic: customTopic.trim() || undefined,
          durationMode,
          teacherAName: 'أ. طارق',
          teacherBName: 'أ. سلمى',
        }),
      });
      setTopicTitle(res.topic);
      setTurns(res.turns);
      setActiveTurnIdx(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر بدء الحصة الصوتية.', 'Failed to generate classroom dialogue.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleContinueDialogue() {
    if (!topicTitle || continuing) return;
    stopAudio();
    setError(null);
    setContinuing(true);
    try {
      const res = await apiFetch<{ turns: ClassroomTurn[] }>('/ai/classroom/continue', {
        method: 'POST',
        body: JSON.stringify({
          topic: topicTitle,
          recentTurns: turns.slice(-6),
          teacherAName: 'أ. طارق',
          teacherBName: 'أ. سلمى',
        }),
      });
      const startIndex = turns.length;
      const merged = [...turns, ...res.turns];
      setTurns(merged);
      playTurnSequence(startIndex, merged);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر استكمال الحوار.', 'Failed to continue dialogue.'));
    } finally {
      setContinuing(false);
    }
  }

  async function handleSaveSession() {
    if (!topicTitle || turns.length === 0 || saving) return;
    setError(null);
    setSaving(true);
    try {
      const res = await apiFetch<{ session: VoiceSessionRecord }>('/ai/classroom/save', {
        method: 'POST',
        body: JSON.stringify({
          topic: topicTitle,
          lessonId: customTopic.trim() ? undefined : selectedLessonId,
          turns,
        }),
      });
      setSavedSessions((prev) => [res.session, ...prev]);
      setActiveSummary(res.session.summary);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر حفظ الجلسة.', 'Failed to save session.'));
    } finally {
      setSaving(false);
    }
  }

  async function playTurnSequence(startIndex: number, list: ClassroomTurn[]) {
    if (startIndex >= list.length) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      setActiveTurnIdx(-1);
      return;
    }
    isPlayingRef.current = true;
    setIsPlaying(true);
    setActiveTurnIdx(startIndex);

    const turn = list[startIndex];
    const voiceName = turn.speaker === 'teacher_b' ? teacherBVoice : teacherAVoice;

    try {
      const tts = await apiFetch<{ base64Wav: string }>('/ai/tts', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'single',
          text: turn.text,
          voiceName,
        }),
      });

      if (!isPlayingRef.current) return;
      const audio = new Audio(`data:audio/wav;base64,${tts.base64Wav}`);
      audio.playbackRate = speed;
      audioRef.current = audio;
      audio.onended = () => {
        if (isPlayingRef.current) {
          playTurnSequence(startIndex + 1, list);
        }
      };
      audio.onerror = () => {
        fallbackWebSpeech(turn, startIndex, list);
      };
      await audio.play();
    } catch {
      if (!isPlayingRef.current) return;
      setAudioBackendNote(
        t(lang, 'يتم استخدام محرك النطق المحلي للمتصفح (وضع الصوت البديل).', 'Using browser speech synthesis fallback.')
      );
      fallbackWebSpeech(turn, startIndex, list);
    }
  }

  function fallbackWebSpeech(turn: ClassroomTurn, idx: number, list: ClassroomTurn[]) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      isPlayingRef.current = false;
      setIsPlaying(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(turn.text);
      utter.lang = 'ar-EG';
      utter.rate = speed;
      utter.pitch = turn.speaker === 'teacher_b' ? 1.12 : 0.92;
      utter.onend = () => {
        if (isPlayingRef.current) {
          playTurnSequence(idx + 1, list);
        }
      };
      utter.onerror = () => {
        isPlayingRef.current = false;
        setIsPlaying(false);
      };
      window.speechSynthesis.speak(utter);
    } catch {
      isPlayingRef.current = false;
      setIsPlaying(false);
    }
  }

  function handleTogglePlay() {
    if (turns.length === 0) return;
    if (isPlaying) {
      stopAudio();
    } else {
      const startFrom = activeTurnIdx >= 0 && activeTurnIdx < turns.length ? activeTurnIdx : 0;
      playTurnSequence(startFrom, turns);
    }
  }

  async function handleInterrupt(promptText: string) {
    const clean = promptText.trim();
    if (!clean || !topicTitle) return;
    stopAudio();
    setError(null);

    const studentTurn: ClassroomTurn = {
      id: `stu_${Date.now()}`,
      speaker: 'student',
      speakerName: t(lang, 'أنت (الطالب)', 'You (Student)'),
      text: clean,
    };

    const updatedWithStudent = [...turns, studentTurn];
    setTurns(updatedWithStudent);
    setLoading(true);

    try {
      const res = await apiFetch<{ turns: ClassroomTurn[] }>('/ai/classroom/interrupt', {
        method: 'POST',
        body: JSON.stringify({
          topic: topicTitle,
          recentTurns: turns.slice(-5),
          studentPrompt: clean,
          teacherAName: 'أ. طارق',
          teacherBName: 'أ. سلمى',
        }),
      });
      const finalTurns = [...updatedWithStudent, ...res.turns];
      setTurns(finalTurns);
      setInterruptInput('');
      playTurnSequence(updatedWithStudent.length, finalTurns);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذرت معالجة مداخلتك.', 'Failed to process interruption.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleVoiceMicToggle() {
    if (recordingMic && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingMic(false);
      return;
    }

    stopAudio();
    setError(null);

    if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const supportedMime =
          typeof MediaRecorder.isTypeSupported === 'function'
            ? MediaRecorder.isTypeSupported('audio/webm')
              ? 'audio/webm'
              : MediaRecorder.isTypeSupported('audio/mp4')
                ? 'audio/mp4'
                : ''
            : '';
        const recorder = supportedMime ? new MediaRecorder(stream, { mimeType: supportedMime }) : new MediaRecorder(stream);
        const mimeType = recorder.mimeType || supportedMime || 'audio/webm';
        audioChunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          const blob = new Blob(audioChunksRef.current, { type: mimeType });
          if (blob.size < 200) return;

          setTranscribing(true);
          try {
            const reader = new FileReader();
            const base64: string = await new Promise((resolve, reject) => {
              reader.onloadend = () => {
                const res = String(reader.result || '');
                resolve(res.split(',')[1] || '');
              };
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
            const res = await apiFetch<{ transcript: string }>('/ai/transcribe', {
              method: 'POST',
              body: JSON.stringify({ audioBase64: base64, mimeType }),
            });
            if (res.transcript) {
              await handleInterrupt(res.transcript);
            }
          } catch (err) {
            setError(err instanceof ApiError ? err.message : t(lang, 'تعذر تحويل الصوت إلى نص.', 'Transcription failed.'));
          } finally {
            setTranscribing(false);
          }
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        setRecordingMic(true);
        return;
      } catch {
        // Fall through to Web Speech API if microphone permission/device fails
      }
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError(
        t(
          lang,
          'الميكروفون غير متاح في المتصفح الحالي؛ يمكنك كتابة سؤالك للمقاطعة بالأسفل.',
          'Microphone unavailable in this browser; please type your question below.'
        )
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'ar-EG';
      rec.interimResults = false;
      setRecordingMic(true);
      rec.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setRecordingMic(false);
        if (transcript) {
          handleInterrupt(transcript);
        }
      };
      rec.onerror = () => setRecordingMic(false);
      rec.onend = () => setRecordingMic(false);
      rec.start();
    } catch {
      setRecordingMic(false);
      setError(
        t(
          lang,
          'تعذر تشغيل الميكروفون في هذا المتصفح؛ يمكنك كتابة سؤالك للمقاطعة بالأسفل.',
          'Could not start microphone in this browser; please type your question below.'
        )
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Teachers & Classroom Setup */}
      <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-4 lg:col-span-5">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/avatar_teacher_tariq_1795785039951.jpg"
              alt="أ. طارق — المدرس الأساسي"
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-full border border-slate-200 object-cover dark:border-slate-700"
            />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">أ. طارق</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'المدرس الأساسي (الشرح)', 'Lead Teacher')}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/avatar_teacher_salma_1795785040470.jpg"
              alt="أ. سلمى — المدرس المناقش"
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-full border border-slate-200 object-cover dark:border-slate-700"
            />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">أ. سلمى</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'المدرس المناقش (الأمثلة والأسئلة)', 'Discussion Co-Teacher')}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3 lg:col-span-7">
          <div className="min-w-44 flex-1">
            <label htmlFor="cls-lesson" className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t(lang, 'اختر درسًا', 'Select Lesson')}
            </label>
            <select
              id="cls-lesson"
              value={selectedLessonId}
              onChange={(e) => {
                setSelectedLessonId(e.target.value);
                setCustomTopic('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === 'en' ? l.titleEn : l.titleAr}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-40 flex-1">
            <label htmlFor="cls-topic" className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t(lang, 'أو موضوع مخصص', 'Or Custom Topic')}
            </label>
            <input
              id="cls-topic"
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder={t(lang, 'مثال: قانون نيوتن الثاني', 'e.g. Newton Second Law')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cls-duration" className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t(lang, 'مدة الحصة', 'Duration')}
            </label>
            <select
              id="cls-duration"
              value={durationMode}
              onChange={(e) => setDurationMode(e.target.value as 'short' | 'medium' | 'deep')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="short">{t(lang, 'سريعة (6 فقرات)', 'Short (6 turns)')}</option>
              <option value="medium">{t(lang, 'متوسطة (8 فقرات)', 'Medium (8 turns)')}</option>
              <option value="deep">{t(lang, 'معمقة (12 فقرة)', 'Deep (12 turns)')}</option>
            </select>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleStartSession}
            className="flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{loading ? t(lang, 'جاري التحضير...', 'Preparing...') : t(lang, 'تجهيز الحوار الصوتي', 'Start Classroom')}</span>
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {turns.length === 0 && !loading && (
        <section className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t(lang, 'كيف يعمل الفصل الصوتي التفاعلي؟', 'How the Dual-Teacher Classroom Works')}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {t(
                lang,
                'بدلًا من قراءة نص جامد، يشرح أ. طارق المفهوم الأساسي بينما تناقشه أ. سلمى بأسئلة ذكية وتنبه للأخطاء الشائعة في الامتحانات. يمكنك مقاطعتهما بالصوت أو الكتابة واستكمال الحوار وحفظ ملخص الحصة.',
                'Instead of passive reading, Teacher Tariq explains the core concept while Teacher Salma challenges assumptions, flags exam pitfalls, and responds to your voice/text interruptions with session saving.'
              )}
            </p>
            <button
              type="button"
              onClick={handleStartSession}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Sparkles className="h-4 w-4" />
              <span>{t(lang, 'ابدأ الحصة الصوتية الآن', 'Start Audio Lesson Now')}</span>
            </button>
          </div>
          <div className="space-y-2.5 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800/50 lg:col-span-5">
            <p className="font-bold text-blue-700 dark:text-sky-400">أ. طارق:</p>
            <p className="text-slate-700 dark:text-slate-300">
              «النهارده هنتكلم عن الاتزان الكيميائي، وإزاي التفاعل الانعكاسي بيوصل لحالة ثبات ظاهري...»
            </p>
            <p className="pt-1 font-bold text-amber-700 dark:text-amber-400">أ. سلمى:</p>
            <p className="text-slate-700 dark:text-slate-300">
              «طيب خليني أسألك يا أ. طارق، هل ده معناه إن التفاعل وقف فعلًا ولا لسه شغال؟»
            </p>
          </div>
        </section>
      )}

      {/* Playback & Voice Controls */}
      {turns.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'الحصة التفاعلية الحالية', 'Active Audio Session')}</p>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{topicTitle}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{isPlaying ? t(lang, 'إيقاف مؤقت', 'Pause') : t(lang, 'تشغيل الحوار', 'Play')}</span>
                </button>
                <button
                  type="button"
                  disabled={continuing}
                  onClick={handleContinueDialogue}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-100"
                >
                  <Forward className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                  <span>{continuing ? t(lang, 'جاري المتابعة...', 'Continuing...') : t(lang, 'متابعة الحوار', 'Continue')}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveSession}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? t(lang, 'جاري الحفظ...', 'Saving...') : t(lang, 'حفظ ملخص الحصة', 'Save Summary')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setActiveTurnIdx(0);
                  }}
                  aria-label={t(lang, 'إعادة من البداية', 'Restart')}
                  className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <select
                  aria-label={t(lang, 'سرعة الصوت', 'Playback Speed')}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value={0.8}>0.8x</option>
                  <option value={1}>1.0x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                </select>
              </div>
            </div>

            {activeSummary && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                <p className="mb-1 font-bold">{t(lang, 'تم حفظ الجلسة — ملخص الحصة:', 'Session Saved — Summary:')}</p>
                <p className="whitespace-pre-wrap">{activeSummary}</p>
              </div>
            )}

            {audioBackendNote && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{audioBackendNote}</p>
            )}

            <div className="max-h-[420px] space-y-3 overflow-y-auto pe-1">
              {turns.map((turn, idx) => {
                const isCurrent = idx === activeTurnIdx;
                const isTeacherB = turn.speaker === 'teacher_b';
                const isStudent = turn.speaker === 'student';
                return (
                  <div
                    key={turn.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isCurrent
                        ? 'border-blue-600 bg-blue-50/70 dark:border-sky-500 dark:bg-sky-950/40'
                        : isStudent
                          ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                          : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold ${isStudent ? 'text-emerald-700 dark:text-emerald-400' : isTeacherB ? 'text-amber-700 dark:text-amber-400' : 'text-blue-700 dark:text-sky-400'}`}>
                        {turn.speakerName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          stopAudio();
                          playTurnSequence(idx, turns);
                        }}
                        aria-label={t(lang, `تشغيل من فقرة ${turn.speakerName}`, `Play from ${turn.speakerName}`)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-blue-700 dark:text-slate-400"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{t(lang, 'استمع من هنا', 'Play here')}</span>
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">{turn.text}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Student Interruption & Voice Controls */}
          <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t(lang, 'مقاطعة الحوار والتفاعل', 'Interrupt & Ask Teachers')}
            </h3>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t(
                lang,
                'يمكنك مقاطعة الشرح في أي لحظة بالصوت (يتم تحويل صوتك لنص عبر NEXUS Transcribe) أو بالكتابة، وسيرد عليك المدرسان فورًا.',
                'Interrupt anytime by voice (transcribed via Gemini Transcribe) or text. Both teachers will answer and resume.'
              )}
            </p>

            <div className="flex flex-wrap gap-2">
              {[
                t(lang, 'بسط الفكرة أكتر', 'Simplify this idea'),
                t(lang, 'اديني مثال من الحياة', 'Give a real-life example'),
                t(lang, 'أعد شرح النقطة الأخيرة', 'Repeat the last point'),
              ].map((quick) => (
                <button
                  key={quick}
                  type="button"
                  disabled={loading}
                  onClick={() => handleInterrupt(quick)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {quick}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleInterrupt(interruptInput);
              }}
              className="space-y-2.5"
            >
              <label htmlFor="cls-interrupt" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t(lang, 'اكتب سؤالك للمقاطعة', 'Your Interruption Question')}
              </label>
              <textarea
                id="cls-interrupt"
                rows={3}
                value={interruptInput}
                onChange={(e) => setInterruptInput(e.target.value)}
                placeholder={t(lang, 'مثال: يا أستاذ لو زودنا الضغط في التفاعل ده إيه اللي يحصل؟', 'Ask a question to interrupt the teachers...')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={loading || !interruptInput.trim()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{t(lang, 'أرسل المقاطعة', 'Send Question')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleVoiceMicToggle}
                  disabled={loading || transcribing}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                    recordingMic
                      ? 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  {recordingMic ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  <span>
                    {transcribing
                      ? t(lang, 'جاري التفريغ...', 'Transcribing...')
                      : recordingMic
                        ? t(lang, 'إيقاف وإرسال', 'Stop & Send')
                        : t(lang, 'تحدث', 'Speak')}
                  </span>
                </button>
              </div>
            </form>

            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div>
                <label htmlFor="va-select" className="mb-1 block text-[11px] font-semibold text-slate-500">
                  {t(lang, 'صوت أ. طارق', 'Teacher A Voice')}
                </label>
                <select
                  id="va-select"
                  value={teacherAVoice}
                  onChange={(e) => setTeacherAVoice(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Puck">Puck</option>
                  <option value="Charon">Charon</option>
                  <option value="Fenrir">Fenrir</option>
                </select>
              </div>
              <div>
                <label htmlFor="vb-select" className="mb-1 block text-[11px] font-semibold text-slate-500">
                  {t(lang, 'صوت أ. سلمى', 'Teacher B Voice')}
                </label>
                <select
                  id="vb-select"
                  value={teacherBVoice}
                  onChange={(e) => setTeacherBVoice(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Kore">Kore</option>
                  <option value="Zephyr">Zephyr</option>
                </select>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Saved Classroom Sessions History */}
      {savedSessions.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-blue-700 dark:text-sky-400" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {t(lang, `الحصص الصوتية المحفوظة (${savedSessions.length})`, `Saved Classroom Sessions (${savedSessions.length})`)}
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {savedSessions.map((sess) => (
              <div
                key={sess.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{sess.topic}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                      {sess.turns.length} {t(lang, 'مداخلة', 'turns')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopAudio();
                      setTopicTitle(sess.topic);
                      setTurns(sess.turns);
                      setActiveSummary(sess.summary);
                      setActiveTurnIdx(0);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {t(lang, 'فتح الحصة', 'Load')}
                  </button>
                </div>
                {sess.summary && (
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {sess.summary}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
