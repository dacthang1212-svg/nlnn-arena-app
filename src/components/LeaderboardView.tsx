import React, { useMemo, useState } from 'react';
import { Award, Clock, Flame, Medal, Pencil, Trophy } from 'lucide-react';
import {
  ExamLevel,
  LeaderboardEntry,
  MiniGameId,
  StudentProfile,
} from '../types/game';
import {
  formatDurationShort,
  getDisplayName,
  MODE_DISPLAY_LABELS,
} from '../game/profile';

interface LeaderboardViewProps {
  studentProfile: StudentProfile;
  userEntries: LeaderboardEntry[];
  onStartMode: (mode: MiniGameId) => void;
  onOpenEditName: () => void;
}

type LeaderboardTab = 'all' | 'mockExam' | 'survival' | 'speedQuiz' | 'bossBattle';
type LevelFilter = 'ALL' | ExamLevel;

interface RankedRow extends LeaderboardEntry {
  subtitle: string;
}

const PEER_RECORDS: RankedRow[] = [
  {
    id: 'peer-mock-a2-1',
    studentName: 'Nguyễn Minh Anh',
    subtitle: 'K65 · Công nghệ thông tin',
    mode: 'mockExam',
    level: 'A2',
    score: 940,
    examScore10: 9.4,
    accuracy: 94,
    durationSec: 2140,
    completedAt: Date.now() - 86400_000 * 2,
  },
  {
    id: 'peer-mock-a1-2',
    studentName: 'Lê Thảo Vy',
    subtitle: 'K66 · Quản trị kinh doanh',
    mode: 'mockExam',
    level: 'A1',
    score: 880,
    examScore10: 8.8,
    accuracy: 88,
    durationSec: 1890,
    completedAt: Date.now() - 86400_000 * 3,
  },
  {
    id: 'peer-mock-a2-3',
    studentName: 'Trần Hoàng Nam',
    subtitle: 'K65 · Kinh tế quốc tế',
    mode: 'mockExam',
    level: 'A2',
    score: 840,
    examScore10: 8.4,
    accuracy: 84,
    durationSec: 2410,
    completedAt: Date.now() - 86400_000 * 4,
  },
  {
    id: 'peer-surv-a2-1',
    studentName: 'Nguyễn Minh Anh',
    subtitle: 'K65 · Công nghệ thông tin',
    mode: 'survival',
    level: 'A2',
    score: 4120,
    accuracy: 93,
    durationSec: 345,
    completedAt: Date.now() - 86400_000 * 1,
  },
  {
    id: 'peer-surv-a1-2',
    studentName: 'Phạm Gia Huy',
    subtitle: 'K65 · Điện – Điện tử',
    mode: 'survival',
    level: 'A1',
    score: 2980,
    accuracy: 87,
    durationSec: 268,
    completedAt: Date.now() - 86400_000 * 2,
  },
  {
    id: 'peer-speed-a2-1',
    studentName: 'Trần Hoàng Nam',
    subtitle: 'K65 · Kinh tế quốc tế',
    mode: 'speedQuiz',
    level: 'A2',
    score: 2650,
    accuracy: 93,
    durationSec: 88,
    completedAt: Date.now() - 86400_000 * 1,
  },
  {
    id: 'peer-speed-a1-2',
    studentName: 'Đỗ Ngọc Hân',
    subtitle: 'K66 · Kế toán kiểm toán',
    mode: 'speedQuiz',
    level: 'A1',
    score: 2210,
    accuracy: 87,
    durationSec: 96,
    completedAt: Date.now() - 86400_000 * 3,
  },
  {
    id: 'peer-boss-a1-1',
    studentName: 'Vũ Đức Mạnh',
    subtitle: 'K67 · Cơ khí chế tạo',
    mode: 'bossBattle',
    level: 'A1',
    score: 2150,
    accuracy: 92,
    durationSec: 68,
    completedAt: Date.now() - 86400_000 * 2,
  },
  {
    id: 'peer-boss-a2-2',
    studentName: 'Lê Thảo Vy',
    subtitle: 'K66 · Quản trị kinh doanh',
    mode: 'bossBattle',
    level: 'A2',
    score: 2480,
    accuracy: 88,
    durationSec: 86,
    completedAt: Date.now() - 86400_000 * 4,
  },
];

function formatDateCompact(ts: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return 'Vừa xong';
  }
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  studentProfile,
  userEntries,
  onStartMode,
  onOpenEditName,
}) => {
  const [boardTab, setBoardTab] = useState<LeaderboardTab>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');

  const displayName = getDisplayName(studentProfile);

  const rankedRows = useMemo<RankedRow[]>(() => {
    const normalizedUserRows: RankedRow[] = userEntries.map((entry) => ({
      ...entry,
      studentName: displayName,
      subtitle: `Sinh viên · ${formatDateCompact(entry.completedAt)}`,
      isCurrentUser: true,
    }));

    const combined: RankedRow[] = [...PEER_RECORDS, ...normalizedUserRows].filter((row) => {
      if (levelFilter !== 'ALL' && row.level !== levelFilter) return false;
      if (boardTab !== 'all' && row.mode !== boardTab) return false;
      return true;
    });

    combined.sort((a, b) => {
      if (boardTab === 'mockExam') {
        const aVal = a.examScore10 ?? a.score / 100;
        const bVal = b.examScore10 ?? b.score / 100;
        if (bVal !== aVal) return bVal - aVal;
        return a.durationSec - b.durationSec;
      }
      if (b.score !== a.score) return b.score - a.score;
      return a.durationSec - b.durationSec;
    });

    return combined;
  }, [boardTab, displayName, levelFilter, userEntries]);

  const userBestRankIndex = rankedRows.findIndex((r) => r.isCurrentUser);
  const topThree = rankedRows.slice(0, 3);

  const formatMetric = (row: RankedRow) => {
    if (row.mode === 'mockExam') {
      const s10 = row.examScore10 ?? Math.round((row.score / 100) * 10) / 10;
      return `${s10.toFixed(1)} / 10`;
    }
    return `${row.score.toLocaleString('vi-VN')} đ`;
  };

  const quickLaunchMode: MiniGameId =
    boardTab === 'mockExam'
      ? 'mockExam'
      : boardTab === 'speedQuiz'
      ? 'speedQuiz'
      : boardTab === 'bossBattle'
      ? 'bossBattle'
      : 'survival';

  return (
    <div className="flex-1 flex flex-col gap-5 sm:gap-6" data-testid="leaderboard-view">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 leading-tight">
            Bảng xếp hạng sinh viên
          </h1>
          <p className="text-sm text-slate-500 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {userBestRankIndex >= 0 ? (
              <>
                <span>Thành tích cao nhất của</span>
                <strong className="text-slate-800">{displayName}:</strong>
                <strong className="font-mono text-[#1D4ED8]">
                  Hạng #{userBestRankIndex + 1}
                </strong>
                <span>· Tự động lưu khi hoàn thành lượt chơi.</span>
              </>
            ) : (
              <>
                <span>Đang hiển thị với tên</span>
                <strong className="text-slate-800">{displayName}</strong>
                <span>· Hoàn thành 1 lượt chơi để ghi danh lên bảng xếp hạng.</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={onOpenEditName}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>Đổi tên</span>
          </button>

          <button
            type="button"
            onClick={() => onStartMode(quickLaunchMode)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Flame className="w-4 h-4 text-rose-400" />
            <span>Chơi để ghi danh</span>
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl gap-1"
          role="tablist"
          aria-label="Lọc bảng xếp hạng theo chế độ chơi"
        >
          {(
            [
              { id: 'all', label: 'Tất cả chế độ' },
              { id: 'mockExam', label: 'Thi thử (Thang 10)' },
              { id: 'survival', label: 'Sinh tồn' },
              { id: 'speedQuiz', label: 'Đố vui tốc độ' },
              { id: 'bossBattle', label: 'Đấu trí Boss' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={boardTab === tab.id}
              onClick={() => setBoardTab(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                boardTab === tab.id
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          className="inline-flex p-1 bg-slate-100 rounded-xl gap-1 self-start lg:self-auto"
          role="group"
          aria-label="Lọc bậc thi"
        >
          {(['ALL', 'A1', 'A2'] as LevelFilter[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              aria-pressed={levelFilter === lvl}
              onClick={() => setLevelFilter(lvl)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                levelFilter === lvl
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lvl === 'ALL' ? 'Tất cả' : `Bậc ${lvl}`}
            </button>
          ))}
        </div>
      </section>

      {/* Pinned Current Student Highlight Strip (immediately visible above table) */}
      {userBestRankIndex >= 0 && (() => {
        const bestEntry = rankedRows[userBestRankIndex];
        return (
          <section
            data-testid="leaderboard-current-user-banner"
            className="bg-blue-50/85 border border-blue-300 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono text-sm font-extrabold text-[#1D4ED8] bg-white border border-blue-200 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                #{userBestRankIndex + 1}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-slate-900 text-sm sm:text-base truncate">
                    {bestEntry.studentName}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#1D4ED8] text-white text-[10px] font-bold">
                    Bạn
                  </span>
                </div>
                <div className="text-xs text-slate-600 truncate">
                  {MODE_DISPLAY_LABELS[bestEntry.mode]} · Bậc {bestEntry.level} · Hoàn thành{' '}
                  {formatDurationShort(bestEntry.durationSec)}
                </div>
              </div>
            </div>
            <div className="font-mono text-lg font-extrabold text-[#1D4ED8] tabular-nums">
              {formatMetric(bestEntry)}
            </div>
          </section>
        );
      })()}

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((entry, idx) => {
            const rank = idx + 1;
            const iconColor =
              rank === 1 ? 'text-amber-500' : rank === 2 ? 'text-slate-400' : 'text-amber-700';
            return (
              <article
                key={entry.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-3 ${
                  entry.isCurrentUser
                    ? 'bg-blue-50/70 border-blue-400 ring-1 ring-blue-300/60'
                    : 'bg-white border-slate-200/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">
                      HẠNG #{rank}
                    </span>
                    {entry.isCurrentUser && (
                      <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8] text-white text-[10px] font-bold">
                        Bạn
                      </span>
                    )}
                  </div>
                  {rank === 1 ? (
                    <Trophy className={`w-5 h-5 ${iconColor}`} />
                  ) : rank === 2 ? (
                    <Medal className={`w-5 h-5 ${iconColor}`} />
                  ) : (
                    <Award className={`w-5 h-5 ${iconColor}`} />
                  )}
                </div>

                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 leading-tight truncate">
                    {entry.studentName}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {MODE_DISPLAY_LABELS[entry.mode]} · Bậc {entry.level}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200/70 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xl font-extrabold text-[#1D4ED8] tabular-nums">
                    {formatMetric(entry)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {formatDurationShort(entry.durationSec)}
                  </span>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Full Ranked Table */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-xs text-slate-500 text-left">
                <th className="py-3 px-4 font-semibold w-16">Hạng</th>
                <th className="py-3 px-4 font-semibold">Sinh viên</th>
                <th className="py-3 px-4 font-semibold">Chế độ chơi</th>
                <th className="py-3 px-4 font-semibold">Bậc thi</th>
                <th className="py-3 px-4 font-semibold text-right">Thời gian</th>
                <th className="py-3 px-4 font-semibold text-right">Thành tích</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankedRows.map((row, idx) => (
                <tr
                  key={row.id}
                  data-current-user={row.isCurrentUser ? 'true' : undefined}
                  className={
                    row.isCurrentUser
                      ? 'bg-blue-50/85 ring-1 ring-inset ring-blue-300 font-semibold'
                      : 'hover:bg-slate-50/70'
                  }
                >
                  <td className="py-3 px-4 font-mono font-bold text-slate-700 tabular-nums">
                    #{idx + 1}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-900 font-semibold">{row.studentName}</span>
                      {row.isCurrentUser && (
                        <span className="px-1.5 py-0.5 rounded bg-[#1D4ED8] text-white text-[10px] font-bold tracking-wide">
                          Bạn
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 font-normal mt-0.5">
                      {row.subtitle}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs sm:text-sm text-slate-700">
                    {MODE_DISPLAY_LABELS[row.mode]}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono text-xs font-bold border ${
                        row.level === 'A1'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {row.level}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {formatDurationShort(row.durationSec)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                    <span className={row.isCurrentUser ? 'text-[#1D4ED8]' : ''}>
                      {formatMetric(row)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
