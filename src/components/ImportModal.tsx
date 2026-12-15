import React, { useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  Trash2,
  Upload,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { QuestionBank } from '../types/game';
import {
  parseImportedContent,
  SAMPLE_CSV_TEMPLATE,
  SAMPLE_JSON_TEMPLATE,
} from '../game/importer';

interface ImportModalProps {
  open: boolean;
  customCount: number;
  onClose: () => void;
  onImportSuccess: (added: QuestionBank) => void;
  onClearCustom: () => void;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  customCount,
  onClose,
  onImportSuccess,
  onClearCustom,
}) => {
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [rawText, setRawText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isCsv = file.name.toLowerCase().endsWith('.csv');
    setFormat(isCsv ? 'csv' : 'json');
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawText(content);
      setErrors([]);
      setSuccessMsg(null);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseImportedContent(rawText, format);
    setErrors(res.errors);
    if (res.addedCount > 0) {
      onImportSuccess(res.added);
      setSuccessMsg(
        `Đã thêm thành công ${res.addedCount} câu hỏi vào ngân hàng đề cá nhân.`
      );
      setRawText('');
    } else {
      setSuccessMsg(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-xl animate-pop-in">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="import-modal-title" className="font-display text-lg sm:text-xl font-bold text-slate-900">
              Tải bộ câu hỏi riêng (JSON / CSV)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Bổ sung đề ôn tập riêng cho A1 &amp; A2, lưu trực tiếp trên trình duyệt.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ tải đề"
            className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-slate-100">
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  format === 'json' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <FileJson className="w-3.5 h-3.5" />
                Định dạng JSON
              </button>
              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  format === 'csv' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Định dạng CSV
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile('mau_de_nlnn.json', SAMPLE_JSON_TEMPLATE, 'application/json')
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Tải mẫu JSON
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile('mau_de_nlnn.csv', SAMPLE_CSV_TEMPLATE, 'text/csv;charset=utf-8')
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Tải mẫu CSV
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="question-file-upload"
              className="flex items-center justify-center gap-2.5 w-full px-4 py-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:border-blue-500 hover:bg-blue-50/40 text-sm font-semibold text-slate-700 cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4 text-blue-700" />
              <span>Chọn tệp .JSON hoặc .CSV từ máy tính / điện thoại</span>
              <input
                id="question-file-upload"
                type="file"
                accept=".json,.csv,application/json,text/csv"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="question-raw-input" className="text-xs font-semibold text-slate-700">
                Hoặc dán trực tiếp nội dung {format.toUpperCase()}
              </label>
              <button
                type="button"
                onClick={() => {
                  setRawText(format === 'json' ? SAMPLE_JSON_TEMPLATE : SAMPLE_CSV_TEMPLATE);
                  setErrors([]);
                  setSuccessMsg(null);
                }}
                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Điền thử dữ liệu mẫu
              </button>
            </div>
            <textarea
              id="question-raw-input"
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                format === 'json'
                  ? '{ "mcq": [ { "level": "A1", "cognitive": "Nho", "prompt": "...", "options": ["A","B","C","D"], "answerIndex": 0 } ] }'
                  : 'type,level,cognitive,topic,prompt,optionA,optionB,optionC,optionD,answer,...'
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {errors.length > 0 && (
            <div
              className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 space-y-1"
              role="alert"
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Phát hiện lỗi dữ liệu ({errors.length}):</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 max-h-28 overflow-y-auto">
                {errors.slice(0, 6).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs sm:text-sm text-emerald-800 flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            {customCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClearCustom();
                  setSuccessMsg('Đã xóa toàn bộ câu hỏi tự tải, khôi phục bộ đề mặc định.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg text-red-700 hover:bg-red-50 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa {customCount} câu đã tải
              </button>
            ) : (
              <span className="text-xs text-slate-400">Chưa có câu hỏi tự tải nào</span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold rounded-xl bg-blue-700 hover:bg-blue-800 text-white cursor-pointer transition-colors"
              >
                Nạp câu hỏi
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
