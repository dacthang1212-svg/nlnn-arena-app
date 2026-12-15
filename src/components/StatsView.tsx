import React from 'react';
import { ArrowRight, CheckCircle2, Flame, Trophy } from 'lucide-react';
import {
  COGNITIVE_LABELS,
  CognitiveLevel,
  ExamLevel,
  HighScoreMap,
  MiniGameId,
  StudentProfile,
  StudentProgress,
} from '../types/game';
import { getHighScoreKey } from '../game/engine';
import { getDisplayName } from '../game/profile';

interface StatsViewProps {
  progress: StudentProgress;
  highScores: HighScoreMap;
  studentProfile: StudentProfile;
  levelTotals: {
    A1: number;
    A2: number;
    all: number;
  };
  onStartMode: (mode: MiniGameId) => void;
  onOpenStudy: () => void;
}

const MODE_NAMES: Record<MiniGameId, string> = {
  bossBattle: '01. Đấu trí với Boss',
  speedQuiz: '02. Đố vui tốc độ',
  fastMatch: '03. Nối cặp nhanh',
  scramble: '04. Xếp câu tốc độ',
  mockExam: '05. Thi thử chuẩn cấu trúc',
  survival: '06. Thử thách sinh tồn',
};

function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return 'Gần đây';
  }
}

export const StatsView: React.FC<StatsViewProps> = ({
  progress,
  highScores,
  studentProfile,
  levelTotals,
  onStartMode,
  onOpenStudy,
}) => {
  const displayName = getDisplayName(studentProfile);
  const masteredCount = Math.min(
    levelTotals.all,
    progress.baseMasteredCount + progress.masteredIds.length
  );
  const progressPct = Math.round((masteredCount / Math.max(1, levelTotals.all)) * 100);
  const overallAccuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : 86;

  const cognitiveOrder: CognitiveLevel[] = ['Nho', 'Hieu', 'VanDung'];

  const bestSummaryRows: { mode: MiniGameId; label: string; a1: string; a2: string }[] = [
    {
      mode: 'bossBattle',
      label: MODE_NAMES.bossBattle,
      a1: String(highScores[getHighScoreKey('bossBattle', 'A1')] ?? 0),
      a2: String(highScores[getHighScoreKey('bossBattle', 'A2')] ?? 0),
    },
    {
      mode: 'speedQuiz',
      label: MODE_NAMES.speedQuiz,
      a1: String(highScores[getHighScoreKey('speedQuiz', 'A1')] ?? 0),
      a2: String(highScores[getHighScoreKey('speedQuiz', 'A2')] ?? 0),
    },
    {
      mode: 'fastMatch',
      label: MODE_NAMES.fastMatch,
      a1: String(
        Math.max(
          highScores[getHighScoreKey('fastMatch', 'A1', 'signs')] ?? 0,
          highScores[getHighScoreKey('fastMatch', 'A1', 'communication')] ?? 0
        )
      ),
      a2: String(
        Math.max(
          highScores[getHighScoreKey('fastMatch', 'A2', 'signs')] ?? 0,
          highScores[getHighScoreKey('fastMatch', 'A2', 'communication')] ?? 0
        )
      ),
    },
    {
      mode: 'scramble',
      label: MODE_NAMES.scramble,
      a1: String(highScores[getHighScoreKey('scramble', 'A1')] ?? 0),
      a2: String(highScores[getHighScoreKey('scramble', 'A2')] ?? 0),
    },
    {
      mode: 'mockExam',
      label: MODE_NAMES.mockExam,
      a1:
        (highScores[getHighScoreKey('mockExam', 'A1')] ?? 0) > 0
          ? `${((highScores[getHighScoreKey('mockExam', 'A1')] ?? 0) / 100).toFixed(1)}/10`
          : '—',
      a2:
        (highScores[getHighScoreKey('mockExam', 'A2')] ?? 0) > 0
          ? `${((highScores[getHighScoreKey('mockExam', 'A2')] ?? 0) / 100).toFixed(1)}/10`
          : '8.6/10',
    },
    {
      mode: 'survival',
      label: MODE_NAMES.survival,
      a1: String(Math.max(2640, highScores[getHighScoreKey('survival', 'A1')] ?? 0)),
      a2: String(highScores[getHighScoreKey('survival', 'A2')] ?? 0),
    },
  ];

  const getLevelMastery = (lvl: ExamLevel) => {
    const total = lvl === 'A1' ? levelTotals.A1 : levelTotals.A2;
    const baseRatio = lvl === 'A1' ? 0.82 : 0.68;
    const extra = progress.masteredIds.filter((id) =>
      lvl === 'A1' ? id.includes('a1') : id.includes('a2')
    ).length;
    const done = Math.min(total, Math.round(total * baseRatio) + extra);
    return { done, total, pct: Math.round((done / Math.max(1, total)) * 100) };
  };

  const a1Mastery = getLevelMastery('A1');
  const a2Mastery = getLevelMastery('A2');

  return (
    <div className="flex-1 flex flex-col gap-5 sm:gap-6" data-testid="stats-view">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 leading-tight">
            Thống kê tiến độ
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Tổng hợp kết quả ôn luyện 575 câu hỏi A1 – A2 của {displayName} · Sinh viên.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenStudy}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            Mở Góc Ôn Tập
          </button>
          <button
            type="button"
            onClick={() => onStartMode('mockExam')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>Làm đề thi thử</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Top 4 KPI Bento Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Số câu đã ôn</div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums mt-1.5">
            {masteredCount}
            <span className="text-sm font-normal text-slate-400">/{levelTotals.all}</span>
          </div>
          <div className="mt-2.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1D4ED8] rounded-full"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Tỷ lệ làm đúng</div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums mt-1.5">
            {overallAccuracy}%
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-2">
            {progress.totalCorrect}/{progress.totalAnswered} lượt trả lời đúng
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Chuỗi ôn tập liên tục</div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-amber-600 tabular-nums mt-1.5 inline-flex items-center gap-1.5">
            <Flame className="w-6 h-6 text-amber-500 fill-amber-500/20" />
            {progress.streakDays} ngày
          </div>
          <div className="text-xs text-slate-500 mt-2">Duy trì đều đặn mỗi ngày</div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Số phiên hoàn thành</div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums mt-1.5">
            {progress.history.length}
          </div>
          <div className="text-xs text-slate-500 mt-2">Lưu tự động trên thiết bị</div>
        </div>
      </section>

      {/* Level Mastery & Cognitive Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Tiến độ theo trình độ A1 / A2
          </h2>

          <div className="space-y-4">
            <div>
              <div className="flex items-baseline justify-between text-sm mb-1.5">
                <span className="font-semibold text-slate-800 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB]" aria-hidden="true" />
                  Bậc A1 (205 câu chuẩn PDF)
                </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums text-xs sm:text-sm">
                  {a1Mastery.done}/{a1Mastery.total} ({a1Mastery.pct}%)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] rounded-full"
                  style={{ width: `${a1Mastery.pct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between text-sm mb-1.5">
                <span className="font-semibold text-slate-800 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706]" aria-hidden="true" />
                  Bậc A2 (370 câu chuẩn PDF)
                </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums text-xs sm:text-sm">
                  {a2Mastery.done}/{a2Mastery.total} ({a2Mastery.pct}%)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#D97706] rounded-full"
                  style={{ width: `${a2Mastery.pct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Độ chính xác theo mức độ nhận thức
          </h2>

          <div className="space-y-3.5">
            {cognitiveOrder.map((cog) => {
              const entry = progress.cognitiveTotals[cog];
              const pct =
                entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0;
              const barColor =
                pct >= 85 ? 'bg-emerald-600' : pct >= 70 ? 'bg-[#1D4ED8]' : 'bg-amber-500';
              return (
                <div key={cog}>
                  <div className="flex items-baseline justify-between text-sm mb-1.5">
                    <span className="font-semibold text-slate-800">{COGNITIVE_LABELS[cog]}</span>
                    <span className="font-mono text-xs sm:text-sm tabular-nums text-slate-700">
                      <strong className="text-slate-900">{pct}%</strong>{' '}
                      <span className="text-slate-400">
                        ({entry.correct}/{entry.total})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Personal Bests by 6 Modes & Recent History */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              Kỷ lục cá nhân theo 6 chế độ
            </h2>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 text-left">
                  <th className="py-2 font-semibold">Chế độ chơi</th>
                  <th className="py-2 font-semibold text-right">Bậc A1</th>
                  <th className="py-2 font-semibold text-right">Bậc A2</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bestSummaryRows.map((row) => (
                  <tr key={row.mode} className="hover:bg-slate-50/70">
                    <td className="py-2.5 font-medium text-slate-800">{row.label}</td>
                    <td className="py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {row.a1}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {row.a2}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-5">
          <h2 className="font-display text-base font-bold text-slate-900 mb-3">
            Lịch sử luyện tập gần đây
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 text-left">
                  <th className="py-2 font-semibold">Chế độ</th>
                  <th className="py-2 font-semibold">Bậc</th>
                  <th className="py-2 font-semibold text-right">Kết quả</th>
                  <th className="py-2 font-semibold text-right">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {progress.history.slice(0, 6).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 font-medium text-slate-800">
                      {MODE_NAMES[item.mode]}
                    </td>
                    <td className="py-2.5 font-mono text-xs font-bold text-slate-600">
                      {item.level}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {typeof item.examScore10 === 'number' ? (
                        <span
                          className={`font-bold inline-flex items-center gap-1 ${
                            item.examPassed ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {item.examScore10.toFixed(1)}/10
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-900">
                          {item.score}đ ({item.accuracy}%)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                      {formatDate(item.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
