import React, { useMemo } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  FileText,
  Flame,
  PenLine,
  Search,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  COGNITIVE_FILTER_LABELS,
  COGNITIVE_LABELS,
  CognitiveFilter,
  ExamLevel,
  HighScoreMap,
  MatchSubMode,
  MiniGameId,
  QuestionBank,
  StudentProfile,
  StudentProgress,
} from '../types/game';
import { formatPromptForSpeech, getHighScoreKey } from '../game/engine';
import { getGreetingHeadline } from '../game/profile';
import { speakEnglish } from '../game/sound';

interface LobbyScreenProps {
  bank: QuestionBank;
  level: ExamLevel;
  cognitiveFilter: CognitiveFilter;
  matchSubMode: MatchSubMode;
  searchQuery: string;
  highScores: HighScoreMap;
  progress: StudentProgress;
  studentProfile: StudentProfile;
  poolCounts: {
    mcq: number;
    signs: number;
    communication: number;
    scramble: number;
  };
  levelTotals: {
    A1: number;
    A2: number;
    all: number;
  };
  onChangeLevel: (level: ExamLevel) => void;
  onChangeCognitive: (filter: CognitiveFilter) => void;
  onChangeMatchSubMode: (subMode: MatchSubMode) => void;
  onChangeSearchQuery: (q: string) => void;
  onOpenStudyWithSearch: (initialQuery?: string) => void;
  onStartMode: (mode: MiniGameId, subMode?: MatchSubMode) => void;
}

const COGNITIVE_OPTIONS: CognitiveFilter[] = ['ALL', 'Nho', 'Hieu', 'VanDung'];

/** Minimalist geometric academic vector emblems (modern university aesthetic, zero cartoonish art) */
function AcademicModeEmblem({ mode }: { mode: MiniGameId }) {
  switch (mode) {
    case 'bossBattle':
      return (
        <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
            <path
              d="M6.5 21.5L19.5 8.5M17 6.5L21.5 6.5V11M8.5 16L12 19.5"
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M21.5 21.5L8.5 8.5M11 6.5L6.5 6.5V11M19.5 16L16 19.5"
              fill="none"
              stroke="#DC2626"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );
    case 'speedQuiz':
      return (
        <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
            <circle cx="14" cy="15.5" r="8" fill="none" stroke="#B45309" strokeWidth="1.8" />
            <path d="M11.5 5h5M14 5v2.5M14 15.5V11M14 15.5l3.2 2" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case 'fastMatch':
      return (
        <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
            <rect x="4" y="6" width="9" height="7" rx="2" fill="none" stroke="#047857" strokeWidth="1.7" />
            <rect x="15" y="15" width="9" height="7" rx="2" fill="#D1FAE5" stroke="#059669" strokeWidth="1.7" />
            <path d="M13 9.5h3.5a2 2 0 0 1 2 2V15" fill="none" stroke="#059669" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M15 18.5h-3.5a2 2 0 0 1-2-2V13" fill="none" stroke="#047857" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>
      );
    case 'scramble':
      return (
        <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
            <rect x="4" y="6.5" width="9" height="5.5" rx="1.5" fill="#E0E7FF" stroke="#4338CA" strokeWidth="1.6" />
            <rect x="15.5" y="6.5" width="8.5" height="5.5" rx="1.5" fill="none" stroke="#4338CA" strokeWidth="1.6" />
            <rect x="4" y="15.5" width="13.5" height="5.5" rx="1.5" fill="none" stroke="#4F46E5" strokeWidth="1.6" />
            <path d="M20.5 16v5M18 18.5h5" stroke="#4338CA" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </div>
      );
    case 'mockExam':
      return (
        <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
            <rect x="6" y="4" width="16" height="20" rx="2.5" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.8" />
            <path d="M10 10h8M10 14h8M10 18h4.5" stroke="#1D4ED8" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M16.5 18.2l1.3 1.3 2.7-2.8" fill="none" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case 'survival':
      return (
        <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
            <path
              d="M14 23.2C9.3 20.8 6 16.9 6 11.8V7.6L14 4.5L22 7.6V11.8C22 16.9 18.7 20.8 14 23.2Z"
              fill="#FFE4E6"
              stroke="#E11D48"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M10.5 14h2.2l1.2-3 1.5 5 1.1-2h1.5"
              fill="none"
              stroke="#BE123C"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );
  }
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  bank,
  level,
  cognitiveFilter,
  matchSubMode,
  searchQuery,
  highScores,
  progress,
  studentProfile,
  poolCounts,
  levelTotals,
  onChangeLevel,
  onChangeCognitive,
  onChangeMatchSubMode,
  onChangeSearchQuery,
  onOpenStudyWithSearch,
  onStartMode,
}) => {
  const bestBoss = highScores[getHighScoreKey('bossBattle', level)] ?? 0;
  const bestSpeed = highScores[getHighScoreKey('speedQuiz', level)] ?? 0;
  const bestMatch = highScores[getHighScoreKey('fastMatch', level, matchSubMode)] ?? 0;
  const bestScramble = highScores[getHighScoreKey('scramble', level)] ?? 0;
  const bestMockRaw = highScores[getHighScoreKey('mockExam', level)] ?? 0;
  const bestMock10 = bestMockRaw > 0 ? (bestMockRaw / 100).toFixed(1) : null;
  const bestSurvival = highScores[getHighScoreKey('survival', level)] ?? 0;

  const activeMatchCount =
    matchSubMode === 'signs' ? poolCounts.signs : poolCounts.communication;
  const combinedMatchTotal = poolCounts.signs + poolCounts.communication;

  const masteredCount = Math.min(
    levelTotals.all,
    progress.baseMasteredCount + progress.masteredIds.length
  );
  const overallAccuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : 86;

  // Live cognitive counts for current level
  const cognitiveCounts = useMemo(() => {
    const countCog = (cog: CognitiveFilter) => {
      const check = (item: { level: ExamLevel; cognitive: string }) =>
        item.level === level && (cog === 'ALL' || item.cognitive === cog);
      return (
        bank.mcq.filter(check).length +
        bank.signs.filter(check).length +
        bank.communication.filter(check).length +
        bank.scramble.filter(check).length
      );
    };
    return {
      ALL: levelTotals.all,
      Nho: countCog('Nho'),
      Hieu: countCog('Hieu'),
      VanDung: countCog('VanDung'),
    };
  }, [bank, level, levelTotals.all]);

  // Live instant search across the 575-question bank when user types in search box
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const quickSearchMatches = useMemo(() => {
    if (!trimmedSearch) return [];
    const results: {
      id: string;
      level: ExamLevel;
      kindLabel: string;
      cognitive: 'Nho' | 'Hieu' | 'VanDung';
      title: string;
      answer: string;
      spoken: string;
    }[] = [];

    for (const q of bank.mcq) {
      if (
        q.prompt.toLowerCase().includes(trimmedSearch) ||
        q.topic.toLowerCase().includes(trimmedSearch) ||
        q.explanationVi.toLowerCase().includes(trimmedSearch) ||
        q.options.some((o) => o.toLowerCase().includes(trimmedSearch))
      ) {
        results.push({
          id: q.id,
          level: q.level,
          kindLabel: 'Ngữ pháp – Từ vựng',
          cognitive: q.cognitive,
          title: q.prompt,
          answer: q.options[q.answerIndex],
          spoken: q.fullSentence || formatPromptForSpeech(q.prompt),
        });
      }
      if (results.length >= 6) break;
    }

    if (results.length < 6) {
      for (const s of bank.signs) {
        if (
          s.signHeadline.toLowerCase().includes(trimmedSearch) ||
          s.signSubtext.toLowerCase().includes(trimmedSearch) ||
          s.meaningEn.toLowerCase().includes(trimmedSearch) ||
          s.explanationVi.toLowerCase().includes(trimmedSearch)
        ) {
          results.push({
            id: s.id,
            level: s.level,
            kindLabel: 'Biển báo',
            cognitive: s.cognitive,
            title: `${s.signHeadline} — ${s.signSubtext}`,
            answer: s.meaningEn,
            spoken: s.spokenSentence,
          });
        }
        if (results.length >= 6) break;
      }
    }

    if (results.length < 6) {
      for (const c of bank.communication) {
        if (
          c.prompt.toLowerCase().includes(trimmedSearch) ||
          c.response.toLowerCase().includes(trimmedSearch) ||
          c.explanationVi.toLowerCase().includes(trimmedSearch)
        ) {
          results.push({
            id: c.id,
            level: c.level,
            kindLabel: 'Giao tiếp',
            cognitive: c.cognitive,
            title: c.prompt,
            answer: c.response,
            spoken: c.spokenSentence,
          });
        }
        if (results.length >= 6) break;
      }
    }

    if (results.length < 6) {
      for (const sc of bank.scramble) {
        if (
          sc.targetSentence.toLowerCase().includes(trimmedSearch) ||
          sc.hintVi.toLowerCase().includes(trimmedSearch) ||
          sc.explanationVi.toLowerCase().includes(trimmedSearch)
        ) {
          results.push({
            id: sc.id,
            level: sc.level,
            kindLabel: 'Sắp xếp câu',
            cognitive: sc.cognitive,
            title: sc.hintVi,
            answer: sc.targetSentence,
            spoken: sc.targetSentence,
          });
        }
        if (results.length >= 6) break;
      }
    }

    return results;
  }, [bank, trimmedSearch]);

  const survivalPoolSize = poolCounts.mcq + poolCounts.signs + poolCounts.communication;

  return (
    <div className="flex-1 flex flex-col gap-5 sm:gap-6">
      {/* Top Greeting Header & Compact Metrics Strip */}
      <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-1">
        <div>
          <h1
            className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 leading-tight text-balance"
            data-testid="lobby-greeting"
          >
            {getGreetingHeadline(studentProfile)}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Chọn trình độ và chế độ luyện thi chuẩn ma trận Năng lực Ngoại ngữ A1 – A2.
          </p>
        </div>

        {/* Clean compact metric strip (unboxed tabular figures with hairline dividers) */}
        <div
          className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center gap-x-5 gap-y-2 shrink-0"
          data-testid="student-metrics-strip"
        >
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-medium text-slate-500">Tiến độ</span>
            <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
              {masteredCount}/{levelTotals.all} câu
            </span>
          </div>

          <div className="hidden sm:block w-px h-4 bg-slate-200" aria-hidden="true" />

          <div className="flex items-baseline gap-2">
            <span className="text-xs font-medium text-slate-500">Độ chính xác</span>
            <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
              {overallAccuracy}%
            </span>
          </div>

          <div className="hidden sm:block w-px h-4 bg-slate-200" aria-hidden="true" />

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500">Chuỗi học</span>
            <span className="inline-flex items-center gap-1 font-mono text-sm font-bold text-amber-600 tabular-nums">
              <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20" />
              {progress.streakDays} ngày
            </span>
          </div>
        </div>
      </header>

      {/* Filter & Search Bar (Segmented Level Controls + Cognitive Filters + Search) */}
      <section
        className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col gap-3.5"
        aria-label="Bộ lọc trình độ, mức độ nhận thức và tìm kiếm"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Level Segmented Buttons */}
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:inline-flex gap-2 p-1 bg-slate-100/90 rounded-xl"
            role="group"
            aria-label="Chọn trình độ A1 hoặc A2"
          >
            <button
              type="button"
              aria-pressed={level === 'A1'}
              onClick={() => onChangeLevel('A1')}
              className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                level === 'A1'
                  ? 'bg-white text-slate-900 shadow-xs ring-1 ring-blue-600/20'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: '#2563EB' }}
                aria-hidden="true"
              />
              <span>Bậc A1 — {levelTotals.A1} câu hỏi</span>
            </button>

            <button
              type="button"
              aria-pressed={level === 'A2'}
              onClick={() => onChangeLevel('A2')}
              className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                level === 'A2'
                  ? 'bg-white text-slate-900 shadow-xs ring-1 ring-amber-600/25'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: '#D97706' }}
                aria-hidden="true"
              />
              <span>Bậc A2 — {levelTotals.A2} câu hỏi</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Tìm kiếm từ khóa, dạng bài..."
              aria-label="Tìm kiếm từ khóa, dạng bài trong ngân hàng 575 câu hỏi"
              className="w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-[#1D4ED8] focus:outline-none text-sm text-slate-900 placeholder:text-slate-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Cognitive Filter Row */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div
            className="inline-flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Lọc mức độ nhận thức"
          >
            {COGNITIVE_OPTIONS.map((opt) => {
              const active = cognitiveFilter === opt;
              const label =
                opt === 'ALL'
                  ? `Tất cả (${levelTotals.all})`
                  : `${COGNITIVE_FILTER_LABELS[opt]} (${cognitiveCounts[opt]})`;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeCognitive(opt)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                    active
                      ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Đang chọn:{' '}
            <span className="font-semibold text-slate-800">
              {poolCounts.mcq + poolCounts.signs + poolCounts.communication + poolCounts.scramble} câu
            </span>{' '}
            ({level} · {COGNITIVE_FILTER_LABELS[cognitiveFilter]})
          </div>
        </div>
      </section>

      {/* Instant Search Preview Drawer (when user searches from Arena) */}
      {trimmedSearch && (
        <section
          className="bg-white border border-blue-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3"
          data-testid="arena-search-results"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-900">
              Kết quả nhanh cho “{searchQuery.trim()}” ({quickSearchMatches.length} câu tiêu biểu)
            </div>
            <button
              type="button"
              onClick={() => onOpenStudyWithSearch(searchQuery.trim())}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Mở toàn bộ trong Góc Ôn Tập
            </button>
          </div>

          {quickSearchMatches.length === 0 ? (
            <p className="text-xs text-slate-500">
              Không tìm thấy câu hỏi nào khớp với từ khóa này trong 575 câu A1/A2.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {quickSearchMatches.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <span className="font-bold text-slate-700">{item.level}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.kindLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{COGNITIVE_LABELS[item.cognitive]}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                      {item.title}
                    </div>
                    <div className="text-xs text-emerald-700 font-medium truncate">
                      Đáp án: {item.answer}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakEnglish(item.spoken, false, true)}
                    aria-label={`Nghe phát âm ${item.title}`}
                    className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 6-Mode Bento Grid (3 columns x 2 rows on xl desktop) */}
      <section
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
        aria-label="6 chế độ luyện thi và mini-game"
        data-testid="bento-modes-grid"
      >
        {/* Card 01: Đấu trí với Boss (Grammar Boss Battle) */}
        <article
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-blue-300 hover:shadow-[0_6px_16px_rgba(15,23,42,0.05)] transition-all flex flex-col justify-between gap-4"
          data-testid="card-boss-battle"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <AcademicModeEmblem mode="bossBattle" />
              <div className="text-right text-[11px] font-mono tabular-nums text-slate-500">
                <div className="inline-flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  <span>Kỷ lục {level}</span>
                </div>
                <div className="font-bold text-slate-900 text-xs mt-0.5">{bestBoss}</div>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 font-medium">
                Part III · Ngữ pháp &amp; Từ vựng · {poolCounts.mcq} câu
              </div>
              <h2 className="font-display text-[17px] font-bold text-slate-900 mt-1 leading-snug">
                01. ĐẤU TRÍ VỚI BOSS
              </h2>
              <p className="text-[13px] text-slate-600 leading-relaxed mt-1.5">
                Đấu đối kháng 1v1 với Boss Ngữ pháp — trả lời nhanh tung đòn chí mạng!
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              data-start="true"
              disabled={poolCounts.mcq === 0}
              onClick={() => onStartMode('bossBattle')}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              <span>Khiêu chiến Boss ⚔️</span>
            </button>
          </div>
        </article>

        {/* Card 02: Đố vui tốc độ */}
        <article className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-amber-300 hover:shadow-[0_6px_16px_rgba(15,23,42,0.05)] transition-all flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <AcademicModeEmblem mode="speedQuiz" />
              <div className="text-right text-[11px] font-mono tabular-nums text-slate-500">
                <div className="inline-flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  <span>Kỷ lục {level}</span>
                </div>
                <div className="font-bold text-slate-900 text-xs mt-0.5">{bestSpeed}</div>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 font-medium">
                Trắc nghiệm phản xạ 12s/câu · {Math.min(15, poolCounts.mcq)} câu/lượt
              </div>
              <h2 className="font-display text-[17px] font-bold text-slate-900 mt-1 leading-snug">
                02. Đố vui tốc độ
              </h2>
              <p className="text-[13px] text-slate-600 leading-relaxed mt-1.5">
                Rèn phản xạ chọn đáp án chính xác dưới áp lực đếm ngược 12 giây mỗi câu, càng nhanh điểm càng cao.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={poolCounts.mcq === 0}
              onClick={() => onStartMode('speedQuiz')}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              <span>Vào phòng thi</span>
              <Zap className="w-4 h-4 text-amber-400" />
            </button>
          </div>
        </article>

        {/* Card 03: Nối cặp nhanh */}
        <article className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-emerald-300 hover:shadow-[0_6px_16px_rgba(15,23,42,0.05)] transition-all flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <AcademicModeEmblem mode="fastMatch" />
              <div className="text-right text-[11px] font-mono tabular-nums text-slate-500">
                <div className="inline-flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  <span>Kỷ lục {level}</span>
                </div>
                <div className="font-bold text-slate-900 text-xs mt-0.5">{bestMatch}</div>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 font-medium">
                Part II &amp; VI-VII · Biển báo &amp; Giao tiếp · {combinedMatchTotal} cặp
              </div>
              <h2 className="font-display text-[17px] font-bold text-slate-900 mt-1 leading-snug">
                03. Nối cặp nhanh
              </h2>
              <p className="text-[13px] text-slate-600 leading-relaxed mt-1.5">
                Ghép biển báo thông báo hoặc 5 cặp hội thoại giao tiếp trong 45 giây kèm phát âm tiếng Anh chuẩn.
              </p>
            </div>

            <div className="inline-flex p-0.5 bg-slate-100 rounded-lg" role="group" aria-label="Chủ đề nối cặp">
              <button
                type="button"
                aria-pressed={matchSubMode === 'signs'}
                onClick={() => onChangeMatchSubMode('signs')}
                className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  matchSubMode === 'signs'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Biển báo ({poolCounts.signs})
              </button>
              <button
                type="button"
                aria-pressed={matchSubMode === 'communication'}
                onClick={() => onChangeMatchSubMode('communication')}
                className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  matchSubMode === 'communication'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Giao tiếp ({poolCounts.communication})
              </button>
            </div>

            {activeMatchCount === 0 && (
              <p className="text-[11.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug">
                {matchSubMode === 'signs'
                  ? `Theo ma trận ${level}, Biển báo thuộc mức Hiểu — chọn "Tất cả" hoặc "Hiểu".`
                  : `Theo ma trận ${level}, Giao tiếp thuộc mức Vận dụng — chọn "Tất cả" hoặc "Vận dụng".`}
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={activeMatchCount === 0}
              onClick={() => onStartMode('fastMatch', matchSubMode)}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              <span>Ghép cặp nhanh</span>
              <ArrowLeftRight className="w-4 h-4 text-emerald-400" />
            </button>
          </div>
        </article>

        {/* Card 04: Xếp câu tốc độ */}
        <article className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-indigo-300 hover:shadow-[0_6px_16px_rgba(15,23,42,0.05)] transition-all flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <AcademicModeEmblem mode="scramble" />
              <div className="text-right text-[11px] font-mono tabular-nums text-slate-500">
                <div className="inline-flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  <span>Kỷ lục {level}</span>
                </div>
                <div className="font-bold text-slate-900 text-xs mt-0.5">{bestScramble}</div>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 font-medium">
                Part VII-VIII · Viết câu &amp; Cấu trúc · {poolCounts.scramble} câu
              </div>
              <h2 className="font-display text-[17px] font-bold text-slate-900 mt-1 leading-snug">
                04. Xếp câu tốc độ
              </h2>
              <p className="text-[13px] text-slate-600 leading-relaxed mt-1.5">
                Luyện ghép các thẻ từ bị xáo trộn thành câu tiếng Anh hoàn chỉnh chuẩn ngữ pháp trước khi hết giờ.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={poolCounts.scramble === 0}
              onClick={() => onStartMode('scramble')}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              <span>Xây dựng câu</span>
              <PenLine className="w-4 h-4 text-indigo-300" />
            </button>
          </div>
        </article>

        {/* Card 05 (MỚI): Thi thử chuẩn cấu trúc */}
        <article
          className="bg-white border border-blue-200/90 rounded-2xl p-5 shadow-[0_1px_3px_rgba(29,78,216,0.06)] hover:border-[#1D4ED8] hover:shadow-[0_6px_18px_rgba(29,78,216,0.08)] transition-all flex flex-col justify-between gap-4"
          data-testid="card-mock-exam"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <AcademicModeEmblem mode="mockExam" />
              <div className="text-right text-[11px] font-mono tabular-nums text-slate-500">
                <div className="text-[#1D4ED8] font-sans font-bold">Mới · Thang 10</div>
                <div className="font-bold text-slate-900 text-xs mt-0.5">
                  {bestMock10 ? `Cao nhất: ${bestMock10}/10` : '50 câu · 60 phút'}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 font-medium">
                50 câu · 60 phút · Chuẩn ma trận đề thi {level}
              </div>
              <h2 className="font-display text-[17px] font-bold text-slate-900 mt-1 leading-snug">
                05. Thi thử chuẩn cấu trúc
              </h2>
              <p className="text-[13px] text-slate-600 leading-relaxed mt-1.5">
                Mô phỏng đầy đủ 4 phần thi (Biển báo, Ngữ pháp, Giao tiếp, Viết câu), đồng hồ 60 phút, chấm thang 10 và đánh giá Đạt/Chưa đạt.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onStartMode('mockExam')}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>Làm đề thi thử</span>
            </button>
          </div>
        </article>

        {/* Card 06 (MỚI): Thử thách sinh tồn */}
        <article
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-rose-300 hover:shadow-[0_6px_16px_rgba(15,23,42,0.05)] transition-all flex flex-col justify-between gap-4"
          data-testid="card-survival"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <AcademicModeEmblem mode="survival" />
              <div className="text-right text-[11px] font-mono tabular-nums text-slate-500">
                <div className="text-rose-600 font-sans font-bold">Mới · 3 mạng</div>
                <div className="font-bold text-slate-900 text-xs mt-0.5">
                  {bestSurvival > 0 ? `Top ${level}: ${bestSurvival}` : `${survivalPoolSize} câu nguồn`}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 font-medium">
                Survival Challenge · Không giới hạn · Tăng tốc
              </div>
              <h2 className="font-display text-[17px] font-bold text-slate-900 mt-1 leading-snug">
                06. Thử thách sinh tồn
              </h2>
              <p className="text-[13px] text-slate-600 leading-relaxed mt-1.5">
                Trả lời liên tục không giới hạn số câu với 3 mạng, thời gian rút ngắn dần theo chuỗi combo để đua top bảng xếp hạng.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={survivalPoolSize === 0}
              onClick={() => onStartMode('survival')}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              <Flame className="w-4 h-4 text-rose-400" />
              <span>Thử thách ngay</span>
            </button>
          </div>
        </article>
      </section>

      {/* Keyboard Shortcuts Footer */}
      <footer className="mt-auto pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <kbd className="font-mono font-semibold text-slate-700 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px]">
              Enter
            </kbd>{' '}
            Tiếp tục
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <kbd className="font-mono font-semibold text-slate-700 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px]">
              A/B/C/D
            </kbd>{' '}
            Đáp án
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <kbd className="font-mono font-semibold text-slate-700 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px]">
              M
            </kbd>{' '}
            Nghe phát âm
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <kbd className="font-mono font-semibold text-slate-700 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px]">
              Esc
            </kbd>{' '}
            Tạm dừng
          </span>
        </div>
        <div className="font-mono text-[11px] text-slate-400 tabular-nums">
          Ngân hàng chuẩn: {levelTotals.A1} A1 + {levelTotals.A2} A2 = {levelTotals.all} câu
        </div>
      </footer>
    </div>
  );
};
