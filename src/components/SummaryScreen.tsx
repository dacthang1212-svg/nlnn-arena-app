import React from 'react';
import {
  Award,
  CheckCircle2,
  Home,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { COGNITIVE_FILTER_LABELS, GameSummary } from '../types/game';
import { speakEnglish } from '../game/sound';

interface SummaryScreenProps {
  summary: GameSummary;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

const MODE_LABELS: Record<GameSummary['mode'], string> = {
  bossBattle: 'Đấu trí với Boss (Grammar Boss Battle)',
  speedQuiz: 'Đố vui tốc độ',
  fastMatch: 'Nối cặp nhanh',
  scramble: 'Xếp câu tốc độ',
  mockExam: 'Thi thử chuẩn cấu trúc (50 câu)',
  survival: 'Thử thách sinh tồn',
};

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  summary,
  onPlayAgain,
  onReturnLobby,
}) => {
  const modeDisplay =
    summary.mode === 'fastMatch'
      ? `${MODE_LABELS.fastMatch} · ${summary.subMode === 'signs' ? 'Biển báo' : 'Giao tiếp'}`
      : MODE_LABELS[summary.mode];

  const isMockExam = summary.mode === 'mockExam' && typeof summary.examScore10 === 'number';
  const isBossBattle = summary.mode === 'bossBattle';
  const bossVictory = isBossBattle && summary.completedReason === 'finished';

  const headline = isMockExam
    ? summary.examPassed
      ? `Chúc mừng! Bạn ĐẠT chuẩn đầu ra bậc ${summary.level}`
      : `Chưa đạt mức 5.0 — Hãy ôn lại các câu sai bên dưới`
    : isBossBattle
    ? bossVictory
      ? `Chiến thắng vẻ vang! Bạn đã hạ gục Boss Ngữ pháp bậc ${summary.level}`
      : `Bạn đã gục ngã trước Boss — Ôn lại lỗi sai và tái đấu nhé!`
    : summary.completedReason === 'lives'
    ? 'Hết mạng — Cố gắng lần sau nhé!'
    : summary.completedReason === 'timeout'
    ? 'Hết giờ — Xem kết quả luyện tập'
    : summary.accuracy >= 85
    ? 'Xuất sắc! Phong độ chuẩn phòng thi'
    : 'Hoàn thành vòng luyện tập';

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-6 sm:py-10 px-3 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <section
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-xs"
          data-testid="summary-card"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <div className="text-xs font-semibold text-slate-500 flex flex-wrap items-center gap-1.5 mb-1.5">
                <span className="text-[#1D4ED8] font-bold">Bậc {summary.level}</span>
                <span aria-hidden="true">·</span>
                <span>{modeDisplay}</span>
                {!isMockExam && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Bộ lọc: {COGNITIVE_FILTER_LABELS[summary.cognitiveFilter]}</span>
                  </>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 text-balance">
                {headline}
              </h1>
            </div>

            {isMockExam ? (
              <div
                data-testid="mock-exam-verdict"
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-bold shrink-0 ${
                  summary.examPassed
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-red-50 border-red-300 text-red-900'
                }`}
              >
                {summary.examPassed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600" />
                )}
                <span>{summary.examPassed ? 'KẾT QUẢ: ĐẠT' : 'KẾT QUẢ: CHƯA ĐẠT'}</span>
              </div>
            ) : isBossBattle ? (
              <div
                data-testid="boss-battle-verdict"
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-bold shrink-0 ${
                  bossVictory
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-red-50 border-red-300 text-red-900'
                }`}
              >
                {bossVictory ? (
                  <Award className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600" />
                )}
                <span>{bossVictory ? 'CHIẾN THẮNG BOSS' : 'THẤT BẠI TRƯỚC BOSS'}</span>
              </div>
            ) : (
              summary.isNewRecord && (
                <div className="inline-flex items-center gap-2 text-amber-800 bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-xl text-sm font-bold shrink-0">
                  <Award className="w-4 h-4 text-amber-600" />
                  Kỷ lục cá nhân mới
                </div>
              )
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-b border-slate-100">
            <div>
              <div className="text-xs font-medium text-slate-500">
                {isMockExam ? 'Điểm thang 10' : 'Điểm số ván này'}
              </div>
              <div
                className={`font-display font-extrabold text-3xl sm:text-4xl font-mono tabular-nums mt-1 ${
                  isMockExam
                    ? summary.examPassed
                      ? 'text-emerald-700'
                      : 'text-red-600'
                    : 'text-[#1D4ED8]'
                }`}
                data-testid="summary-score"
              >
                {isMockExam ? `${summary.examScore10?.toFixed(1)}/10` : summary.score}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">
                {isMockExam ? 'Kỷ lục thang 10' : 'Kỷ lục cá nhân'}
              </div>
              <div
                className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 font-mono tabular-nums mt-1"
                data-testid="summary-best"
              >
                {isMockExam ? `${(summary.personalBest / 100).toFixed(1)}/10` : summary.personalBest}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Tỷ lệ chính xác</div>
              <div className="font-display font-extrabold text-3xl sm:text-4xl text-emerald-700 font-mono tabular-nums mt-1">
                {summary.accuracy}%
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                {summary.correctCount}/{summary.totalCount} câu đúng
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Chuỗi Combo / Thời gian</div>
              <div className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 font-mono tabular-nums mt-1">
                x{summary.bestCombo}
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                {summary.durationSec >= 60
                  ? `${Math.floor(summary.durationSec / 60)}p ${summary.durationSec % 60}s`
                  : `${summary.durationSec} giây`}
              </div>
            </div>
          </div>

          {isMockExam && summary.partBreakdown && summary.partBreakdown.length > 0 && (
            <div className="py-6 border-b border-slate-100" data-testid="mock-part-breakdown">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 mb-3.5">
                Chi tiết điểm theo từng phần đề thi
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {summary.partBreakdown.map((part) => (
                  <div
                    key={part.partKey}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{part.label}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        Đúng {part.correct}/{part.total} câu
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-[#1D4ED8] tabular-nums">
                      {part.scoreOutOf10Part.toFixed(1)} / {part.maxScorePart.toFixed(1)}đ
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="py-6 border-b border-slate-100">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 mb-4">
              Tỷ lệ đúng theo mức độ nhận thức
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {summary.cognitiveStats.map((stat) => {
                const hasData = stat.total > 0;
                const barColor =
                  !hasData
                    ? 'bg-slate-200'
                    : stat.accuracy >= 80
                    ? 'bg-emerald-600'
                    : stat.accuracy >= 50
                    ? 'bg-amber-500'
                    : 'bg-red-500';

                return (
                  <div
                    key={stat.cognitive}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-baseline justify-between mb-2">
                      <span className="font-semibold text-sm text-slate-900">{stat.labelVi}</span>
                      <span className="font-mono font-bold text-sm tabular-nums text-slate-800">
                        {hasData ? `${stat.accuracy}%` : '—'}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden mb-2">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${hasData ? stat.accuracy : 0}%` }}
                      />
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {hasData ? `${stat.correct}/${stat.total} câu đúng` : 'Không có câu thuộc mức này'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Chơi lại ngay
            </button>
            <button
              type="button"
              onClick={onReturnLobby}
              className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              Chọn mini-game khác
            </button>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Ôn lỗi sai ({summary.mistakes.length})
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Xem lại đáp án chuẩn, nghe phát âm tiếng Anh và ghi nhớ quy tắc ngữ pháp.
              </p>
            </div>
          </div>

          {summary.mistakes.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-6 flex items-center gap-3.5 text-emerald-900">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <div className="font-semibold text-sm sm:text-base">
                  Không có câu sai nào trong ván này!
                </div>
                <p className="text-xs sm:text-sm text-emerald-800 mt-0.5">
                  Bạn đã nắm vững toàn bộ kiến thức vừa luyện tập. Hãy thử tăng trình độ lên A2 hoặc chuyển mini-game khác.
                </p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.mistakes.map((mistake, idx) => (
                <article key={`${mistake.id}-${idx}`} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1">
                      <div className="text-xs text-slate-500 flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-slate-700">#{idx + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Mức độ:{' '}
                          {mistake.cognitive === 'Nho'
                            ? 'Nhớ'
                            : mistake.cognitive === 'Hieu'
                            ? 'Hiểu'
                            : 'Vận dụng'}
                        </span>
                      </div>
                      <h3 className="font-semibold text-slate-900 text-sm sm:text-base leading-snug">
                        {mistake.questionText}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs sm:text-sm pt-1">
                        <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                          <XCircle className="w-4 h-4 shrink-0" />
                          Bạn chọn: {mistake.userAnswer}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          Đáp án đúng: {mistake.correctAnswer}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 pt-1 leading-relaxed">
                        <span className="font-semibold text-slate-800">Giải thích:</span>{' '}
                        {mistake.explanationVi}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => speakEnglish(mistake.spokenSentence, false, true)}
                      aria-label={`Nghe phát âm câu đúng số ${idx + 1}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 cursor-pointer whitespace-nowrap shrink-0 self-start"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-blue-700" />
                      Nghe câu chuẩn
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
