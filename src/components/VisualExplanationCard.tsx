import React, { useState } from 'react';
import { Maximize2, Minimize2, Sparkles, CheckCircle2 } from 'lucide-react';
import { t } from '../lib/i18n';
import type { AppLanguage, VisualAidSpec, VisualDiagramType, VisualPaletteTheme } from '../types';

interface VisualExplanationCardProps {
  spec: VisualAidSpec;
  lang: AppLanguage;
  compact?: boolean;
  isLocalFallback?: boolean;
}

const PALETTE_CLASSES: Record<
  VisualPaletteTheme,
  {
    wrapper: string;
    badge: string;
    highlightBg: string;
    accentText: string;
    formulaBox: string;
  }
> = {
  amber: {
    wrapper:
      'border-amber-200/90 bg-gradient-to-br from-amber-50/95 via-orange-50/75 to-sky-50/80 dark:border-amber-900/50 dark:from-slate-900 dark:via-amber-950/20 dark:to-slate-900',
    badge: 'bg-amber-500/15 text-amber-900 border-amber-300/80 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700/60',
    highlightBg: 'border-amber-200/70 bg-white/90 dark:border-slate-700 dark:bg-slate-800/80',
    accentText: 'text-amber-700 dark:text-amber-300',
    formulaBox: 'bg-slate-900 text-amber-300 border-amber-500/40',
  },
  sky: {
    wrapper:
      'border-sky-200/90 bg-gradient-to-br from-sky-50/95 via-indigo-50/75 to-teal-50/80 dark:border-sky-900/50 dark:from-slate-900 dark:via-sky-950/25 dark:to-slate-900',
    badge: 'bg-sky-500/15 text-sky-900 border-sky-300/80 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-700/60',
    highlightBg: 'border-sky-200/70 bg-white/90 dark:border-slate-700 dark:bg-slate-800/80',
    accentText: 'text-sky-700 dark:text-sky-300',
    formulaBox: 'bg-slate-900 text-sky-300 border-sky-500/40',
  },
  emerald: {
    wrapper:
      'border-emerald-200/90 bg-gradient-to-br from-emerald-50/95 via-teal-50/75 to-amber-50/70 dark:border-emerald-900/50 dark:from-slate-900 dark:via-emerald-950/20 dark:to-slate-900',
    badge: 'bg-emerald-500/15 text-emerald-900 border-emerald-300/80 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-700/60',
    highlightBg: 'border-emerald-200/70 bg-white/90 dark:border-slate-700 dark:bg-slate-800/80',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    formulaBox: 'bg-slate-900 text-emerald-300 border-emerald-500/40',
  },
  violet: {
    wrapper:
      'border-violet-200/90 bg-gradient-to-br from-violet-50/95 via-fuchsia-50/70 to-sky-50/80 dark:border-violet-900/50 dark:from-slate-900 dark:via-violet-950/20 dark:to-slate-900',
    badge: 'bg-violet-500/15 text-violet-900 border-violet-300/80 dark:bg-violet-900/40 dark:text-violet-200 dark:border-violet-700/60',
    highlightBg: 'border-violet-200/70 bg-white/90 dark:border-slate-700 dark:bg-slate-800/80',
    accentText: 'text-violet-700 dark:text-violet-300',
    formulaBox: 'bg-slate-900 text-violet-300 border-violet-500/40',
  },
  rose: {
    wrapper:
      'border-rose-200/90 bg-gradient-to-br from-rose-50/95 via-amber-50/75 to-teal-50/75 dark:border-rose-900/50 dark:from-slate-900 dark:via-rose-950/20 dark:to-slate-900',
    badge: 'bg-rose-500/15 text-rose-900 border-rose-300/80 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-700/60',
    highlightBg: 'border-rose-200/70 bg-white/90 dark:border-slate-700 dark:bg-slate-800/80',
    accentText: 'text-rose-700 dark:text-rose-300',
    formulaBox: 'bg-slate-900 text-rose-300 border-rose-500/40',
  },
};

const TopicDiagramSvg: React.FC<{ diagramType: VisualDiagramType; lang: AppLanguage }> = ({
  diagramType,
  lang,
}) => {
  if (diagramType === 'equilibrium_scales') {
    return (
      <svg viewBox="0 0 260 130" className="h-28 w-full" role="img" aria-label={t(lang, 'مخطط الاتزان الكيميائي', 'Chemical Equilibrium Diagram')}>
        <rect x="6" y="6" width="248" height="118" rx="14" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="1.5" />
        {/* Scale Beam & Fulcrum */}
        <polygon points="130,84 118,112 142,112" fill="#F59E0B" />
        <line x1="48" y1="62" x2="212" y2="62" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
        <circle cx="130" cy="62" r="5" fill="#B45309" />
        {/* Left Bowl: Reactants */}
        <g className="animate-float-slow">
          <rect x="26" y="24" width="66" height="32" rx="10" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
          <text x="59" y="44" textAnchor="middle" fill="#0369A1" fontSize="11" fontWeight="700">
            {t(lang, 'متفاعلات', 'Reactants')}
          </text>
        </g>
        {/* Right Bowl: Products */}
        <g className="animate-float-reverse">
          <rect x="168" y="24" width="66" height="32" rx="10" fill="#FFE4E6" stroke="#E11D48" strokeWidth="2" />
          <text x="201" y="44" textAnchor="middle" fill="#BE123C" fontSize="11" fontWeight="700">
            {t(lang, 'نواتج', 'Products')}
          </text>
        </g>
        {/* Reversible arrows */}
        <path d="M104 34 H154 M148 29 L155 34 L148 39" stroke="#0D9488" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M155 46 H105 M112 41 L105 46 L112 51" stroke="#EA580C" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <text x="130" y="102" textAnchor="middle" fill="#92400E" fontSize="10" fontWeight="700">
          {t(lang, 'R₁ = R₂ (ثبات التركيزات)', 'R₁ = R₂ (Dynamic Balance)')}
        </text>
      </svg>
    );
  }

  if (diagramType === 'electric_circuit') {
    return (
      <svg viewBox="0 0 260 130" className="h-28 w-full" role="img" aria-label={t(lang, 'مخطط الدائرة الكهربائية', 'Electric Circuit Diagram')}>
        <rect x="6" y="6" width="248" height="118" rx="14" fill="#F0F9FF" stroke="#7DD3FC" strokeWidth="1.5" />
        {/* Circuit loop */}
        <rect x="34" y="28" width="192" height="72" rx="14" fill="none" stroke="#0284C7" strokeWidth="3" />
        {/* Animated flow */}
        <rect
          x="34"
          y="28"
          width="192"
          height="72"
          rx="14"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="2.5"
          strokeDasharray="8 12"
          className="animate-pulse"
        />
        {/* Battery */}
        <rect x="20" y="48" width="28" height="32" rx="7" fill="#1E293B" />
        <text x="34" y="68" textAnchor="middle" fill="#FDE047" fontSize="11" fontWeight="700">
          V_B
        </text>
        {/* Resistor */}
        <rect x="95" y="17" width="70" height="22" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
        <text x="130" y="32" textAnchor="middle" fill="#92400E" fontSize="10.5" fontWeight="700">
          R ({t(lang, 'المقاومة', 'Resistor')})
        </text>
        {/* Bulb */}
        <g className="animate-float-slow">
          <circle cx="226" cy="64" r="16" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2.2" />
          <circle cx="226" cy="64" r="7" fill="#F59E0B" />
        </g>
        <text x="130" y="114" textAnchor="middle" fill="#0369A1" fontSize="10.5" fontWeight="700">
          I = V_B / (R + r)
        </text>
      </svg>
    );
  }

  if (diagramType === 'plant_turgor') {
    return (
      <svg viewBox="0 0 260 130" className="h-28 w-full" role="img" aria-label={t(lang, 'مخطط الدعامة الفسيولوجية بالخلية النباتية', 'Plant Cell Turgor Diagram')}>
        <rect x="6" y="6" width="248" height="118" rx="14" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1.5" />
        {/* Cell wall */}
        <rect x="66" y="20" width="128" height="84" rx="22" fill="#A7F3D0" stroke="#059669" strokeWidth="4" />
        {/* Glowing Vacuole */}
        <ellipse cx="130" cy="62" rx="44" ry="26" fill="#38BDF8" fillOpacity="0.85" stroke="#0284C7" strokeWidth="2" className="animate-pulse" />
        <text x="130" y="65" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
          {t(lang, 'فجوة عصارية', 'Vacuole')}
        </text>
        {/* Water arrows */}
        <g className="animate-float-slow">
          <path d="M22 62 H58 M51 56 L59 62 L51 68" stroke="#0284C7" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <circle cx="32" cy="46" r="5" fill="#38BDF8" />
        </g>
        <g className="animate-float-reverse">
          <path d="M238 62 H202 M209 56 L201 62 L209 68" stroke="#0284C7" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <circle cx="228" cy="46" r="5" fill="#38BDF8" />
        </g>
        <text x="130" y="117" textAnchor="middle" fill="#065F46" fontSize="10" fontWeight="700">
          {t(lang, 'دخول الماء بالاسموزية ← انتفاخ وتوتر الجدار', 'Osmosis → Turgor Pressure')}
        </text>
      </svg>
    );
  }

  if (diagramType === 'calculus_slope') {
    return (
      <svg viewBox="0 0 260 130" className="h-28 w-full" role="img" aria-label={t(lang, 'مخطط المنحنى والمماس', 'Calculus Curve & Tangent')}>
        <rect x="6" y="6" width="248" height="118" rx="14" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="1.5" />
        <line x1="32" y1="100" x2="232" y2="100" stroke="#94A3B8" strokeWidth="1.5" />
        <line x1="46" y1="20" x2="46" y2="108" stroke="#94A3B8" strokeWidth="1.5" />
        <path d="M48 92 Q 112 18, 168 62 T 226 30" fill="none" stroke="#7C3AED" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="88" y1="43" x2="152" y2="43" stroke="#E11D48" strokeWidth="2.2" strokeDasharray="5 3" />
        <circle cx="120" cy="43" r="5.5" fill="#E11D48" className="animate-pulse" />
        <text x="165" y="116" textAnchor="middle" fill="#5B21B6" fontSize="10.5" fontWeight="700">
          {t(lang, "ميل المماس = المشتقة f'(x)", "Slope = Derivative f'(x)")}
        </text>
      </svg>
    );
  }

  if (diagramType === 'study_roadmap') {
    return (
      <svg viewBox="0 0 260 130" className="h-28 w-full" role="img" aria-label={t(lang, 'خارطة خطوات المذاكرة', 'Study Roadmap Diagram')}>
        <rect x="6" y="6" width="248" height="118" rx="14" fill="#FFF1F2" stroke="#FDA4AF" strokeWidth="1.5" />
        <path d="M46 66 Q 90 36, 130 66 T 214 66" fill="none" stroke="#FB7185" strokeWidth="3" strokeDasharray="6 4" />
        <g className="animate-float-slow">
          <circle cx="46" cy="66" r="18" fill="#E11D48" />
          <text x="46" y="70" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
            10 د
          </text>
        </g>
        <g className="animate-float-reverse">
          <circle cx="130" cy="66" r="18" fill="#F59E0B" />
          <text x="130" y="70" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700">
            {t(lang, 'سمّع', 'Recite')}
          </text>
        </g>
        <g className="animate-float-slow">
          <circle cx="214" cy="66" r="18" fill="#059669" />
          <text x="214" y="70" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700">
            {t(lang, 'حل', 'Solve')}
          </text>
        </g>
        <text x="130" y="112" textAnchor="middle" fill="#9F1239" fontSize="10" fontWeight="700">
          {t(lang, 'ابدأ صغيرًا ← ثبّت المعلومة ← اكسب ثقة', 'Start Small → Lock Memory → Win Confidence')}
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 260 130" className="h-28 w-full" role="img" aria-label={t(lang, 'خريطة المفهوم التوضيحية', 'Concept Spark Diagram')}>
      <rect x="6" y="6" width="248" height="118" rx="14" fill="#F0F9FF" stroke="#93C5FD" strokeWidth="1.5" />
      <line x1="130" y1="62" x2="54" y2="34" stroke="#38BDF8" strokeWidth="2.5" />
      <line x1="130" y1="62" x2="206" y2="34" stroke="#34D399" strokeWidth="2.5" />
      <line x1="130" y1="62" x2="130" y2="104" stroke="#FBBF24" strokeWidth="2.5" />
      <circle cx="130" cy="62" r="21" fill="#2563EB" className="animate-pulse" />
      <text x="130" y="66" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
        {t(lang, 'الفكرة', 'Core')}
      </text>
      <rect x="22" y="20" width="64" height="24" rx="8" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" />
      <text x="54" y="36" textAnchor="middle" fill="#0369A1" fontSize="9.5" fontWeight="700">
        {t(lang, 'التعريف', 'Concept')}
      </text>
      <rect x="174" y="20" width="64" height="24" rx="8" fill="#D1FAE5" stroke="#059669" strokeWidth="1.8" />
      <text x="206" y="36" textAnchor="middle" fill="#065F46" fontSize="9.5" fontWeight="700">
        {t(lang, 'القانون', 'Rule')}
      </text>
      <rect x="94" y="94" width="72" height="24" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
      <text x="130" y="110" textAnchor="middle" fill="#92400E" fontSize="9.5" fontWeight="700">
        {t(lang, 'تطبيق ومثال', 'Example')}
      </text>
    </svg>
  );
};

export const VisualExplanationCard: React.FC<VisualExplanationCardProps> = ({
  spec,
  lang,
  compact = false,
  isLocalFallback = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const theme = PALETTE_CLASSES[spec.palette] || PALETTE_CLASSES.sky;

  return (
    <div
      data-testid="visual-explanation-card"
      className={`my-2 overflow-hidden rounded-2xl border p-3.5 shadow-xs transition-all ${theme.wrapper}`}
    >
      {/* Top Header Strip */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${theme.badge}`}
          >
            <Sparkles className="h-3 w-3" />
            <span>{spec.badgeLabel}</span>
          </span>
          {isLocalFallback && (
            <span className="rounded-lg border border-amber-300 bg-amber-100/90 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
              {t(lang, 'مستخرج من المنهج المحلي (بدون AI)', 'Local Curriculum Search (No AI)')}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white/85 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {expanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          <span>{expanded ? t(lang, 'تصغير اللوحة', 'Collapse') : t(lang, 'تكبير الرسم', 'Expand')}</span>
        </button>
      </div>

      <h4 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">{spec.title}</h4>
      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{spec.subtitle}</p>

      {/* Illustrated Image + Animated Diagram */}
      <div
        className={`mt-3 grid grid-cols-1 gap-3 ${
          compact && !expanded ? 'sm:grid-cols-2' : 'md:grid-cols-12'
        }`}
      >
        <div
          className={`relative overflow-hidden rounded-xl border border-white/80 bg-gradient-to-br from-sky-100 via-amber-50 to-emerald-100 shadow-xs dark:border-slate-700 dark:from-slate-800 dark:to-slate-900 ${
            compact && !expanded ? '' : 'md:col-span-6'
          }`}
        >
          <img
            src={spec.imageSrc}
            alt={spec.imageAlt}
            loading="eager"
            decoding="sync"
            className={`w-full object-cover animate-hero-breath ${
              expanded ? 'h-52 sm:h-60' : compact ? 'h-28' : 'h-32 sm:h-36'
            }`}
          />
          <div className="pointer-events-none absolute bottom-2 start-2 rounded-lg bg-slate-900/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
            {t(lang, 'صورة توضيحية للدرس', 'Topic Illustration')}
          </div>
        </div>

        <div
          className={`flex flex-col justify-center rounded-xl border border-white/80 bg-white/80 p-2 dark:border-slate-700 dark:bg-slate-900/80 ${
            compact && !expanded ? '' : 'md:col-span-6'
          }`}
        >
          <TopicDiagramSvg diagramType={spec.diagramType} lang={lang} />
        </div>
      </div>

      {/* Formula Highlight if detected */}
      {spec.formula && (
        <div
          dir="ltr"
          className={`mt-2.5 rounded-xl border px-3 py-2 font-mono text-xs font-bold ${theme.formulaBox}`}
        >
          {spec.formula}
        </div>
      )}

      {/* Key Visual Takeaways */}
      {spec.highlights.length > 0 && (
        <ul className="mt-2.5 grid grid-cols-1 gap-1.5">
          {spec.highlights.map((item, idx) => (
            <li
              key={idx}
              className={`flex items-start gap-2 rounded-xl border px-2.5 py-2 text-xs leading-relaxed text-slate-800 dark:text-slate-200 ${theme.highlightBg}`}
            >
              <CheckCircle2 className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${theme.accentText}`} />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
