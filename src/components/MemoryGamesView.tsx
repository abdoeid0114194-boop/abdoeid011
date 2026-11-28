import React, { useEffect, useState } from 'react';
import {
  Gamepad2,
  Trophy,
  Flame,
  Star,
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  XCircle,
  Play,
  Zap,
  Puzzle,
  Layers,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import {
  buildBlitzQuestions,
  buildClozeChallenge,
  buildFlipCards,
  calculateGameStars,
  evaluateMatch,
  getSubjectMemoryDeck,
  type BlitzQuestion,
  type ClozeChallenge,
  type FlipCard,
  type MemoryGameMode,
  type MemoryPairItem,
} from '../utils/memoryGameEngine';
import type { AppLanguage, GameScoreRecord, LessonSummary, SubjectInfo } from '../types';

interface MemoryGamesViewProps {
  lang: AppLanguage;
  subjects: SubjectInfo[];
  lessons: LessonSummary[];
}

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

const SUBJECT_PALETTES = [
  'from-teal-500 to-emerald-600',
  'from-indigo-500 to-blue-600',
  'from-emerald-500 to-green-600',
  'from-amber-500 to-orange-600',
  'from-violet-500 to-purple-600',
  'from-rose-500 to-pink-600',
];

export const MemoryGamesView: React.FC<MemoryGamesViewProps> = ({
  lang,
  subjects,
  lessons,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id || 'subj_eg12_chem'
  );
  const [gameMode, setGameMode] = useState<MemoryGameMode>('match');
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [customDeck, setCustomDeck] = useState<MemoryPairItem[] | null>(null);
  const [generatingDeck, setGeneratingDeck] = useState(false);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [scoreHistory, setScoreHistory] = useState<GameScoreRecord[]>([]);

  // Shared HUD state
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [feedbackBanner, setFeedbackBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Mode 1: Flip & Match state
  const [flipCards, setFlipCards] = useState<FlipCard[]>([]);
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [checkingPair, setCheckingPair] = useState(false);

  // Mode 2: Blitz state
  const [blitzList, setBlitzList] = useState<BlitzQuestion[]>([]);
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzSeconds, setBlitzSeconds] = useState(60);

  // Mode 3: Cloze state
  const [clozeList, setClozeList] = useState<ClozeChallenge[]>([]);
  const [clozeIdx, setClozeIdx] = useState(0);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  useEffect(() => {
    apiFetch<{ scores: GameScoreRecord[] }>('/games/progress')
      .then((res) => {
        if (Array.isArray(res?.scores)) setScoreHistory(res.scores);
      })
      .catch(() => {});
  }, []);

  // Blitz countdown timer
  useEffect(() => {
    if (phase !== 'PLAYING' || gameMode !== 'blitz') return;
    const id = window.setInterval(() => {
      setBlitzSeconds((prev) => {
        if (prev <= 1) {
          finishRound(score, bestStreak, correctCount, Math.max(1, attemptsCount));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, gameMode, score, bestStreak, correctCount, attemptsCount]);

  const activeSubject =
    subjects.find((s) => s.id === selectedSubjectId) || {
      id: selectedSubjectId,
      gradeId: 'eg_g12',
      nameAr: 'الكيمياء',
      nameEn: 'Chemistry',
      code: 'CHEM',
      unitsCount: 1,
      lessonsCount: 1,
    };

  const activeDeck =
    customDeck && customDeck[0]?.subjectId === selectedSubjectId
      ? customDeck
      : getSubjectMemoryDeck(activeSubject.id, activeSubject.nameAr, lessons);

  function playTone(kind: 'good' | 'bad' | 'win') {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'bad' ? 'triangle' : 'sine';
      const now = ctx.currentTime;
      if (kind === 'good') {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(784, now + 0.14);
      } else if (kind === 'win') {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
      } else {
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.18);
      }
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch {
      // ignore Web Audio failure
    }
  }

  function startGame(overrideMode?: MemoryGameMode) {
    const mode = overrideMode || gameMode;
    if (overrideMode) setGameMode(overrideMode);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setAttemptsCount(0);
    setFeedbackBanner(null);

    if (mode === 'match') {
      setFlipCards(buildFlipCards(activeDeck, 6, Date.now()));
      setFlippedUids([]);
      setCheckingPair(false);
    } else if (mode === 'blitz') {
      setBlitzList(buildBlitzQuestions(activeDeck, Date.now()));
      setBlitzIdx(0);
      setBlitzSeconds(60);
    } else {
      const challenges = activeDeck.map((item, idx) =>
        buildClozeChallenge(item, activeDeck, Date.now() + idx * 19)
      );
      setClozeList(challenges);
      setClozeIdx(0);
    }

    setPhase('PLAYING');
  }

  async function finishRound(
    finalScore: number,
    finalBestStreak: number,
    finalCorrect: number,
    finalAttempts: number
  ) {
    setPhase('ROUND_SUMMARY');
    playTone('win');
    const accuracy = Math.min(100, Math.round((finalCorrect / Math.max(1, finalAttempts)) * 100));
    const stars = calculateGameStars(accuracy, finalBestStreak);

    try {
      const res = await apiFetch<{ record: GameScoreRecord }>('/games/score', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: activeSubject.id,
          subjectName: activeSubject.nameAr,
          gameMode,
          score: finalScore,
          bestStreak: finalBestStreak,
          stars,
          accuracy,
        }),
      });
      if (res?.record) {
        setScoreHistory((prev) => [res.record, ...prev]);
      }
    } catch {
      // Non-fatal score save error
    }
  }

  function handleCardTap(card: FlipCard) {
    if (checkingPair || card.matched || flippedUids.includes(card.uid)) return;
    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      setCheckingPair(true);
      const first = flipCards.find((c) => c.uid === nextFlipped[0])!;
      const second = card;
      const nextAttempts = attemptsCount + 1;
      setAttemptsCount(nextAttempts);

      if (evaluateMatch(first, second)) {
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        const points = 100 + (nextStreak - 1) * 25;
        const nextScore = score + points;
        const nextCorrect = correctCount + 1;

        setStreak(nextStreak);
        setBestStreak(nextBest);
        setScore(nextScore);
        setCorrectCount(nextCorrect);
        setFeedbackBanner({ ok: true, text: `ممتاز! +${points} نقطة` });
        playTone('good');

        const updatedCards = flipCards.map((c) =>
          c.uid === first.uid || c.uid === second.uid ? { ...c, matched: true } : c
        );
        setFlipCards(updatedCards);

        window.setTimeout(() => {
          setFlippedUids([]);
          setCheckingPair(false);
          if (updatedCards.every((c) => c.matched)) {
            finishRound(nextScore, nextBest, nextCorrect, nextAttempts);
          }
        }, 320);
      } else {
        setStreak(0);
        setFeedbackBanner({ ok: false, text: t(lang, 'حاول الربط مرة أخرى', 'Try another pair') });
        playTone('bad');
        window.setTimeout(() => {
          setFlippedUids([]);
          setCheckingPair(false);
        }, 650);
      }
    }
  }

  function handleBlitzAnswer(option: string) {
    const current = blitzList[blitzIdx];
    if (!current) return;
    const isCorrect = option === current.correctAnswer;
    const nextAttempts = attemptsCount + 1;
    setAttemptsCount(nextAttempts);

    let nextScore = score;
    let nextBest = bestStreak;
    let nextCorrect = correctCount;

    if (isCorrect) {
      const nextStreak = streak + 1;
      nextBest = Math.max(bestStreak, nextStreak);
      const gained = 80 + nextStreak * 20;
      nextScore = score + gained;
      nextCorrect = correctCount + 1;
      setStreak(nextStreak);
      setBestStreak(nextBest);
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setFeedbackBanner({ ok: true, text: `إجابة صحيحة! +${gained}` });
      playTone('good');
    } else {
      setStreak(0);
      setFeedbackBanner({ ok: false, text: `الصحيح: ${current.correctAnswer}` });
      playTone('bad');
    }

    if (blitzIdx + 1 >= blitzList.length) {
      finishRound(nextScore, nextBest, nextCorrect, nextAttempts);
    } else {
      setBlitzIdx((i) => i + 1);
    }
  }

  function handleClozeAnswer(choice: string) {
    const current = clozeList[clozeIdx];
    if (!current) return;
    const isCorrect = choice === current.correctAnswer;
    const nextAttempts = attemptsCount + 1;
    setAttemptsCount(nextAttempts);

    let nextScore = score;
    let nextBest = bestStreak;
    let nextCorrect = correctCount;

    if (isCorrect) {
      const nextStreak = streak + 1;
      nextBest = Math.max(bestStreak, nextStreak);
      const gained = 120 + nextStreak * 30;
      nextScore = score + gained;
      nextCorrect = correctCount + 1;
      setStreak(nextStreak);
      setBestStreak(nextBest);
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setFeedbackBanner({ ok: true, text: `أحسنت! أتممت القاعدة (+${gained})` });
      playTone('good');
    } else {
      setStreak(0);
      setFeedbackBanner({ ok: false, text: `الإجابة الصحيحة: ${current.correctAnswer}` });
      playTone('bad');
    }

    window.setTimeout(() => {
      if (clozeIdx + 1 >= clozeList.length) {
        finishRound(nextScore, nextBest, nextCorrect, nextAttempts);
      } else {
        setClozeIdx((i) => i + 1);
        setFeedbackBanner(null);
      }
    }, 550);
  }

  async function handleGenerateAiDeck() {
    setDeckError(null);
    setGeneratingDeck(true);
    const subjLesson = lessons.find((l) => l.subjectId === activeSubject.id);
    try {
      const res = await apiFetch<{ cards: MemoryPairItem[] }>('/ai/game-deck', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: activeSubject.id,
          subjectName: activeSubject.nameAr,
          lessonId: subjLesson?.id,
          topic: subjLesson?.titleAr || activeSubject.nameAr,
        }),
      });
      if (Array.isArray(res?.cards) && res.cards.length > 0) {
        setCustomDeck(res.cards);
      }
    } catch (err) {
      setDeckError(
        err instanceof ApiError
          ? err.message
          : t(lang, 'تعذر توليد بطاقات إضافية حاليًا.', 'Failed to generate custom deck.')
      );
    } finally {
      setGeneratingDeck(false);
    }
  }

  const accuracyPct = Math.min(100, Math.round((correctCount / Math.max(1, attemptsCount)) * 100));
  const earnedStars = calculateGameStars(accuracyPct, bestStreak);
  const subjectBest = scoreHistory
    .filter((s) => s.subjectId === activeSubject.id)
    .reduce((max, s) => Math.max(max, s.score), 0);

  return (
    <div className="space-y-5 animate-fade-slide-up">
      {/* Banner Header — compact when actively playing so cards fit cleanly above the fold */}
      {phase !== 'PLAYING' && (
        <section className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-sky-50/70 to-emerald-50/70 p-6 lg:grid-cols-12 dark:border-violet-900/40 dark:from-slate-900 dark:via-violet-950/20 dark:to-slate-900">
          <div className="space-y-2.5 lg:col-span-7">
            <p className="text-xs font-bold text-violet-700 dark:text-violet-300">
              {t(lang, 'ألعاب الحفظ والتثبيت · لكل مادة تعليمية', 'Subject Memory & Active Recall Games')}
            </p>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
              {t(lang, 'ثبّت القوانين والتعريفات باللعب في كل مادة!', 'Lock formulas & terms into memory through play!')}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {t(
                lang,
                'اختر مادتك الدراسية ثم اختر تحديًا من 3 ألعاب: تطابق البطاقات، سباق الحفظ السريع، أو أكمل القانون.',
                'Pick any subject and master its concepts with Flip Match, Rapid Blitz, or Formula Cloze.'
              )}
            </p>
          </div>
          <div className="overflow-hidden rounded-xl border border-violet-200/80 bg-white shadow-sm lg:col-span-5 dark:border-slate-700 dark:bg-slate-950">
            <img
              src="/src/assets/images/memory_games_banner_1795883855302.jpg"
              alt={t(lang, 'بطاقات ألعاب الحفظ للمواد العلمية', 'Colorful memory puzzle cards for science and math subjects')}
              referrerPolicy="no-referrer"
              className="h-40 w-full object-cover sm:h-44"
            />
          </div>
        </section>
      )}

      {/* Subject Selector Strip */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            {t(lang, 'اختر المادة الدراسية', 'Choose Your Subject')}
          </h3>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-600" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
            <span>{soundEnabled ? t(lang, 'الأصوات مفعّلة', 'Sound On') : t(lang, 'صامت', 'Muted')}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {subjects.map((subj, idx) => {
            const isSelected = subj.id === selectedSubjectId;
            const gradient = SUBJECT_PALETTES[idx % SUBJECT_PALETTES.length];
            const best = scoreHistory
              .filter((s) => s.subjectId === subj.id)
              .reduce((m, s) => Math.max(m, s.score), 0);
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => {
                  setSelectedSubjectId(subj.id);
                  setPhase('TITLE_MENU');
                }}
                className={`flex flex-col items-start justify-between rounded-xl border p-3.5 text-start transition-transform duration-150 hover:-translate-y-0.5 ${
                  isSelected
                    ? `border-transparent bg-gradient-to-br ${gradient} text-white shadow-sm`
                    : 'border-slate-200 bg-white text-slate-900 hover:border-violet-300 dark:border-slate-800 dark:bg-slate-900 dark:text-white'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-xs font-extrabold">{lang === 'en' ? subj.nameEn : subj.nameAr}</span>
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${isSelected ? 'bg-white/90' : `bg-gradient-to-br ${gradient}`}`}
                  />
                </div>
                <span className={`mt-2 text-[11px] tabular-nums ${isSelected ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'}`}>
                  {best > 0 ? t(lang, `أفضل نتيجة: ${best}`, `Best: ${best}`) : t(lang, 'جاهز للعب', 'Ready')}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TITLE_MENU */}
      {phase === 'TITLE_MENU' && (
        <section className="space-y-4 rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/80 via-sky-50/60 to-amber-50/70 p-6 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {t(lang, `ألعاب الحفظ لمادة: ${activeSubject.nameAr}`, `Memory Games: ${activeSubject.nameEn}`)}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeDeck.length} {t(lang, 'مفهوم وقانون جاهز للتدريب', 'concepts & formulas ready')}
                {subjectBest > 0 ? ` · ${t(lang, `أعلى نقاطك: ${subjectBest}`, `Your Best: ${subjectBest}`)}` : ''}
              </p>
            </div>
            <button
              type="button"
              disabled={generatingDeck}
              onClick={handleGenerateAiDeck}
              className="flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-bold text-violet-800 hover:bg-violet-100 disabled:opacity-60 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{generatingDeck ? t(lang, 'جاري التوليد...', 'Generating...') : t(lang, 'توليد بطاقات جديدة بالذكاء الاصطناعي', 'Generate Extra AI Deck')}</span>
            </button>
          </div>

          {deckError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {deckError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                mode: 'match' as MemoryGameMode,
                title: t(lang, 'تطابق المفاهيم', 'Memory Flip & Match'),
                desc: t(lang, 'اقلب البطاقات واربط كل مصطلح أو قانون بمعناه الصحيح بأقل محاولات.', 'Flip cards to pair every scientific term with its meaning.'),
                icon: Layers,
                color: 'from-teal-500 to-emerald-600',
              },
              {
                mode: 'blitz' as MemoryGameMode,
                title: t(lang, 'سباق الحفظ السريع', '60s Rapid Recall Blitz'),
                desc: t(lang, 'اختبر سرعة استرجاعك خلال 60 ثانية وحقق أطول سلسلة إجابات صحيحة.', 'Beat the 60-second clock by picking the right meaning fast.'),
                icon: Zap,
                color: 'from-amber-500 to-orange-600',
              },
              {
                mode: 'cloze' as MemoryGameMode,
                title: t(lang, 'أكمل القانون والمعادلة', 'Formula & Rule Cloze'),
                desc: t(lang, 'املأ الكلمة أو الرمز الناقص في القوانين والتعريفات الأساسية.', 'Complete missing keywords in key laws and definitions.'),
                icon: Puzzle,
                color: 'from-indigo-500 to-violet-600',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.mode}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div>
                    <div className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${card.color} text-white`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">{card.title}</h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{card.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startGame(card.mode)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-blue-700 dark:hover:bg-blue-800"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{t(lang, 'ابدأ اللعب الآن', 'Start Game')}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* PLAYING */}
      {phase === 'PLAYING' && (
        <section className="space-y-5 rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/75 via-sky-50/65 to-emerald-50/70 p-5 sm:p-6 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          {/* Unified Game HUD */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100/80 px-4 py-3 dark:bg-slate-800/70">
            <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-indigo-700 tabular-nums dark:text-sky-300">
                <Trophy className="h-4 w-4" />
                {t(lang, 'النقاط:', 'Score:')} {score}
              </span>
              <span className="flex items-center gap-1.5 text-amber-700 tabular-nums dark:text-amber-300">
                <Flame className="h-4 w-4" />
                {t(lang, 'سلسلة:', 'Streak:')} x{streak}
              </span>
              {gameMode === 'blitz' && (
                <span className="text-rose-700 tabular-nums dark:text-rose-300">
                  {t(lang, 'الوقت المتبقي:', 'Time:')} {blitzSeconds}s
                </span>
              )}
              <span className="text-slate-600 tabular-nums dark:text-slate-300">
                {t(lang, 'المحاولات:', 'Moves:')} {attemptsCount}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startGame()}
                className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t(lang, 'إعادة', 'Restart')}</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('TITLE_MENU')}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {t(lang, 'تغيير اللعبة', 'Switch Mode')}
              </button>
            </div>
          </div>

          {feedbackBanner && (
            <div
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold ${
                feedbackBanner.ok
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
              }`}
            >
              {feedbackBanner.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              <span>{feedbackBanner.text}</span>
            </div>
          )}

          {/* Mode 1: Flip & Match */}
          {gameMode === 'match' && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {flipCards.map((card) => {
                const isRevealed = card.matched || flippedUids.includes(card.uid);
                return (
                  <button
                    key={card.uid}
                    type="button"
                    disabled={card.matched}
                    onClick={() => handleCardTap(card)}
                    className={`min-h-28 rounded-2xl border p-3.5 text-center transition-all duration-200 ${
                      card.matched
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : isRevealed
                          ? card.side === 'term'
                            ? 'border-indigo-400 bg-indigo-50 text-indigo-950 shadow-sm dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-white'
                            : 'border-amber-400 bg-amber-50 text-amber-950 shadow-sm dark:border-amber-700 dark:bg-amber-950/50 dark:text-white'
                          : 'border-violet-200 bg-gradient-to-br from-violet-600 to-indigo-700 text-white hover:brightness-110 dark:border-violet-800'
                    }`}
                  >
                    {isRevealed ? (
                      <div className="space-y-1">
                        <span className="block text-[10px] font-bold opacity-75">
                          {card.side === 'term' ? t(lang, 'المفهوم / القانون', 'Term') : t(lang, 'المعنى / القاعدة', 'Meaning')}
                        </span>
                        <span className="block text-xs font-bold leading-snug">{card.label}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1">
                        <Gamepad2 className="h-5 w-5 opacity-85" />
                        <span className="text-[11px] font-semibold opacity-90">{t(lang, 'اكشف البطاقة', 'Flip Card')}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Mode 2: Rapid Blitz */}
          {gameMode === 'blitz' && blitzList[blitzIdx] && (
            <div className="mx-auto max-w-2xl space-y-4">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center dark:border-amber-900/40 dark:bg-amber-950/20">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  {t(lang, `سؤال ${blitzIdx + 1} من ${blitzList.length}`, `Question ${blitzIdx + 1} of ${blitzList.length}`)}
                </p>
                <h4 className="mt-2 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {blitzList[blitzIdx].prompt}
                </h4>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {t(lang, 'تلميح:', 'Hint:')} {blitzList[blitzIdx].hint}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {blitzList[blitzIdx].options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleBlitzAnswer(opt)}
                    className="min-h-14 rounded-xl border border-slate-200 bg-slate-50 p-4 text-start text-sm font-semibold text-slate-900 transition-colors hover:border-indigo-500 hover:bg-indigo-50/70 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-sky-500"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mode 3: Cloze Builder */}
          {gameMode === 'cloze' && clozeList[clozeIdx] && (
            <div className="mx-auto max-w-2xl space-y-4">
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 text-center dark:border-indigo-900/40 dark:bg-indigo-950/20">
                <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  {t(lang, `تحدي ${clozeIdx + 1} من ${clozeList.length}`, `Challenge ${clozeIdx + 1} of ${clozeList.length}`)}
                </p>
                <p className="mt-3 text-lg font-bold leading-relaxed text-slate-900 dark:text-white">
                  {clozeList[clozeIdx].beforeBlank}
                  <span className="mx-1.5 inline-block rounded-lg border-b-2 border-indigo-600 bg-white px-3 py-0.5 text-indigo-700 dark:bg-slate-900 dark:text-sky-300">
                    ؟
                  </span>
                  {clozeList[clozeIdx].afterBlank}
                </p>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {t(lang, 'تلميح:', 'Hint:')} {clozeList[clozeIdx].hint}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {clozeList[clozeIdx].choices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => handleClozeAnswer(choice)}
                    className="min-h-12 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 hover:border-violet-500 hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-violet-400"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ROUND_SUMMARY */}
      {phase === 'ROUND_SUMMARY' && (
        <section className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-amber-50/70 to-sky-50/85 p-7 text-center shadow-sm dark:border-emerald-900/50 dark:from-slate-900 dark:to-slate-900">
          <div className="mx-auto mb-3 flex justify-center gap-1.5 text-amber-500">
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`h-8 w-8 ${n <= earnedStars ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-700'}`}
              />
            ))}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            {t(lang, 'أنهيت الجولة بنجاح!', 'Round Complete!')}
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {activeSubject.nameAr} · {t(lang, `الدقة ${accuracyPct}%`, `Accuracy ${accuracyPct}%`)}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-indigo-50 p-3 dark:bg-indigo-950/30">
              <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">{t(lang, 'النقاط', 'Score')}</p>
              <p className="mt-1 font-display text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">{score}</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/30">
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">{t(lang, 'أفضل سلسلة', 'Best Streak')}</p>
              <p className="mt-1 font-display text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">x{bestStreak}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/30">
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">{t(lang, 'الدقة', 'Accuracy')}</p>
              <p className="mt-1 font-display text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">{accuracyPct}%</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame()}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-700"
            >
              {t(lang, 'العب مرة أخرى', 'Play Again')}
            </button>
            <button
              type="button"
              onClick={() => setPhase('TITLE_MENU')}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {t(lang, 'اختيار لعبة أو مادة أخرى', 'Choose Another Game')}
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
