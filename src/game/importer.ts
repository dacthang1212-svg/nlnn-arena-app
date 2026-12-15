import {
  CognitiveLevel,
  CommMatchItem,
  ExamLevel,
  McqQuestion,
  QuestionBank,
  ScrambleQuestion,
  SignIconKey,
  SignMatchItem,
  SignVisualStyle,
} from '../types/game';

export interface ImportResult {
  added: QuestionBank;
  addedCount: number;
  errors: string[];
}

const VALID_LEVELS: ExamLevel[] = ['A1', 'A2'];
const VALID_SIGN_STYLES: SignVisualStyle[] = [
  'prohibition',
  'warning',
  'notice',
  'discount',
  'schedule',
  'direction',
];
const VALID_SIGN_ICONS: SignIconKey[] = [
  'no-phone',
  'no-food',
  'no-photo',
  'no-smoking',
  'no-parking',
  'warning',
  'ticket',
  'clock',
  'sale',
  'book',
  'wifi',
  'exit',
  'bus',
  'lock',
  'info',
];

function normalizeLevel(raw: unknown): ExamLevel | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  return VALID_LEVELS.includes(upper as ExamLevel) ? (upper as ExamLevel) : null;
}

function normalizeCognitive(raw: unknown): CognitiveLevel | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');
  if (cleaned === 'nho' || cleaned === 'remember') return 'Nho';
  if (cleaned === 'hieu' || cleaned === 'understand') return 'Hieu';
  if (cleaned === 'vandung' || cleaned === 'apply') return 'VanDung';
  return null;
}

function normalizeAnswerIndex(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 3) {
    return raw;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toUpperCase();
    if (trimmed === 'A' || trimmed === '0') return 0;
    if (trimmed === 'B' || trimmed === '1') return 1;
    if (trimmed === 'C' || trimmed === '2') return 2;
    if (trimmed === 'D' || trimmed === '3') return 3;
  }
  return null;
}

function createEmptyBank(): QuestionBank {
  return { mcq: [], signs: [], communication: [], scramble: [] };
}

function parseMcqEntry(
  raw: Record<string, unknown>,
  idx: number,
  errors: string[]
): McqQuestion | null {
  const level = normalizeLevel(raw.level);
  const cognitive = normalizeCognitive(raw.cognitive);
  const prompt = typeof raw.prompt === 'string' ? raw.prompt.trim() : '';
  const explanationVi =
    typeof raw.explanationVi === 'string' && raw.explanationVi.trim().length > 0
      ? raw.explanationVi.trim()
      : 'Xem kỹ cấu trúc ngữ pháp và ngữ cảnh câu.';

  let options: string[] = [];
  if (Array.isArray(raw.options)) {
    options = raw.options.map((o) => String(o ?? '').trim());
  } else if (
    typeof raw.optionA === 'string' &&
    typeof raw.optionB === 'string' &&
    typeof raw.optionC === 'string' &&
    typeof raw.optionD === 'string'
  ) {
    options = [
      raw.optionA.trim(),
      raw.optionB.trim(),
      raw.optionC.trim(),
      raw.optionD.trim(),
    ];
  }

  const answerIndex = normalizeAnswerIndex(raw.answerIndex ?? raw.answer);

  if (!level) {
    errors.push(`Dòng/mục #${idx + 1}: Trình độ (level) phải là A1 hoặc A2.`);
    return null;
  }
  if (!cognitive) {
    errors.push(`Dòng/mục #${idx + 1}: Mức độ nhận thức phải là Nhớ, Hiểu hoặc Vận dụng.`);
    return null;
  }
  if (!prompt || options.length !== 4 || options.some((o) => !o)) {
    errors.push(`Dòng/mục #${idx + 1}: Câu hỏi trắc nghiệm cần đủ đề bài và 4 đáp án A/B/C/D.`);
    return null;
  }
  if (answerIndex === null) {
    errors.push(`Dòng/mục #${idx + 1}: Đáp án đúng phải là A/B/C/D hoặc 0-3.`);
    return null;
  }

  const fullSentence =
    typeof raw.fullSentence === 'string' && raw.fullSentence.trim().length > 0
      ? raw.fullSentence.trim()
      : prompt.includes('_____')
      ? prompt.replace('_____', options[answerIndex])
      : `${prompt} ${options[answerIndex]}`;

  return {
    id: `custom-mcq-${Date.now()}-${idx}`,
    level,
    cognitive,
    topic: typeof raw.topic === 'string' && raw.topic.trim() ? raw.topic.trim() : 'Đề tự tải',
    prompt,
    options: [options[0], options[1], options[2], options[3]],
    answerIndex,
    fullSentence,
    explanationVi,
    isCustom: true,
  };
}

function parseSignEntry(
  raw: Record<string, unknown>,
  idx: number,
  errors: string[]
): SignMatchItem | null {
  const level = normalizeLevel(raw.level);
  const cognitive = normalizeCognitive(raw.cognitive);
  const signHeadline = typeof raw.signHeadline === 'string' ? raw.signHeadline.trim() : '';
  const signSubtext = typeof raw.signSubtext === 'string' ? raw.signSubtext.trim() : 'Notice';
  const meaningEn = typeof raw.meaningEn === 'string' ? raw.meaningEn.trim() : '';

  if (!level || !cognitive || !signHeadline || !meaningEn) {
    errors.push(`Dòng/mục #${idx + 1}: Biển báo cần đủ level, cognitive, signHeadline và meaningEn.`);
    return null;
  }

  const rawStyle = typeof raw.signStyle === 'string' ? raw.signStyle.trim().toLowerCase() : 'notice';
  const signStyle = VALID_SIGN_STYLES.includes(rawStyle as SignVisualStyle)
    ? (rawStyle as SignVisualStyle)
    : 'notice';

  const rawIcon = typeof raw.icon === 'string' ? raw.icon.trim().toLowerCase() : 'info';
  const icon = VALID_SIGN_ICONS.includes(rawIcon as SignIconKey) ? (rawIcon as SignIconKey) : 'info';

  return {
    id: `custom-sign-${Date.now()}-${idx}`,
    level,
    cognitive,
    signStyle,
    icon,
    signHeadline,
    signSubtext,
    meaningEn,
    spokenSentence:
      typeof raw.spokenSentence === 'string' && raw.spokenSentence.trim()
        ? raw.spokenSentence.trim()
        : `${signHeadline}. ${meaningEn}`,
    explanationVi:
      typeof raw.explanationVi === 'string' && raw.explanationVi.trim()
        ? raw.explanationVi.trim()
        : `Biển "${signHeadline}" tương ứng với ý nghĩa: ${meaningEn}`,
    isCustom: true,
  };
}

function parseCommEntry(
  raw: Record<string, unknown>,
  idx: number,
  errors: string[]
): CommMatchItem | null {
  const level = normalizeLevel(raw.level);
  const cognitive = normalizeCognitive(raw.cognitive);
  const prompt = typeof raw.prompt === 'string' ? raw.prompt.trim() : '';
  const response = typeof raw.response === 'string' ? raw.response.trim() : '';

  if (!level || !cognitive || !prompt || !response) {
    errors.push(`Dòng/mục #${idx + 1}: Câu giao tiếp cần đủ level, cognitive, prompt và response.`);
    return null;
  }

  return {
    id: `custom-comm-${Date.now()}-${idx}`,
    level,
    cognitive,
    prompt,
    response,
    spokenSentence:
      typeof raw.spokenSentence === 'string' && raw.spokenSentence.trim()
        ? raw.spokenSentence.trim()
        : `${prompt} ${response}`,
    explanationVi:
      typeof raw.explanationVi === 'string' && raw.explanationVi.trim()
        ? raw.explanationVi.trim()
        : `Câu hỏi "${prompt}" được đáp lại tự nhiên bằng "${response}".`,
    isCustom: true,
  };
}

function parseScrambleEntry(
  raw: Record<string, unknown>,
  idx: number,
  errors: string[]
): ScrambleQuestion | null {
  const level = normalizeLevel(raw.level);
  const cognitive = normalizeCognitive(raw.cognitive);
  const targetSentence =
    typeof raw.targetSentence === 'string' ? raw.targetSentence.trim() : '';

  if (!level || !cognitive || targetSentence.split(/\s+/).length < 3) {
    errors.push(
      `Dòng/mục #${idx + 1}: Câu xếp từ cần level, cognitive và targetSentence ít nhất 3 từ.`
    );
    return null;
  }

  return {
    id: `custom-scr-${Date.now()}-${idx}`,
    level,
    cognitive,
    targetSentence,
    hintVi:
      typeof raw.hintVi === 'string' && raw.hintVi.trim()
        ? raw.hintVi.trim()
        : 'Sắp xếp thành câu tiếng Anh hoàn chỉnh.',
    explanationVi:
      typeof raw.explanationVi === 'string' && raw.explanationVi.trim()
        ? raw.explanationVi.trim()
        : `Trật tự câu chuẩn: "${targetSentence}".`,
    isCustom: true,
  };
}

export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

export function parseImportedContent(content: string, format: 'json' | 'csv'): ImportResult {
  const trimmed = content.trim();
  const added = createEmptyBank();
  const errors: string[] = [];

  if (!trimmed) {
    return {
      added,
      addedCount: 0,
      errors: ['Nội dung tải lên đang trống. Vui lòng chọn tệp JSON hoặc CSV hợp lệ.'],
    };
  }

  if (format === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        added,
        addedCount: 0,
        errors: ['Tệp JSON không đúng cú pháp. Vui lòng kiểm tra lại dấu ngoặc và dấu phẩy.'],
      };
    }

    if (Array.isArray(parsed)) {
      parsed.forEach((item, idx) => {
        if (!item || typeof item !== 'object') {
          errors.push(`Mục #${idx + 1} không phải đối tượng hợp lệ.`);
          return;
        }
        const rec = item as Record<string, unknown>;
        const kind = String(rec.type ?? 'mcq').toLowerCase();
        if (kind === 'sign' || kind === 'signs') {
          const v = parseSignEntry(rec, idx, errors);
          if (v) added.signs.push(v);
        } else if (kind === 'communication' || kind === 'comm') {
          const v = parseCommEntry(rec, idx, errors);
          if (v) added.communication.push(v);
        } else if (kind === 'scramble' || kind === 'writing') {
          const v = parseScrambleEntry(rec, idx, errors);
          if (v) added.scramble.push(v);
        } else {
          const v = parseMcqEntry(rec, idx, errors);
          if (v) added.mcq.push(v);
        }
      });
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.mcq)) {
        obj.mcq.forEach((item, idx) => {
          const v = parseMcqEntry(item as Record<string, unknown>, idx, errors);
          if (v) added.mcq.push(v);
        });
      }
      if (Array.isArray(obj.signs)) {
        obj.signs.forEach((item, idx) => {
          const v = parseSignEntry(item as Record<string, unknown>, idx, errors);
          if (v) added.signs.push(v);
        });
      }
      if (Array.isArray(obj.communication)) {
        obj.communication.forEach((item, idx) => {
          const v = parseCommEntry(item as Record<string, unknown>, idx, errors);
          if (v) added.communication.push(v);
        });
      }
      if (Array.isArray(obj.scramble)) {
        obj.scramble.forEach((item, idx) => {
          const v = parseScrambleEntry(item as Record<string, unknown>, idx, errors);
          if (v) added.scramble.push(v);
        });
      }
      if (
        !Array.isArray(obj.mcq) &&
        !Array.isArray(obj.signs) &&
        !Array.isArray(obj.communication) &&
        !Array.isArray(obj.scramble)
      ) {
        errors.push(
          'JSON dạng object cần có ít nhất một mảng: "mcq", "signs", "communication" hoặc "scramble".'
        );
      }
    } else {
      errors.push('Cấu trúc JSON phải là mảng câu hỏi hoặc đối tượng chứa các nhóm câu hỏi.');
    }
  } else {
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 2) {
      return {
        added,
        addedCount: 0,
        errors: ['Tệp CSV cần có 1 dòng tiêu đề (header) và ít nhất 1 dòng dữ liệu.'],
      };
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.trim());
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const rec: Record<string, unknown> = {};
      headers.forEach((header, idx) => {
        rec[header] = cols[idx] ?? '';
      });

      const kind = String(rec.type ?? 'mcq').trim().toLowerCase();
      if (kind === 'sign' || kind === 'signs') {
        const v = parseSignEntry(rec, i - 1, errors);
        if (v) added.signs.push(v);
      } else if (kind === 'communication' || kind === 'comm') {
        const v = parseCommEntry(rec, i - 1, errors);
        if (v) added.communication.push(v);
      } else if (kind === 'scramble' || kind === 'writing') {
        const v = parseScrambleEntry(rec, i - 1, errors);
        if (v) added.scramble.push(v);
      } else {
        const v = parseMcqEntry(rec, i - 1, errors);
        if (v) added.mcq.push(v);
      }
    }
  }

  const addedCount =
    added.mcq.length + added.signs.length + added.communication.length + added.scramble.length;

  return { added, addedCount, errors };
}

export function mergeQuestionBanks(base: QuestionBank, custom: QuestionBank): QuestionBank {
  return {
    mcq: [...custom.mcq, ...base.mcq],
    signs: [...custom.signs, ...base.signs],
    communication: [...custom.communication, ...base.communication],
    scramble: [...custom.scramble, ...base.scramble],
  };
}

export const SAMPLE_JSON_TEMPLATE = JSON.stringify(
  {
    mcq: [
      {
        level: 'A1',
        cognitive: 'Nho',
        topic: 'Hiện tại đơn',
        prompt: 'She _____ English every morning before class.',
        options: ['study', 'studies', 'studying', 'studied'],
        answerIndex: 1,
        fullSentence: 'She studies English every morning before class.',
        explanationVi: 'Chủ ngữ "She" số ít ở thì hiện tại đơn chia động từ "studies".',
      },
    ],
    signs: [
      {
        level: 'A2',
        cognitive: 'Hieu',
        signStyle: 'notice',
        icon: 'info',
        signHeadline: 'SILENCE PLEASE',
        signSubtext: 'Exam In Progress',
        meaningEn: 'Do not make noise near this room.',
        explanationVi: 'Đang có kỳ thi diễn ra nên yêu cầu giữ trật tự.',
      },
    ],
    communication: [
      {
        level: 'A1',
        cognitive: 'Hieu',
        prompt: 'How do you spell your name?',
        response: 'It is L-A-N.',
        explanationVi: 'Trả lời yêu cầu đánh vần bằng từng chữ cái.',
      },
    ],
    scramble: [
      {
        level: 'A2',
        cognitive: 'VanDung',
        targetSentence: 'We will visit the museum tomorrow',
        hintVi: 'Chúng tôi sẽ đi thăm bảo tàng vào ngày mai.',
        explanationVi: 'Tương lai đơn: S + will + V nguyên mẫu + O + thời gian.',
      },
    ],
  },
  null,
  2
);

export const SAMPLE_CSV_TEMPLATE = [
  'type,level,cognitive,topic,prompt,optionA,optionB,optionC,optionD,answer,fullSentence,response,signHeadline,signSubtext,meaningEn,targetSentence,hintVi,explanationVi',
  'mcq,A1,Nho,Giới từ,"My class begins _____ 7:30 AM.",in,on,at,to,C,"My class begins at 7:30 AM.",,,,,,,"Dùng giới từ at trước giờ cụ thể."',
  'communication,A2,Hieu,,"Would you like to join our study group?",,,,,,,"Yes, I would love to!",,,,,,"Đáp lại lời mời lịch sự một cách hào hứng."',
  'scramble,A1,Hieu,,,,,,,,,,,,,"She likes reading English books","Cô ấy thích đọc sách tiếng Anh.","Cấu trúc like + V-ing."',
].join('\n');
