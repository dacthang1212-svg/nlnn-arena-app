import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  BookMarked,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import {
  COGNITIVE_FILTER_LABELS,
  COGNITIVE_LABELS,
  CognitiveFilter,
  CognitiveLevel,
  ExamLevel,
  McqQuestion,
  QuestionBank,
  StudyCategory,
} from '../types/game';
import {
  createScrambledTiles,
  filterByLevelAndCognitive,
  formatPromptForSpeech,
} from '../game/engine';
import {
  GRAMMAR_TOPICS,
  GrammarTopicRef,
  matchGrammarTopicForQuestion,
} from '../data/grammarKnowledge';
import { speakEnglish, stopSpeech } from '../game/sound';
import { SignBoardCard } from './SignBoardCard';
import { GrammarKnowledgePanel } from './GrammarKnowledgePanel';

interface StudyCornerProps {
  bank: QuestionBank;
  level: ExamLevel;
  initialSearchQuery?: string;
  onChangeLevel: (level: ExamLevel) => void;
  onReturnLobby: () => void;
}

const COGNITIVE_OPTIONS: CognitiveFilter[] = ['ALL', 'Nho', 'Hieu', 'VanDung'];
const LETTERS = ['A', 'B', 'C', 'D'] as const;

const COGNITIVE_BADGE_STYLES: Record<CognitiveLevel, string> = {
  Nho: 'bg-blue-50 text-blue-800 border-blue-200',
  Hieu: 'bg-amber-50 text-amber-900 border-amber-200',
  VanDung: 'bg-emerald-50 text-emerald-900 border-emerald-200',
};

function createSeededRng(seedStr: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function renderMcqPrompt(item: McqQuestion, showAnswer: boolean) {
  const parts = item.prompt.split('_____');
  if (parts.length <= 1) {
    return <span>{item.prompt}</span>;
  }

  const answerText = item.options[item.answerIndex] ?? '';
  const blankAnswers =
    parts.length > 2 && answerText.includes('/')
      ? answerText.split('/').map((s) => s.trim())
      : [answerText];

  return (
    <>
      {parts.map((part, idx) => (
        <React.Fragment key={idx}>
          {part}
          {idx < parts.length - 1 && (
            <span
              className={`inline-block mx-1 px-2 py-0.5 rounded-md border text-[0.95em] font-semibold align-baseline ${
                showAnswer
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-slate-100 border-slate-300 text-slate-400 tracking-widest'
              }`}
            >
              {showAnswer ? blankAnswers[idx] ?? answerText : '_____'}
            </span>
          )}
        </React.Fragment>
      ))}
    </>
  );
}

export const StudyCorner: React.FC<StudyCornerProps> = ({
  bank,
  level,
  initialSearchQuery = '',
  onChangeLevel,
  onReturnLobby,
}) => {
  const [category, setCategory] = useState<StudyCategory>('mcq');
  const [cognitiveFilter, setCognitiveFilter] = useState<CognitiveFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [hideAnswers, setHideAnswers] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [focusedGrammarTopicId, setFocusedGrammarTopicId] = useState<string | null>(null);

  const handleClearFocusedTopic = useCallback(() => {
    setFocusedGrammarTopicId(null);
  }, []);

  const handleJumpToGrammar = (topicId: string) => {
    stopSpeech();
    setSearchQuery('');
    setFocusedGrammarTopicId(topicId);
    setCategory('grammar');
  };

  useEffect(() => {
    if (initialSearchQuery) {
      setSearchQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  // Category totals for current level (unfiltered by search/cognitive so tabs always show total bank size)
  const levelCounts = useMemo(
    () => ({
      mcq: bank.mcq.filter((q) => q.level === level).length,
      signs: bank.signs.filter((q) => q.level === level).length,
      communication: bank.communication.filter((q) => q.level === level).length,
      scramble: bank.scramble.filter((q) => q.level === level).length,
      grammar: GRAMMAR_TOPICS.length,
    }),
    [bank, level]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredMcq = useMemo(() => {
    const base = filterByLevelAndCognitive(bank.mcq, level, cognitiveFilter);
    if (!normalizedQuery) return base;
    return base.filter(
      (q) =>
        q.prompt.toLowerCase().includes(normalizedQuery) ||
        q.topic.toLowerCase().includes(normalizedQuery) ||
        q.fullSentence.toLowerCase().includes(normalizedQuery) ||
        q.explanationVi.toLowerCase().includes(normalizedQuery) ||
        q.options.some((opt) => opt.toLowerCase().includes(normalizedQuery))
    );
  }, [bank.mcq, level, cognitiveFilter, normalizedQuery]);

  const filteredSigns = useMemo(() => {
    const base = filterByLevelAndCognitive(bank.signs, level, cognitiveFilter);
    if (!normalizedQuery) return base;
    return base.filter(
      (s) =>
        s.signHeadline.toLowerCase().includes(normalizedQuery) ||
        s.signSubtext.toLowerCase().includes(normalizedQuery) ||
        s.meaningEn.toLowerCase().includes(normalizedQuery) ||
        s.explanationVi.toLowerCase().includes(normalizedQuery)
    );
  }, [bank.signs, level, cognitiveFilter, normalizedQuery]);

  const filteredComm = useMemo(() => {
    const base = filterByLevelAndCognitive(bank.communication, level, cognitiveFilter);
    if (!normalizedQuery) return base;
    return base.filter(
      (c) =>
        c.prompt.toLowerCase().includes(normalizedQuery) ||
        c.response.toLowerCase().includes(normalizedQuery) ||
        c.explanationVi.toLowerCase().includes(normalizedQuery)
    );
  }, [bank.communication, level, cognitiveFilter, normalizedQuery]);

  const filteredScramble = useMemo(() => {
    const base = filterByLevelAndCognitive(bank.scramble, level, cognitiveFilter);
    if (!normalizedQuery) return base;
    return base.filter(
      (s) =>
        s.targetSentence.toLowerCase().includes(normalizedQuery) ||
        s.hintVi.toLowerCase().includes(normalizedQuery) ||
        s.explanationVi.toLowerCase().includes(normalizedQuery)
    );
  }, [bank.scramble, level, cognitiveFilter, normalizedQuery]);

  const activeDisplayedCount =
    category === 'mcq'
      ? filteredMcq.length
      : category === 'signs'
      ? filteredSigns.length
      : category === 'communication'
      ? filteredComm.length
      : category === 'scramble'
      ? filteredScramble.length
      : GRAMMAR_TOPICS.length;

  const activeCategoryTotal = levelCounts[category];

  const revealedCount = Object.values(revealedIds).filter(Boolean).length;

  const handleToggleHideAnswers = () => {
    setHideAnswers((prev) => {
      const next = !prev;
      setRevealedIds({});
      return next;
    });
  };

  const handleToggleRevealItem = (id: string) => {
    setRevealedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleSpeak = (id: string, text: string) => {
    setSpeakingId(id);
    speakEnglish(text, false, true);
    window.setTimeout(() => {
      setSpeakingId((curr) => (curr === id ? null : curr));
    }, 1800);
  };

  const isCardAnswerVisible = (id: string) => !hideAnswers || Boolean(revealedIds[id]);

  const categoryTabs: {
    id: StudyCategory;
    label: string;
    shortLabel: string;
    count: number;
    isGrammar?: boolean;
  }[] = [
    {
      id: 'mcq',
      label: 'Từ vựng - Ngữ pháp',
      shortLabel: 'Ngữ pháp - TV',
      count: levelCounts.mcq,
    },
    {
      id: 'signs',
      label: 'Biển báo',
      shortLabel: 'Biển báo',
      count: levelCounts.signs,
    },
    {
      id: 'communication',
      label: 'Giao tiếp',
      shortLabel: 'Giao tiếp',
      count: levelCounts.communication,
    },
    {
      id: 'scramble',
      label: 'Sắp xếp câu',
      shortLabel: 'Sắp xếp câu',
      count: levelCounts.scramble,
    },
    {
      id: 'grammar',
      label: 'Kiến thức & Ngữ pháp A1–A2',
      shortLabel: 'Ngữ pháp A1–A2',
      count: levelCounts.grammar,
      isGrammar: true,
    },
  ];

  const renderGrammarJumpButton = (ref: GrammarTopicRef | null) => {
    if (!ref) return null;
    return (
      <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap items-center">
        <button
          type="button"
          data-grammar-jump={ref.id}
          onClick={() => handleJumpToGrammar(ref.id)}
          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200/90 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <BookMarked className="w-3.5 h-3.5 shrink-0 text-blue-700" />
          <span>Xem lý thuyết: {ref.shortTitle}</span>
        </button>
      </div>
    );
  };

  const scrollToTop = () => {
    const scrollContainer = document.querySelector('[data-app-scroll]');
    if (scrollContainer instanceof HTMLElement) {
      scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="flex flex-col gap-5" data-testid="study-corner">
      {/* Embedded Daylight Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 leading-tight">
            Góc Ôn Tập
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Ôn luyện chuẩn cấu trúc đề thi A1 &amp; A2 · Nghe phát âm và tự nhẩm từng câu
          </p>
        </div>

        <button
          type="button"
          onClick={onReturnLobby}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <ArrowLeft className="w-4 h-4 text-blue-700 shrink-0" />
          <span>Về Đấu trường</span>
        </button>
      </header>

        {/* Controls Panel */}
        <section
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-4"
          aria-label="Bộ lọc Góc Ôn Tập"
        >
          {/* Row 1: Level + Cognitive + Self-test Toggle (hidden on Grammar Theory tab for clean focus) */}
          {category !== 'grammar' && (
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5">
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1.5">Trình độ ôn tập</div>
                  <div
                    className="inline-flex p-1 bg-slate-100 rounded-xl"
                    role="group"
                    aria-label="Chọn trình độ A1 hoặc A2"
                  >
                    {(['A1', 'A2'] as ExamLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        aria-pressed={level === lvl}
                        onClick={() => {
                          stopSpeech();
                          onChangeLevel(lvl);
                          setRevealedIds({});
                        }}
                        className={`min-h-[40px] px-5 py-1.5 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                          level === lvl
                            ? 'bg-blue-700 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Bậc {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1.5">Mức độ nhận thức</div>
                  <div
                    className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl gap-0.5"
                    role="group"
                    aria-label="Lọc mức độ nhận thức"
                  >
                    {COGNITIVE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={cognitiveFilter === opt}
                        onClick={() => setCognitiveFilter(opt)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          cognitiveFilter === opt
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {COGNITIVE_FILTER_LABELS[opt]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Hide Answers Toggle */}
              <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                <button
                  type="button"
                  aria-pressed={hideAnswers}
                  onClick={handleToggleHideAnswers}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors border whitespace-nowrap ${
                    hideAnswers
                      ? 'bg-amber-50 border-amber-400 text-amber-950 hover:bg-amber-100'
                      : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {hideAnswers ? (
                    <>
                      <Eye className="w-4 h-4 shrink-0 text-amber-700" />
                      <span>Đang ẩn đáp án (Tự nhẩm)</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-4 h-4 shrink-0" />
                      <span>Ẩn đáp án để tự nhẩm</span>
                    </>
                  )}
                </button>

                {hideAnswers && revealedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setRevealedIds({})}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Ẩn lại tất cả ({revealedCount})
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Row 2: Category Tabs (all 5 cleanly aligned on 1 row on desktop) + Search */}
          <div
            className={`${
              category !== 'grammar' ? 'pt-3 border-t border-slate-100' : ''
            } flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3`}
          >
            <div
              className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl"
              role="tablist"
              aria-label="Chọn chuyên đề ôn tập"
            >
              {categoryTabs.map((tab) => {
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-study-tab={tab.id}
                    aria-selected={active}
                    onClick={() => {
                      stopSpeech();
                      setCategory(tab.id);
                    }}
                    className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-semibold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      tab.isGrammar ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      active
                        ? tab.isGrammar
                          ? 'bg-blue-700 text-white shadow-xs'
                          : 'bg-white text-blue-800 shadow-xs'
                        : tab.isGrammar
                        ? 'text-blue-800 hover:bg-blue-50/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.isGrammar && <BookMarked className="w-3.5 h-3.5 shrink-0" />}
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                        active
                          ? tab.isGrammar
                            ? 'bg-white/20 text-white'
                            : 'bg-blue-50 text-blue-700'
                          : tab.isGrammar
                          ? 'bg-blue-100/80 text-blue-800'
                          : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full 2xl:w-64 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  category === 'grammar'
                    ? 'Tìm thì, công thức, dấu hiệu...'
                    : 'Tìm từ khóa, câu hỏi...'
                }
                aria-label="Tìm kiếm trong Góc Ôn Tập"
                className="w-full min-h-[40px] pl-9 pr-9 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Official A1 & A2 Exam Structure Reference */}
          {category !== 'grammar' && (
            <div
              data-testid="exam-matrix-banner"
              className="rounded-xl bg-blue-50/70 border border-blue-200/80 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
            >
              {level === 'A1' ? (
                <div>
                  <span className="font-bold text-blue-900">Cấu trúc đề thi A1 (60 phút · 50 câu · 10 điểm):</span>{' '}
                  Part II Biển báo (5 câu Hiểu) · Part III Ngữ pháp – Từ vựng (20 câu: 7 Nhớ, 7 Hiểu, 6 Vận dụng) · Part VI Giao tiếp (5 câu Vận dụng) · Part VII Viết câu (5 câu: 2 Nhớ, 2 Hiểu, 1 Vận dụng).
                </div>
              ) : (
                <div>
                  <span className="font-bold text-blue-900">Cấu trúc đề thi A2 (75 phút · 70 câu · 10 điểm):</span>{' '}
                  Part II Biển báo (5 câu Hiểu) · Part III Ngữ pháp – Từ vựng (30 câu: 15 Nhớ, 5 Hiểu, 10 Vận dụng) · Part VI–VII Giao tiếp (10 câu Vận dụng) · Part VIII Viết câu (10 câu: 4 Nhớ, 3 Hiểu, 3 Vận dụng).
                </div>
              )}
            </div>
          )}
        </section>

        {/* Grammar Knowledge Tab View */}
        {category === 'grammar' && (
          <GrammarKnowledgePanel
            defaultLevel={level}
            searchQuery={searchQuery}
            focusedTopicId={focusedGrammarTopicId}
            onClearFocusedTopic={handleClearFocusedTopic}
          />
        )}

        {/* Summary Count Bar (Question Tabs Only) */}
        {category !== 'grammar' && (
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-xs sm:text-sm text-slate-600">
              Đang hiển thị{' '}
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {activeDisplayedCount}
              </span>{' '}
              / <span className="font-mono tabular-nums">{activeCategoryTotal}</span> câu{' '}
              <span className="text-slate-500">
                ({level} · {COGNITIVE_FILTER_LABELS[cognitiveFilter]})
              </span>
            </p>
            {hideAnswers && (
              <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                Chế độ tự nhẩm đang bật
              </span>
            )}
          </div>
        )}

        {/* Empty Filter State */}
        {category !== 'grammar' && activeDisplayedCount === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <p className="text-sm sm:text-base font-semibold text-slate-800">
              Không có câu hỏi nào phù hợp với bộ lọc hiện tại.
            </p>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md">
              {category === 'signs' && cognitiveFilter !== 'ALL' && cognitiveFilter !== 'Hieu'
                ? `Theo ma trận đề thi ${level}, toàn bộ câu hỏi Part II (Biển báo) thuộc mức độ Hiểu.`
                : category === 'communication' &&
                  cognitiveFilter !== 'ALL' &&
                  cognitiveFilter !== 'VanDung'
                ? `Theo ma trận đề thi ${level}, toàn bộ câu hỏi ${level === 'A1' ? 'Part VI' : 'Part VI–VII'} (Giao tiếp) thuộc mức độ Vận dụng.`
                : 'Hãy chọn mức độ "Tất cả" hoặc xóa từ khóa tìm kiếm để xem đầy đủ ngân hàng ôn tập.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setCognitiveFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-1 min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Xem tất cả câu hỏi
            </button>
          </div>
        )}

        {/* List: MCQ (Từ vựng - Ngữ pháp) */}
        {category === 'mcq' && filteredMcq.length > 0 && (
          <section className="flex flex-col gap-3.5" aria-label="Danh sách câu hỏi Từ vựng và Ngữ pháp">
            {filteredMcq.map((item, idx) => {
              const showAnswer = isCardAnswerVisible(item.id);
              const spokenText = showAnswer
                ? item.fullSentence
                : formatPromptForSpeech(item.prompt);

              return (
                <article
                  key={item.id}
                  data-study-card="mcq"
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg tabular-nums">
                        #{idx + 1}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${COGNITIVE_BADGE_STYLES[item.cognitive]}`}
                      >
                        {COGNITIVE_LABELS[item.cognitive]}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {item.topic}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {hideAnswers && (
                        <button
                          type="button"
                          onClick={() => handleToggleRevealItem(item.id)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                            showAnswer
                              ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                              : 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                          }`}
                        >
                          {showAnswer ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              Ẩn đáp án
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              Hiện đáp án
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleSpeak(item.id, spokenText)}
                        aria-label={`Nghe phát âm câu ${idx + 1}`}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                          speakingId === item.id
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Nghe phát âm</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-base sm:text-[17px] font-semibold text-slate-900 leading-relaxed">
                    {renderMcqPrompt(item, showAnswer)}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {item.options.map((opt, optIdx) => {
                      const isCorrect = optIdx === item.answerIndex;
                      const highlightCorrect = showAnswer && isCorrect;
                      return (
                        <div
                          key={optIdx}
                          className={`px-3.5 py-2.5 rounded-xl border text-sm flex items-start gap-2.5 transition-colors ${
                            highlightCorrect
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-md text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5 ${
                              highlightCorrect
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white border border-slate-200 text-slate-600'
                            }`}
                          >
                            {LETTERS[optIdx]}
                          </span>
                          <span className="flex-1 leading-snug">{opt}</span>
                          {highlightCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {showAnswer ? (
                    <div
                      data-study-answer="visible"
                      className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed"
                    >
                      <div>
                        <span className="font-bold text-emerald-800">
                          Đáp án đúng: {LETTERS[item.answerIndex]}. {item.options[item.answerIndex]}
                        </span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span>{item.explanationVi}</span>
                      </div>
                      {renderGrammarJumpButton(
                        matchGrammarTopicForQuestion({
                          topic: item.topic,
                          prompt: item.fullSentence,
                          explanationVi: item.explanationVi,
                          level: item.level,
                        })
                      )}
                    </div>
                  ) : (
                    <div
                      data-study-answer="hidden"
                      className="rounded-xl bg-amber-50/60 border border-dashed border-amber-300 px-3.5 py-2 text-xs text-amber-900"
                    >
                      Đáp án và giải thích đang được ẩn để tự nhẩm — bấm <strong>Hiện đáp án</strong> để kiểm tra.
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {/* List: Signs (Biển báo) */}
        {category === 'signs' && filteredSigns.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Danh sách câu hỏi Biển báo">
            {filteredSigns.map((item, idx) => {
              const showAnswer = isCardAnswerVisible(item.id);
              const spokenText = showAnswer
                ? item.spokenSentence
                : `${item.signHeadline}. ${item.signSubtext}`;

              return (
                <article
                  key={item.id}
                  data-study-card="signs"
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg tabular-nums">
                          #{idx + 1}
                        </span>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${COGNITIVE_BADGE_STYLES[item.cognitive]}`}
                        >
                          {COGNITIVE_LABELS[item.cognitive]}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {hideAnswers && (
                          <button
                            type="button"
                            onClick={() => handleToggleRevealItem(item.id)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                              showAnswer
                                ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                                : 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                            }`}
                          >
                            {showAnswer ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Ẩn
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Hiện đáp án
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleSpeak(item.id, spokenText)}
                          aria-label={`Nghe phát âm biển báo ${idx + 1}`}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                            speakingId === item.id
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Nghe phát âm</span>
                        </button>
                      </div>
                    </div>

                    <SignBoardCard item={item} compact />
                  </div>

                  {showAnswer ? (
                    <div
                      data-study-answer="visible"
                      className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-3 flex flex-col gap-1.5"
                    >
                      <div className="flex items-start gap-2 text-sm font-semibold text-emerald-950">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item.meaningEn}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-6">
                        {item.explanationVi}
                      </p>
                      <div className="pl-6">
                        {renderGrammarJumpButton(
                          matchGrammarTopicForQuestion({
                            prompt: item.meaningEn,
                            explanationVi: item.explanationVi,
                            level: item.level,
                          })
                        )}
                      </div>
                    </div>
                  ) : (
                    <div
                      data-study-answer="hidden"
                      className="rounded-xl bg-amber-50/60 border border-dashed border-amber-300 px-3.5 py-2.5 text-xs text-amber-900"
                    >
                      Hãy tự nhẩm ý nghĩa tiếng Anh của biển báo trên, sau đó bấm <strong>Hiện đáp án</strong>.
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {/* List: Communication (Giao tiếp) */}
        {category === 'communication' && filteredComm.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Danh sách câu hỏi Giao tiếp">
            {filteredComm.map((item, idx) => {
              const showAnswer = isCardAnswerVisible(item.id);
              const spokenText = showAnswer ? item.spokenSentence : item.prompt;

              return (
                <article
                  key={item.id}
                  data-study-card="communication"
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg tabular-nums">
                          #{idx + 1}
                        </span>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${COGNITIVE_BADGE_STYLES[item.cognitive]}`}
                        >
                          {COGNITIVE_LABELS[item.cognitive]}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {hideAnswers && (
                          <button
                            type="button"
                            onClick={() => handleToggleRevealItem(item.id)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                              showAnswer
                                ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                                : 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                            }`}
                          >
                            {showAnswer ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Ẩn
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Hiện đáp án
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleSpeak(item.id, spokenText)}
                          aria-label={`Nghe phát âm hội thoại ${idx + 1}`}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                            speakingId === item.id
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Nghe phát âm</span>
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Câu hỏi / Lời mở đầu
                      </div>
                      <p className="text-sm sm:text-[15px] font-semibold text-slate-900 leading-snug">
                        {item.prompt}
                      </p>
                    </div>
                  </div>

                  {showAnswer ? (
                    <div
                      data-study-answer="visible"
                      className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-3 flex flex-col gap-1.5"
                    >
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Đáp lại tự nhiên
                      </div>
                      <div className="flex items-start gap-2 text-sm sm:text-[15px] font-semibold text-emerald-950">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item.response}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-6">
                        {item.explanationVi}
                      </p>
                      <div className="pl-6">
                        {renderGrammarJumpButton(
                          matchGrammarTopicForQuestion({
                            prompt: `${item.prompt} ${item.response}`,
                            explanationVi: item.explanationVi,
                            level: item.level,
                          })
                        )}
                      </div>
                    </div>
                  ) : (
                    <div
                      data-study-answer="hidden"
                      className="rounded-xl bg-amber-50/60 border border-dashed border-amber-300 px-3.5 py-2.5 text-xs text-amber-900"
                    >
                      Tự nhẩm câu đáp phù hợp rồi bấm <strong>Hiện đáp án</strong> để đối chiếu.
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {/* List: Scramble (Sắp xếp câu) */}
        {category === 'scramble' && filteredScramble.length > 0 && (
          <section className="flex flex-col gap-3.5" aria-label="Danh sách câu hỏi Sắp xếp câu">
            {filteredScramble.map((item, idx) => {
              const showAnswer = isCardAnswerVisible(item.id);
              const tiles = createScrambledTiles(item.targetSentence, createSeededRng(item.id));

              return (
                <article
                  key={item.id}
                  data-study-card="scramble"
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg tabular-nums">
                        #{idx + 1}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${COGNITIVE_BADGE_STYLES[item.cognitive]}`}
                      >
                        {COGNITIVE_LABELS[item.cognitive]}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        Gợi ý nghĩa: {item.hintVi}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {hideAnswers && (
                        <button
                          type="button"
                          onClick={() => handleToggleRevealItem(item.id)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                            showAnswer
                              ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                              : 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                          }`}
                        >
                          {showAnswer ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              Ẩn đáp án
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              Hiện đáp án
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleSpeak(item.id, item.targetSentence)}
                        aria-label={`Nghe phát âm câu sắp xếp ${idx + 1}`}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                          speakingId === item.id
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Nghe phát âm</span>
                      </button>
                    </div>
                  </div>

                  {/* Scrambled word preview */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-500 mr-1">Các từ cho sẵn:</span>
                    {tiles.map((tile) => (
                      <span
                        key={tile.id}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs sm:text-sm font-medium text-slate-800"
                      >
                        {tile.word}
                      </span>
                    ))}
                  </div>

                  {showAnswer ? (
                    <div
                      data-study-answer="visible"
                      className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-3 flex flex-col gap-1.5"
                    >
                      <div className="flex items-start gap-2 text-sm sm:text-base font-bold text-emerald-950">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                        <span>{item.targetSentence}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-6">
                        {item.explanationVi}
                      </p>
                      <div className="pl-6">
                        {renderGrammarJumpButton(
                          matchGrammarTopicForQuestion({
                            targetSentence: item.targetSentence,
                            explanationVi: item.explanationVi,
                            level: item.level,
                          })
                        )}
                      </div>
                    </div>
                  ) : (
                    <div
                      data-study-answer="hidden"
                      className="rounded-xl bg-amber-50/60 border border-dashed border-amber-300 px-3.5 py-2 text-xs text-amber-900"
                    >
                      Tự sắp xếp các từ trên thành câu hoàn chỉnh rồi bấm <strong>Hiện đáp án</strong> để kiểm tra.
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {activeDisplayedCount > 8 && (
          <div className="flex justify-center pt-2 pb-4">
            <button
              type="button"
              onClick={scrollToTop}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowUp className="w-4 h-4" />
              Lên đầu trang
            </button>
          </div>
        )}
    </div>
  );
};
