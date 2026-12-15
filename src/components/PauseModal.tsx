import React from 'react';
import { Home, Play, RotateCcw } from 'lucide-react';

interface PauseModalProps {
  open: boolean;
  modeTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onReturnLobby: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  modeTitle,
  onResume,
  onRestart,
  onReturnLobby,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 shadow-xl text-center animate-pop-in">
        <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
          Đang tạm dừng
        </div>
        <h2 id="pause-modal-title" className="font-display text-2xl font-bold text-slate-900 mb-5">
          {modeTitle}
        </h2>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4" />
            Tiếp tục chơi
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Chơi lại ván mới
          </button>
          <button
            type="button"
            onClick={onReturnLobby}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-transparent hover:bg-slate-100 text-slate-600 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            Về màn hình chính
          </button>
        </div>
      </div>
    </div>
  );
};
