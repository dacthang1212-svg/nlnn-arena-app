import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, Star, Volume2, X } from 'lucide-react';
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
import { computeProgressPercent } from '../game/animations';
import { formatPromptForSpeech, getHighScoreKey } from '../game/engine';
import { formatExamScore10, MOCK_EXAM_SPECS } from '../game/modesEngine';
import { getGreetingHeadline } from '../game/profile';
import { speakEnglish } from '../game/sound';
import { ModeIcon3D } from './ModeIcons3D';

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

function RecordBadge({ level, score }: { level: ExamLevel; score: number }) {
  return (
    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-50/95 border border-amber-200/80 text-[11px] font-semibold text-amber-900 shrink-0 whitespace-nowrap">
      <Star className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />
      <span>Kỷ lục {level}:</span>
      <span className="font-mono font-extrabold text-amber-950 tabular-nums">
        {score.toLocaleString('vi-VN')}
      </span>
    </div>
  );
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
  const bestMock10 = bestMockRaw > 0 ? formatExamScore10(bestMockRaw / 100) : null;
  const mockSpec = MOCK_EXAM_SPECS[level];
  const bestSurvival = highScores[getHighScoreKey('survival', level)] ?? 0;

  const activeMatchCount =
    matchSubMode === 'signs' ? poolCounts.signs : poolCounts.communication;
  const combinedMatchTotal = poolCounts.signs + poolCounts.communication;

  const masteredCount = Math.min(
    levelTotals.all,
    progress.baseMasteredCount + progress.masteredIds.length
  );
  const progressPct = computeProgressPercent(masteredCount, levelTotals.all);
  const [animatedProgressPct, setAnimatedProgressPct] = useState(0);

  useEffect(() => {
    setAnimatedProgressPct(0);
    let innerRaf = 0;
    const outerRaf = window.requestAnimationFrame(() => {
      innerRaf = window.requestAnimationFrame(() => {
        setAnimatedProgressPct(progressPct);
      });
    });
    return () => {
      window.cancelAnimationFrame(outerRaf);
      window.cancelAnimationFrame(innerRaf);
    };
  }, [progressPct]);

  const overallAccuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : 86;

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
    <div className="flex-1 flex flex-col gap-5">
      {/* 1. Royal Blue -> Warm Cream Gold Hero Greeting Banner with 3 Glassmorphism Stat Pills */}
      <header
        data-testid="hero-greeting-banner"
        className="relative overflow-hidden rounded-[22px] border border-amber-300/85 ring-1 ring-amber-200/50 px-5 sm:px-7 py-5 sm:py-6 shadow-[0_16px_38px_-14px_rgba(29,78,216,0.36)]"
        style={{
          background:
            'linear-gradient(112deg, #1D4ED8 0%, #2563EB 44%, #3B82F6 68%, #93C5FD 84%, #FEF3C7 100%)',
        }}
      >
        {/* Subtle decorative light sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 w-72 h-72 rounded-full bg-amber-100/45 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 w-64 h-64 rounded-full bg-sky-300/20 blur-2xl"
        />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Left Greeting Copy + Animated Learning Progress Bar */}
          <div className="min-w-0 flex-1 max-w-xl">
            <h1
              className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-white leading-tight drop-shadow-[0_1px_2px_rgba(15,23,42,0.22)] text-balance"
              data-testid="lobby-greeting"
            >
              {getGreetingHeadline(studentProfile)}
            </h1>
            <p className="text-sm font-medium text-blue-50/95 mt-1">
              Chào mừng bạn đến với NLNN Arena
            </p>

            {/* Animated Progress Bar (0% -> actual% with traveling light sheen) */}
            <div className="mt-3 max-w-md" data-testid="hero-progress-bar" data-progress-pct={progressPct}>
              <div className="flex items-center justify-between text-[11px] font-semibold text-blue-50/95 mb-1">
                <span>Tiến độ chinh phục ngân hàng {levelTotals.all} câu</span>
                <span className="font-mono font-extrabold text-amber-200 tabular-nums">
                  {animatedProgressPct}%
                </span>
              </div>
              <div
                className="h-2.5 w-full rounded-full bg-slate-950/25 border border-white/25 overflow-hidden p-[1px]"
                role="progressbar"
                aria-label="Tiến độ học tập NLNN Arena"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  data-testid="hero-progress-fill"
                  className="progress-shimmer-bar h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-300 shadow-[0_0_12px_rgba(251,191,36,0.75)] transition-[width] duration-1000 ease-out"
                  style={{ width: `${animatedProgressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Right 3 Glassmorphism Stat Cards */}
          <div
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0"
            data-testid="student-metrics-strip"
          >
            <div className="rounded-2xl bg-slate-900/22 backdrop-blur-md border border-white/40 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.38)] flex sm:flex-col items-center sm:items-start justify-between gap-2">
              <span className="text-[11px] font-semibold text-white/95 whitespace-nowrap">
                Tiến độ
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-300 to-yellow-200 text-amber-950 font-mono text-xs font-extrabold tabular-nums shadow-xs whitespace-nowrap">
                {masteredCount}/{levelTotals.all} câu
              </span>
            </div>

            <div className="rounded-2xl bg-slate-900/22 backdrop-blur-md border border-white/40 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.38)] flex sm:flex-col items-center sm:items-start justify-between gap-2">
              <span className="text-[11px] font-semibold text-white/95 whitespace-nowrap">
                Độ chính xác
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-300 to-yellow-200 text-amber-950 font-mono text-xs font-extrabold tabular-nums shadow-xs whitespace-nowrap">
                {overallAccuracy}%
              </span>
            </div>

            <div className="rounded-2xl bg-slate-900/22 backdrop-blur-md border border-white/40 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.38)] flex sm:flex-col items-center sm:items-start justify-between gap-2">
              <span className="text-[11px] font-semibold text-white/95 whitespace-nowrap">
                Chuỗi học
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-orange-300 via-amber-300 to-yellow-200 text-amber-950 font-mono text-xs font-extrabold tabular-nums shadow-xs whitespace-nowrap">
                <span aria-hidden="true">🔥</span>
                <span>{progress.streakDays} ngày</span>
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Floating Level Cards + Rounded Search & 4 Cognitive Filter Buttons */}
      <section
        className="flex flex-col xl:flex-row xl:items-center justify-between gap-3"
        aria-label="Bộ lọc trình độ, mức độ nhận thức và tìm kiếm"
      >
        {/* Left: 2 Elevated Level Cards (A1 Blue / A2 Amber) */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0"
          role="group"
          aria-label="Chọn trình độ A1 hoặc A2"
        >
          <button
            type="button"
            aria-pressed={level === 'A1'}
            onClick={() => onChangeLevel('A1')}
            className={`min-h-[46px] px-4 py-2.5 rounded-2xl text-xs sm:text-[13.5px] font-bold inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap border ${
              level === 'A1'
                ? 'bg-white border-[#2563EB] ring-2 ring-blue-500/20 text-slate-900 shadow-[0_8px_18px_-8px_rgba(37,99,235,0.38)]'
                : 'bg-white/80 border-slate-200/90 text-slate-600 hover:bg-white hover:border-blue-300 hover:text-slate-900 shadow-2xs'
            }`}
          >
            <span
              className="w-3 h-3 rounded-[4px] bg-[#2563EB] shadow-[0_0_0_2px_rgba(37,99,235,0.18)] shrink-0"
              aria-hidden="true"
            />
            <span>Bậc A1 — {levelTotals.A1} câu hỏi</span>
          </button>

          <button
            type="button"
            aria-pressed={level === 'A2'}
            onClick={() => onChangeLevel('A2')}
            className={`min-h-[46px] px-4 py-2.5 rounded-2xl text-xs sm:text-[13.5px] font-bold inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap border ${
              level === 'A2'
                ? 'bg-white border-[#D97706] ring-2 ring-amber-500/20 text-slate-900 shadow-[0_8px_18px_-8px_rgba(217,119,6,0.36)]'
                : 'bg-white/80 border-slate-200/90 text-slate-600 hover:bg-white hover:border-amber-300 hover:text-slate-900 shadow-2xs'
            }`}
          >
            <span
              className="w-3 h-3 rounded-[4px] bg-[#D97706] shadow-[0_0_0_2px_rgba(217,119,6,0.2)] shrink-0"
              aria-hidden="true"
            />
            <span>Bậc A2 — {levelTotals.A2} câu hỏi</span>
          </button>
        </div>

        {/* Right: Rounded Search Box + 4 Cognitive Level Filters */}
        <div className="flex flex-col md:flex-row md:items-center gap-2.5 flex-1 xl:justify-end">
          <div className="relative flex-1 xl:max-w-[260px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Tìm kiếm từ khóa, dạng bài..."
              aria-label="Tìm kiếm từ khóa, dạng bài trong ngân hàng 575 câu hỏi"
              className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-full border border-slate-200/90 bg-white/95 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/15 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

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
                  : COGNITIVE_FILTER_LABELS[opt];
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeCognitive(opt)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap border ${
                    active
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] border-[#1D4ED8] text-white shadow-[0_6px_14px_-4px_rgba(29,78,216,0.45)]'
                      : 'bg-white/90 border-slate-200/90 text-slate-600 hover:text-[#1D4ED8] hover:border-blue-300 hover:bg-blue-50/50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Instant Search Preview Drawer (when user searches from Arena) */}
      {trimmedSearch && (
        <section
          className="bg-white/95 backdrop-blur-md border border-blue-200 rounded-2xl p-4 sm:p-5 shadow-[0_8px_24px_-10px_rgba(37,99,235,0.16)] space-y-3"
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
                    className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. 6-Mode 3D Tactile Bento Grid (3 columns x 2 rows on xl desktop) */}
      <section
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
        aria-label="6 chế độ luyện thi và mini-game"
        data-testid="bento-modes-grid"
      >
        {/* Card 01: 01. ĐẤU TRÍ VỚI BOSS */}
        <article
          className="animate-stagger-card bg-white/95 border border-white/90 ring-1 ring-slate-200/80 rounded-2xl p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.1)] hover:-translate-y-1 hover:ring-rose-300/80 hover:shadow-[0_18px_36px_-14px_rgba(244,63,94,0.2)] transition-all duration-200 flex flex-col justify-between gap-4"
          style={{ animationDelay: '0ms' }}
          data-stagger-index={0}
          data-testid="card-boss-battle"
        >
          <div className="space-y-3">
            <div className="flex items-start gap-3.5">
              <ModeIcon3D mode="bossBattle" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <RecordBadge level={level} score={bestBoss} />
                </div>
                <h2 className="font-display text-[16px] font-extrabold text-slate-900 leading-snug tracking-tight">
                  01. ĐẤU TRÍ VỚI BOSS
                </h2>
                <div className="text-[11.5px] text-slate-500 font-medium leading-snug">
                  Part III · Ngữ pháp &amp; Từ vựng · {poolCounts.mcq} câu
                </div>
              </div>
            </div>

            <p className="text-[13px] text-slate-600 leading-relaxed">
              Đấu đối kháng 1v1 với Boss Ngữ pháp — trả lời nhanh tung đòn chí mạng!
            </p>
          </div>

          <button
            type="button"
            data-start="true"
            disabled={poolCounts.mcq === 0}
            onClick={() => onStartMode('bossBattle')}
            className="btn-3d btn-3d-boss w-full min-h-[44px] px-4 py-2.5 rounded-xl text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            <span>Khiêu chiến Boss ⚔️</span>
          </button>
        </article>

        {/* Card 02: 02. ĐỐ VUI TỐC ĐỘ */}
        <article
          className="animate-stagger-card bg-white/95 border border-white/90 ring-1 ring-slate-200/80 rounded-2xl p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.1)] hover:-translate-y-1 hover:ring-blue-300/80 hover:shadow-[0_18px_36px_-14px_rgba(37,99,235,0.2)] transition-all duration-200 flex flex-col justify-between gap-4"
          style={{ animationDelay: '60ms' }}
          data-stagger-index={1}
          data-testid="card-speed-quiz"
        >
          <div className="space-y-3">
            <div className="flex items-start gap-3.5">
              <ModeIcon3D mode="speedQuiz" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <RecordBadge level={level} score={bestSpeed} />
                </div>
                <h2 className="font-display text-[16px] font-extrabold text-slate-900 leading-snug tracking-tight">
                  02. ĐỐ VUI TỐC ĐỘ
                </h2>
                <div className="text-[11.5px] text-slate-500 font-medium leading-snug">
                  Trắc nghiệm 12s/câu · {Math.min(15, poolCounts.mcq)} câu/lượt
                </div>
              </div>
            </div>

            <p className="text-[13px] text-slate-600 leading-relaxed">
              Rèn phản xạ chọn đáp án chính xác dưới áp lực đếm ngược 12 giây mỗi câu, càng nhanh điểm càng cao.
            </p>
          </div>

          <button
            type="button"
            disabled={poolCounts.mcq === 0}
            onClick={() => onStartMode('speedQuiz')}
            className="btn-3d btn-3d-blue w-full min-h-[44px] px-4 py-2.5 rounded-xl text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            <span>Vào phòng thi ⚡</span>
          </button>
        </article>

        {/* Card 03: 03. NỐI CẶP NHANH */}
        <article
          className="animate-stagger-card bg-white/95 border border-white/90 ring-1 ring-slate-200/80 rounded-2xl p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.1)] hover:-translate-y-1 hover:ring-emerald-300/80 hover:shadow-[0_18px_36px_-14px_rgba(16,185,129,0.2)] transition-all duration-200 flex flex-col justify-between gap-4"
          style={{ animationDelay: '120ms' }}
          data-stagger-index={2}
          data-testid="card-fast-match"
        >
          <div className="space-y-3">
            <div className="flex items-start gap-3.5">
              <ModeIcon3D mode="fastMatch" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <RecordBadge level={level} score={bestMatch} />
                </div>
                <h2 className="font-display text-[16px] font-extrabold text-slate-900 leading-snug tracking-tight">
                  03. NỐI CẶP NHANH
                </h2>
                <div className="text-[11.5px] text-slate-500 font-medium leading-snug">
                  Part II &amp; VI-VII · {combinedMatchTotal} cặp
                </div>
              </div>
            </div>

            <p className="text-[13px] text-slate-600 leading-relaxed">
              Ghép biển báo thông báo hoặc 5 cặp hội thoại giao tiếp trong 45 giây kèm phát âm tiếng Anh chuẩn.
            </p>

            <div className="inline-flex p-0.5 bg-slate-100/90 rounded-lg border border-slate-200/70" role="group" aria-label="Chủ đề nối cặp">
              <button
                type="button"
                aria-pressed={matchSubMode === 'signs'}
                onClick={() => onChangeMatchSubMode('signs')}
                className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  matchSubMode === 'signs'
                    ? 'bg-white text-emerald-800 shadow-xs'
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
                    ? 'bg-white text-emerald-800 shadow-xs'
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

          <button
            type="button"
            disabled={activeMatchCount === 0}
            onClick={() => onStartMode('fastMatch', matchSubMode)}
            className="btn-3d btn-3d-emerald w-full min-h-[44px] px-4 py-2.5 rounded-xl text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            <span>Ghép cặp nhanh ⇄</span>
          </button>
        </article>

        {/* Card 04: 04. XẾP CÂU TỐC ĐỘ */}
        <article
          className="animate-stagger-card bg-white/95 border border-white/90 ring-1 ring-slate-200/80 rounded-2xl p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.1)] hover:-translate-y-1 hover:ring-indigo-300/80 hover:shadow-[0_18px_36px_-14px_rgba(99,102,241,0.2)] transition-all duration-200 flex flex-col justify-between gap-4"
          style={{ animationDelay: '180ms' }}
          data-stagger-index={3}
          data-testid="card-scramble"
        >
          <div className="space-y-3">
            <div className="flex items-start gap-3.5">
              <ModeIcon3D mode="scramble" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <RecordBadge level={level} score={bestScramble} />
                </div>
                <h2 className="font-display text-[16px] font-extrabold text-slate-900 leading-snug tracking-tight">
                  04. XẾP CÂU TỐC ĐỘ
                </h2>
                <div className="text-[11.5px] text-slate-500 font-medium leading-snug">
                  Part VII-VIII · Viết câu · {poolCounts.scramble} câu
                </div>
              </div>
            </div>

            <p className="text-[13px] text-slate-600 leading-relaxed">
              Luyện ghép các thẻ từ bị xáo trộn thành câu tiếng Anh hoàn chỉnh chuẩn ngữ pháp trước khi hết giờ.
            </p>
          </div>

          <button
            type="button"
            disabled={poolCounts.scramble === 0}
            onClick={() => onStartMode('scramble')}
            className="btn-3d btn-3d-indigo w-full min-h-[44px] px-4 py-2.5 rounded-xl text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            <span>Xây dựng câu ✍️</span>
          </button>
        </article>

        {/* Card 05: 05. THI THỬ CHUẨN CẤU TRÚC */}
        <article
          className="animate-stagger-card bg-white/95 border border-amber-200/90 ring-1 ring-amber-200/70 rounded-2xl p-5 shadow-[0_8px_24px_-12px_rgba(217,119,6,0.16)] hover:-translate-y-1 hover:ring-amber-400/80 hover:shadow-[0_18px_36px_-14px_rgba(245,158,11,0.24)] transition-all duration-200 flex flex-col justify-between gap-4"
          style={{ animationDelay: '240ms' }}
          data-stagger-index={4}
          data-testid="card-mock-exam"
        >
          <div className="space-y-3">
            <div className="flex items-start gap-3.5">
              <ModeIcon3D mode="mockExam" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-200/90 to-yellow-100 border border-amber-300 text-[10px] font-extrabold tracking-wide text-amber-950 whitespace-nowrap">
                    CHUẨN ĐỀ THI · MỚI
                  </span>
                </div>
                <h2 className="font-display text-[16px] font-extrabold text-slate-900 leading-snug tracking-tight">
                  05. THI THỬ CHUẨN CẤU TRÚC
                </h2>
                <div
                  className="text-[11.5px] text-slate-600 font-semibold leading-snug font-mono tabular-nums"
                  data-testid="card-mock-exam-meta"
                >
                  {mockSpec.summaryLine}
                  {bestMock10 ? ` · Cao nhất: ${bestMock10}/10` : ''}
                </div>
              </div>
            </div>

            <p className="text-[13px] text-slate-600 leading-relaxed">
              {level === 'A1'
                ? 'Đề chuẩn bậc A1 gồm đủ 7 Part (Listening, Biển báo, Ngữ pháp, Đọc hiểu 3–4, Giao tiếp, Viết câu), đồng giá 0,2đ/câu trên thang 10.'
                : 'Đề chuẩn bậc A2 gồm đủ 8 Part (Listening, Biển báo, 30 câu Ngữ pháp, Đọc hiểu 3–4, Giao tiếp 1–2, 10 câu Viết), chấm trọng số thang 10.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onStartMode('mockExam')}
            className="btn-3d btn-3d-amber w-full min-h-[44px] px-4 py-2.5 rounded-xl text-amber-950 text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>Làm đề thi thử 📝</span>
          </button>
        </article>

        {/* Card 06: 06. THỬ THÁCH SINH TỒN */}
        <article
          className="animate-stagger-card bg-white/95 border border-white/90 ring-1 ring-slate-200/80 rounded-2xl p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.1)] hover:-translate-y-1 hover:ring-orange-300/80 hover:shadow-[0_18px_36px_-14px_rgba(234,88,12,0.2)] transition-all duration-200 flex flex-col justify-between gap-4"
          style={{ animationDelay: '300ms' }}
          data-stagger-index={5}
          data-testid="card-survival"
        >
          <div className="space-y-3">
            <div className="flex items-start gap-3.5">
              <ModeIcon3D mode="survival" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <RecordBadge level={level} score={bestSurvival} />
                </div>
                <h2 className="font-display text-[16px] font-extrabold text-slate-900 leading-snug tracking-tight">
                  06. THỬ THÁCH SINH TỒN
                </h2>
                <div className="text-[11.5px] text-slate-500 font-medium leading-snug">
                  Survival · 3 mạng · {survivalPoolSize} câu nguồn
                </div>
              </div>
            </div>

            <p className="text-[13px] text-slate-600 leading-relaxed">
              Trả lời liên tục không giới hạn số câu với 3 mạng, thời gian rút ngắn dần theo chuỗi combo để lập kỷ lục cá nhân.
            </p>
          </div>

          <button
            type="button"
            disabled={survivalPoolSize === 0}
            onClick={() => onStartMode('survival')}
            className="btn-3d btn-3d-fire w-full min-h-[44px] px-4 py-2.5 rounded-xl text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            <span>Thử thách ngay 🔥</span>
          </button>
        </article>
      </section>

      {/* 4. Compact 3D Keycap Keyboard Shortcuts Footer (desktop shortcuts hidden on small touch screens) */}
      <footer
        className="mt-auto pt-3 border-t border-blue-100/90 flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-500"
        data-testid="shortcuts-footer"
      >
        <div className="hidden md:flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="kbd-3d">Enter</kbd>
            <span>Tiếp tục</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="kbd-3d">A/B/C/D</kbd>
            <span>Đáp án</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="kbd-3d">M</kbd>
            <span>Nghe phát âm</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="kbd-3d">Esc</kbd>
            <span>Tạm dừng</span>
          </span>
        </div>

        <div className="font-mono text-[11px] font-medium text-slate-400 tabular-nums">
          Ngân hàng chuẩn: {levelTotals.A1} A1 + {levelTotals.A2} A2 = {levelTotals.all} câu
        </div>
      </footer>
    </div>
  );
};
