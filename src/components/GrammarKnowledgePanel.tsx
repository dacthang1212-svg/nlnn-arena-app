import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  Clock,
  Compass,
  Layers,
  Scale,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ExamLevel } from '../types/game';
import {
  GRAMMAR_SECTIONS,
  GRAMMAR_TOPICS,
  GrammarSectionId,
  GrammarTopicCard,
} from '../data/grammarKnowledge';
import { speakEnglish } from '../game/sound';

interface GrammarKnowledgePanelProps {
  /** Current StudyCorner level filter — used as subtle badge highlight; user can view A1, A2, or Both. */
  defaultLevel: ExamLevel;
  searchQuery: string;
  focusedTopicId: string | null;
  onClearFocusedTopic: () => void;
}

type SectionFilter = 'all' | GrammarSectionId;
type LevelScope = 'ALL' | ExamLevel;

const SECTION_ICONS: Record<GrammarSectionId, React.ReactNode> = {
  tenses: <Clock className="w-4 h-4 shrink-0" />,
  quantifiers: <Layers className="w-4 h-4 shrink-0" />,
  prepositions: <Compass className="w-4 h-4 shrink-0" />,
  modals_comparison: <Scale className="w-4 h-4 shrink-0" />,
};

const SECTION_ACCENTS: Record<
  GrammarSectionId,
  { badge: string; border: string; iconBg: string }
> = {
  tenses: {
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
    border: 'border-l-blue-600',
    iconBg: 'bg-blue-50 text-blue-700',
  },
  quantifiers: {
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    border: 'border-l-emerald-600',
    iconBg: 'bg-emerald-50 text-emerald-700',
  },
  prepositions: {
    badge: 'bg-amber-50 text-amber-900 border-amber-200',
    border: 'border-l-amber-500',
    iconBg: 'bg-amber-50 text-amber-700',
  },
  modals_comparison: {
    badge: 'bg-violet-50 text-violet-800 border-violet-200',
    border: 'border-l-violet-600',
    iconBg: 'bg-violet-50 text-violet-700',
  },
};

export const GrammarKnowledgePanel: React.FC<GrammarKnowledgePanelProps> = ({
  searchQuery,
  focusedTopicId,
  onClearFocusedTopic,
}) => {
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');
  const [levelScope, setLevelScope] = useState<LevelScope>('ALL');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  // When navigated from a question's "Xem lý thuyết: ..." chip, reset filters and scroll smoothly to that card
  useEffect(() => {
    if (!focusedTopicId) return;
    setSectionFilter('all');
    setLevelScope('ALL');
    setHighlightedId(focusedTopicId);

    const scrollTimer = window.setTimeout(() => {
      const targetEl = document.getElementById(`grammar-topic-${focusedTopicId}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);

    const clearTimer = window.setTimeout(() => {
      setHighlightedId((curr) => (curr === focusedTopicId ? null : curr));
      onClearFocusedTopic();
    }, 3200);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusedTopicId, onClearFocusedTopic]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTopics = useMemo(() => {
    return GRAMMAR_TOPICS.filter((card) => {
      if (sectionFilter !== 'all' && card.section !== sectionFilter) return false;
      if (levelScope !== 'ALL' && !card.levels.includes(levelScope)) return false;
      if (!normalizedQuery) return true;
      return (
        card.titleVi.toLowerCase().includes(normalizedQuery) ||
        card.titleEn.toLowerCase().includes(normalizedQuery) ||
        card.summaryVi.toLowerCase().includes(normalizedQuery) ||
        card.formulas.affirmative.toLowerCase().includes(normalizedQuery) ||
        card.formulas.negative.toLowerCase().includes(normalizedQuery) ||
        card.formulas.question.toLowerCase().includes(normalizedQuery) ||
        card.signals.some((s) => s.toLowerCase().includes(normalizedQuery)) ||
        card.usages.some((u) => u.toLowerCase().includes(normalizedQuery)) ||
        card.examples.some(
          (ex) =>
            ex.en.toLowerCase().includes(normalizedQuery) ||
            ex.vi.toLowerCase().includes(normalizedQuery)
        )
      );
    });
  }, [sectionFilter, levelScope, normalizedQuery]);

  const groupedSections = useMemo(() => {
    return GRAMMAR_SECTIONS.map((sec) => ({
      section: sec,
      items: filteredTopics.filter((item) => item.section === sec.id),
    })).filter((group) => group.items.length > 0);
  }, [filteredTopics]);

  const handleSpeakExample = (key: string, text: string) => {
    setSpeakingKey(key);
    speakEnglish(text, false, true);
    window.setTimeout(() => {
      setSpeakingKey((curr) => (curr === key ? null : curr));
    }, 1800);
  };

  return (
    <div className="flex flex-col gap-5" data-testid="grammar-knowledge-panel">
      {/* Compact Daylight Filter Bar for Grammar Sections + Level Scope */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
              <BookMarked className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base sm:text-[17px] text-slate-900 leading-tight">
                Kiến thức trọng tâm &amp; Ngữ pháp A1–A2
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Hệ thống hóa công thức, dấu hiệu nhận biết và ví dụ trích trực tiếp từ ngân hàng đề thi 2025.
              </p>
            </div>
          </div>

          <div
            className="inline-flex p-1 bg-slate-100 rounded-xl self-start lg:self-auto shrink-0"
            role="group"
            aria-label="Lọc ngữ pháp theo trình độ"
          >
            {(
              [
                { id: 'ALL', label: 'Cả A1 & A2' },
                { id: 'A1', label: 'Bậc A1' },
                { id: 'A2', label: 'Bậc A2' },
              ] as { id: LevelScope; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={levelScope === opt.id}
                onClick={() => setLevelScope(opt.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  levelScope === opt.id
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4 Section Quick Filters */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setSectionFilter('all')}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              sectionFilter === 'all'
                ? 'bg-blue-700 border-blue-700 text-white'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span>Tất cả chuyên đề</span>
            <span
              className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                sectionFilter === 'all' ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
              }`}
            >
              {GRAMMAR_TOPICS.length}
            </span>
          </button>

          {GRAMMAR_SECTIONS.map((sec) => {
            const count = GRAMMAR_TOPICS.filter((t) => t.section === sec.id).length;
            const active = sectionFilter === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSectionFilter(sec.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {SECTION_ICONS[sec.id]}
                <span className="sm:hidden">{sec.shortLabel}</span>
                <span className="hidden sm:inline">{sec.label}</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Empty Search State */}
      {groupedSections.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center flex flex-col items-center gap-2.5">
          <p className="text-sm sm:text-base font-semibold text-slate-800">
            Không tìm thấy mục kiến thức ngữ pháp nào khớp với bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => {
              setSectionFilter('all');
              setLevelScope('ALL');
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Xem toàn bộ 15 chủ điểm ngữ pháp
          </button>
        </div>
      )}

      {/* Grouped Knowledge Sections */}
      {groupedSections.map(({ section, items }) => {
        const accent = SECTION_ACCENTS[section.id];
        return (
          <section key={section.id} className="flex flex-col gap-3.5">
            <div className="flex items-center gap-2.5 px-1">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${accent.iconBg}`}
              >
                {SECTION_ICONS[section.id]}
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 leading-tight">
                  {section.label}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{section.description}</p>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {items.map((card) => (
                <GrammarCardItem
                  key={card.id}
                  card={card}
                  isHighlighted={highlightedId === card.id}
                  speakingKey={speakingKey}
                  onSpeakExample={handleSpeakExample}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};

interface GrammarCardItemProps {
  card: GrammarTopicCard;
  isHighlighted: boolean;
  speakingKey: string | null;
  onSpeakExample: (key: string, text: string) => void;
}

const GrammarCardItem: React.FC<GrammarCardItemProps> = ({
  card,
  isHighlighted,
  speakingKey,
  onSpeakExample,
}) => {
  const accent = SECTION_ACCENTS[card.section];

  return (
    <article
      id={`grammar-topic-${card.id}`}
      data-grammar-card={card.id}
      className={`bg-white border rounded-2xl border-l-4 ${accent.border} p-4 sm:p-5 flex flex-col gap-4 transition-all duration-300 ${
        isHighlighted
          ? 'border-blue-600 ring-2 ring-blue-500/40 shadow-md bg-blue-50/20'
          : 'border-slate-200'
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display font-bold text-base sm:text-[17px] text-slate-900 leading-snug">
              {card.titleVi}
            </h4>
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
              {card.titleEn}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
            {card.summaryVi}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {card.levels.map((lvl) => (
            <span
              key={lvl}
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${
                lvl === 'A2'
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  : 'bg-blue-50 text-blue-800 border-blue-200'
              }`}
            >
              {lvl}
            </span>
          ))}
        </div>
      </div>

      {/* Formula Grid (+ / - / ?) */}
      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-col gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Công thức &amp; Cấu trúc chuẩn
        </div>
        <div className="grid grid-cols-1 gap-1.5 text-xs sm:text-sm">
          <div className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 font-mono font-bold text-xs inline-flex items-center justify-center shrink-0 mt-0.5">
              +
            </span>
            <span className="font-mono text-slate-900 font-semibold leading-relaxed break-words">
              {card.formulas.affirmative}
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-md bg-rose-100 text-rose-800 font-mono font-bold text-xs inline-flex items-center justify-center shrink-0 mt-0.5">
              −
            </span>
            <span className="font-mono text-slate-800 font-medium leading-relaxed break-words">
              {card.formulas.negative}
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-md bg-blue-100 text-blue-800 font-mono font-bold text-xs inline-flex items-center justify-center shrink-0 mt-0.5">
              ?
            </span>
            <span className="font-mono text-slate-800 font-medium leading-relaxed break-words">
              {card.formulas.question}
            </span>
          </div>
        </div>
      </div>

      {/* Signals & Usages 2-Column Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Signal Words */}
        <div className="rounded-xl bg-amber-50/50 border border-amber-200/80 p-3.5 flex flex-col gap-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Dấu hiệu nhận biết</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {card.signals.map((sig, i) => (
              <span
                key={i}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-xs font-semibold text-slate-800"
              >
                {sig}
              </span>
            ))}
          </div>
        </div>

        {/* Usages */}
        <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-col gap-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Cách dùng &amp; Lưu ý thi
          </div>
          <ul className="flex flex-col gap-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
            {card.usages.map((u, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-1" />
                <span>{u}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Optional Quick Reference Table (Irregular Verbs / In-On-At / Possessives / Place Preps) */}
      {card.quickTable && card.quickTable.length > 0 && (
        <div className="rounded-xl bg-slate-50/80 border border-slate-200 p-3.5 flex flex-col gap-2">
          {card.quickTableTitle && (
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {card.quickTableTitle}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {card.quickTable.map((row, idx) => (
              <div
                key={idx}
                className="px-3 py-2 rounded-lg bg-white border border-slate-200/90 flex flex-col gap-0.5 text-xs"
              >
                <span className="font-bold text-slate-900">{row.left}</span>
                <span className="text-slate-600">{row.right}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2 Real Exam Examples with TTS */}
      <div className="flex flex-col gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Ví dụ thực tế trích từ bộ đề NLNN
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {card.examples.map((ex, idx) => {
            const key = `${card.id}-ex-${idx}`;
            const isSpeaking = speakingKey === key;
            return (
              <div
                key={key}
                className="rounded-xl bg-emerald-50/60 border border-emerald-200/90 px-3.5 py-2.5 flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-emerald-800">
                      Đề {ex.level}
                    </span>
                    {ex.highlight && (
                      <span className="text-[11px] font-mono font-semibold text-emerald-800">
                        {ex.highlight}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-snug">{ex.en}</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">{ex.vi}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onSpeakExample(key, ex.en)}
                  aria-label={`Nghe phát âm ví dụ: ${ex.en}`}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors cursor-pointer ${
                    isSpeaking
                      ? 'bg-blue-700 border-blue-700 text-white'
                      : 'bg-white border-emerald-200 text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
};
