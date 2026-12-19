import React, { useMemo, useState } from 'react';
import {
  Award,
  CalendarClock,
  Clock,
  Gamepad2,
  HardDrive,
  Medal,
  Pencil,
  Play,
  Target,
  Trophy,
} from 'lucide-react';
import {
  ExamLevel,
  LeaderboardEntry,
  MiniGameId,
  StudentProfile,
} from '../types/game';
import {
  filterAndSortPersonalRecords,
  formatDurationShort,
  formatRecordDateTime,
  getDisplayName,
  isRealPersonalRecord,
  MODE_DISPLAY_LABELS,
} from '../game/profile';

interface LeaderboardViewProps {
  studentProfile: StudentProfile;
  userEntries: LeaderboardEntry[];
  onStartMode: (mode: MiniGameId) => void;
  onReturnLobby: () => void;
  onOpenEditName: () => void;
}

type RecordModeTab = 'all' | MiniGameId;
type LevelFilter = 'ALL' | ExamLevel;

const MODE_TABS: { id: RecordModeTab; label: string }[] = [
  { id: 'all', label: 'Tất cả chế độ' },
  { id: 'mockExam', label: 'Thi thử (Thang 10)' },
  { id: 'survival', label: 'Sinh tồn' },
  { id: 'speedQuiz', label: 'Đố vui tốc độ' },
  { id: 'bossBattle', label: 'Đấu trí Boss' },
  { id: 'fastMatch', label: 'Nối cặp nhanh' },
  { id: 'scramble', label: 'Xếp câu' },
];

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  studentProfile,
  userEntries,
  onStartMode,
  onReturnLobby,
  onOpenEditName,
}) => {
  const [boardTab, setBoardTab] = useState<RecordModeTab>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');

  const displayName = getDisplayName(studentProfile);

  const realUserEntries = useMemo(
    () => userEntries.filter(isRealPersonalRecord),
    [userEntries]
  );

  const personalRecords = useMemo(
    () =>
      filterAndSortPersonalRecords(realUserEntries, boardTab, levelFilter).map((entry) => ({
        ...entry,
        studentName: displayName,
        isCurrentUser: true,
      })),
    [boardTab, displayName, levelFilter, realUserEntries]
  );

  const hasAnyRecordsOverall = realUserEntries.length > 0;
  const bestRecord = personalRecords[0] ?? null;
  const topThree = personalRecords.length >= 2 ? personalRecords.slice(0, 3) : [];

  const formatMetric = (row: LeaderboardEntry) => {
    if (row.mode === 'mockExam') {
      const s10 = row.examScore10 ?? Math.round((row.score / 100) * 10) / 10;
      return `${s10.toFixed(1)} / 10`;
    }
    return `${row.score.toLocaleString('vi-VN')} đ`;
  };

  const formatAccuracy = (accuracy?: number) => {
    if (typeof accuracy !== 'number' || !Number.isFinite(accuracy)) {
      return '—';
    }
    return `${Math.round(accuracy)}%`;
  };

  const quickLaunchMode: MiniGameId = boardTab === 'all' ? 'bossBattle' : boardTab;

  return (
    <div className="flex-1 flex flex-col gap-5 sm:gap-6" data-testid="leaderboard-view">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 leading-tight">
              Kỷ lục cá nhân
            </h1>
            <span
              data-testid="local-storage-note"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100/90 border border-slate-200/80 text-[11.5px] font-medium text-slate-600"
            >
              <HardDrive className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
              <span>Lưu cục bộ trên trình duyệt này</span>
            </span>
          </div>

          <p className="text-sm text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {hasAnyRecordsOverall ? (
              <>
                <span>Thành tích của bạn</span>
                <strong className="text-slate-800">({displayName})</strong>
                <span>·</span>
                <strong className="font-mono text-[#1D4ED8] tabular-nums">
                  {realUserEntries.length} lượt chơi đã lưu
                </strong>
                {bestRecord && (
                  <>
                    <span>· Cao nhất bộ lọc này:</span>
                    <strong className="font-mono text-slate-900 tabular-nums">
                      {formatMetric(bestRecord)}
                    </strong>
                  </>
                )}
              </>
            ) : (
              <>
                <span>Thành tích của bạn</span>
                <strong className="text-slate-800">({displayName})</strong>
                <span>· Hoàn thành 1 lượt chơi để lưu kỷ lục đầu tiên.</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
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
            onClick={onReturnLobby}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Gamepad2 className="w-4 h-4 text-sky-300" />
            <span>Chọn chế độ chơi</span>
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <section className="bg-white/90 backdrop-blur-md border border-slate-200/90 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div
          className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl gap-1"
          role="tablist"
          aria-label="Lọc kỷ lục cá nhân theo chế độ chơi"
        >
          {MODE_TABS.map((tab) => (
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
          className="inline-flex p-1 bg-slate-100 rounded-xl gap-1 self-start lg:self-auto shrink-0"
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

      {/* Empty State */}
      {personalRecords.length === 0 ? (
        <section
          data-testid="personal-records-empty"
          className="bg-white/90 backdrop-blur-md border border-slate-200/90 rounded-3xl px-6 py-12 sm:py-16 flex flex-col items-center justify-center text-center shadow-xs"
        >
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-50 to-amber-50 border border-blue-100 flex items-center justify-center mb-4 shadow-xs">
            <Trophy className="w-8 h-8 text-amber-500" />
          </div>

          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {hasAnyRecordsOverall ? 'Chưa có kỷ lục ở bộ lọc này' : 'Chưa có kỷ lục nào'}
          </h2>

          <p className="text-sm text-slate-500 mt-2 max-w-md leading-relaxed">
            {hasAnyRecordsOverall
              ? 'Bạn chưa hoàn thành lượt chơi nào khớp với chế độ hoặc bậc thi đang chọn. Hãy thử đổi bộ lọc hoặc bắt đầu một lượt chơi mới.'
              : 'Hoàn thành 1 lượt chơi để lưu thành tích đầu tiên của bạn. Mọi điểm số, độ chính xác và thời gian chơi sẽ được lưu cục bộ trên trình duyệt này.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onReturnLobby}
              className="btn-3d btn-3d-blue min-h-[44px] px-5 py-2.5 rounded-xl text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Quay lại chọn chế độ</span>
            </button>

            {boardTab !== 'all' ? (
              <button
                type="button"
                onClick={() => onStartMode(quickLaunchMode)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 text-[#1D4ED8]" />
                <span>Chơi {MODE_DISPLAY_LABELS[boardTab]}</span>
              </button>
            ) : hasAnyRecordsOverall ? (
              <button
                type="button"
                onClick={() => {
                  setBoardTab('all');
                  setLevelFilter('ALL');
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>Xem tất cả kỷ lục</span>
              </button>
            ) : null}
          </div>
        </section>
      ) : (
        <>
          {/* Personal Best Highlight Strip */}
          {bestRecord && (
            <section
              data-testid="leaderboard-current-user-banner"
              className="bg-blue-50/85 border border-blue-200 rounded-2xl px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white border border-blue-200 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-amber-500" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-slate-900 text-sm sm:text-base truncate">
                      Thành tích cao nhất của {displayName}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8] text-white text-[10px] font-bold tracking-wide">
                      KỶ LỤC #1
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>
                      {MODE_DISPLAY_LABELS[bestRecord.mode]} · Bậc {bestRecord.level}
                    </span>
                    <span>· Chính xác {formatAccuracy(bestRecord.accuracy)}</span>
                    <span>· {formatDurationShort(bestRecord.durationSec)}</span>
                    <span>· {formatRecordDateTime(bestRecord.completedAt)}</span>
                  </div>
                </div>
              </div>

              <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#1D4ED8] tabular-nums shrink-0">
                {formatMetric(bestRecord)}
              </div>
            </section>
          )}

          {/* Top 3 Personal Best Cards (shown when user has at least 2 records in filter) */}
          {topThree.length >= 2 && (
            <section
              className={`grid grid-cols-1 gap-4 ${
                topThree.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
              }`}
            >
              {topThree.map((entry, idx) => {
                const rank = idx + 1;
                const iconColor =
                  rank === 1 ? 'text-amber-500' : rank === 2 ? 'text-slate-400' : 'text-amber-700';
                return (
                  <article
                    key={entry.id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-3 ${
                      rank === 1
                        ? 'bg-blue-50/60 border-blue-300 ring-1 ring-blue-200/70'
                        : 'bg-white border-slate-200/90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500">
                          KỶ LỤC #{rank}
                        </span>
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[10.5px] font-bold border ${
                            entry.level === 'A1'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          Bậc {entry.level}
                        </span>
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
                      <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-tight truncate">
                        {MODE_DISPLAY_LABELS[entry.mode]}
                      </h2>
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{formatRecordDateTime(entry.completedAt)}</span>
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200/70 flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xl font-extrabold text-[#1D4ED8] tabular-nums">
                        {formatMetric(entry)}
                      </span>
                      <div className="flex items-center gap-2.5 text-xs font-mono text-slate-500 tabular-nums">
                        {typeof entry.accuracy === 'number' && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <Target className="w-3.5 h-3.5 text-emerald-500" />
                            {Math.round(entry.accuracy)}%
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {formatDurationShort(entry.durationSec)}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {/* Full Personal Records Table */}
          <section
            data-testid="personal-records-table"
            className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50/85 border-b border-slate-200/80 text-xs text-slate-500 text-left">
                    <th className="py-3 px-4 font-semibold w-14">#</th>
                    <th className="py-3 px-4 font-semibold">Chế độ chơi</th>
                    <th className="py-3 px-4 font-semibold">Bậc thi</th>
                    <th className="py-3 px-4 font-semibold text-right">Độ chính xác</th>
                    <th className="py-3 px-4 font-semibold text-right">Thời gian</th>
                    <th className="py-3 px-4 font-semibold text-right">Ngày giờ chơi</th>
                    <th className="py-3 px-4 font-semibold text-right">Thành tích</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {personalRecords.map((row, idx) => (
                    <tr
                      key={row.id}
                      data-current-user="true"
                      className={
                        idx === 0
                          ? 'bg-blue-50/65 font-semibold'
                          : 'hover:bg-slate-50/75 transition-colors'
                      }
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-700 tabular-nums whitespace-nowrap">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-900 font-semibold whitespace-nowrap">
                            {MODE_DISPLAY_LABELS[row.mode]}
                          </span>
                          {idx === 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#1D4ED8] text-white text-[10px] font-bold tracking-wide whitespace-nowrap">
                              Cao nhất
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 font-normal mt-0.5">
                          {row.studentName}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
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
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {typeof row.accuracy === 'number' ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold ${
                              row.accuracy >= 80
                                ? 'bg-emerald-50 text-emerald-700'
                                : row.accuracy >= 50
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {Math.round(row.accuracy)}%
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDurationShort(row.durationSec)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatRecordDateTime(row.completedAt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#1D4ED8] tabular-nums whitespace-nowrap">
                        {formatMetric(row)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
