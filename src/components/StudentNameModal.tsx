import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, UserCheck, X } from 'lucide-react';
import { validateStudentName } from '../game/profile';

interface StudentNameModalProps {
  open: boolean;
  mode: 'onboarding' | 'edit';
  initialName: string;
  onConfirmName: (normalizedName: string) => void;
  onSkipAsGuest: () => void;
  onClose?: () => void;
}

export const StudentNameModal: React.FC<StudentNameModalProps> = ({
  open,
  mode,
  initialName,
  onConfirmName,
  onSkipAsGuest,
  onClose,
}) => {
  const [inputValue, setInputValue] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setInputValue(initialName);
    setError(null);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open, initialName]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateStudentName(inputValue);
    if (!check.valid) {
      setError(check.error ?? 'Vui lòng nhập tối thiểu 2 ký tự.');
      inputRef.current?.focus();
      return;
    }
    setError(null);
    onConfirmName(check.normalized);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-name-modal-title"
      data-testid="student-name-modal"
    >
      <div className="w-full max-w-[440px] bg-white border border-slate-200 rounded-2xl p-6 shadow-xl animate-pop-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-[#1D4ED8] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 stroke-[1.8]" />
            </div>
            <div className="min-w-0">
              <h2
                id="student-name-modal-title"
                className="font-display text-lg sm:text-xl font-extrabold text-slate-900 leading-tight"
              >
                {mode === 'onboarding' ? 'Chào mừng đến với NLNN Arena' : 'Đổi tên sinh viên'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ôn thi Năng lực Ngoại ngữ A1 – A2
              </p>
            </div>
          </div>

          {mode === 'edit' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại đổi tên"
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-4">
          {mode === 'onboarding'
            ? 'Nhập tên của bạn để lưu tiến độ cá nhân trên trình duyệt và ghi lại thành tích vào Bảng kỷ lục cá nhân.'
            : 'Tên mới sẽ được cập nhật ngay trên giao diện và các thành tích của bạn trên Bảng kỷ lục cá nhân.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div>
            <label
              htmlFor="student-name-input"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Tên sinh viên
            </label>
            <input
              ref={inputRef}
              id="student-name-input"
              type="text"
              maxLength={48}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Nhập họ và tên của bạn (hoặc Tên + Lớp)..."
              autoComplete="name"
              data-testid="student-name-input"
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                error
                  ? 'border-red-400 bg-red-50/40 focus:border-red-500'
                  : 'border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1D4ED8]'
              }`}
            />
            {error && (
              <p
                role="alert"
                data-testid="student-name-error"
                className="text-xs font-medium text-red-600 mt-1.5"
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="submit"
              data-testid="student-name-submit"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
            >
              <span>{mode === 'onboarding' ? 'Bắt đầu ôn luyện' : 'Lưu tên mới'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {mode === 'onboarding' ? (
              <button
                type="button"
                data-testid="student-name-skip"
                onClick={onSkipAsGuest}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                Bỏ qua (Dùng tên Khách)
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="student-name-use-guest"
                  onClick={onSkipAsGuest}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer transition-colors"
                >
                  Dùng tên Khách
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
