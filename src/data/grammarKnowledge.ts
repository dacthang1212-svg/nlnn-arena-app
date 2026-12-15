import { ExamLevel } from '../types/game';

export type GrammarSectionId = 'tenses' | 'quantifiers' | 'prepositions' | 'modals_comparison';

export interface GrammarExample {
  en: string;
  vi: string;
  level: ExamLevel;
  highlight?: string;
}

export interface GrammarQuickTableRow {
  left: string;
  right: string;
}

export interface GrammarTopicCard {
  id: string;
  section: GrammarSectionId;
  titleVi: string;
  titleEn: string;
  levels: ExamLevel[];
  summaryVi: string;
  formulas: {
    affirmative: string;
    negative: string;
    question: string;
  };
  signals: string[];
  usages: string[];
  quickTableTitle?: string;
  quickTable?: GrammarQuickTableRow[];
  examples: [GrammarExample, GrammarExample];
}

export interface GrammarSectionMeta {
  id: GrammarSectionId;
  label: string;
  shortLabel: string;
  description: string;
}

export const GRAMMAR_SECTIONS: GrammarSectionMeta[] = [
  {
    id: 'tenses',
    label: 'Hệ thống các thì (Tenses)',
    shortLabel: 'Các thì',
    description: '6 thì trọng tâm xuất hiện nhiều nhất trong Part III & Writing đề thi NLNN A1–A2.',
  },
  {
    id: 'quantifiers',
    label: 'Lượng từ & Danh từ',
    shortLabel: 'Lượng từ',
    description: 'Phân biệt danh từ đếm được / không đếm được với How much, How many, Some, Any, Much, Many, There is/are.',
  },
  {
    id: 'prepositions',
    label: 'Giới từ (Prepositions)',
    shortLabel: 'Giới từ',
    description: 'Quy tắc dùng in, on, at cho thời gian và bộ giới từ mô tả vị trí không gian.',
  },
  {
    id: 'modals_comparison',
    label: 'Khuyết thiếu, Sở hữu & So sánh',
    shortLabel: 'Khuyết thiếu & So sánh',
    description: 'Động từ khuyết thiếu (Can/Could/Should/Must), tính từ sở hữu và cấu trúc so sánh bậc A2.',
  },
];

export const GRAMMAR_TOPICS: GrammarTopicCard[] = [
  // ==================== 1. HỆ THỐNG CÁC THÌ (6 CARDS) ====================
  {
    id: 'present-simple',
    section: 'tenses',
    titleVi: 'Thì Hiện tại đơn',
    titleEn: 'Present Simple',
    levels: ['A1', 'A2'],
    summaryVi: 'Diễn tả thói quen hằng ngày, lịch trình cố định và sự thật hiển nhiên.',
    formulas: {
      affirmative: 'S + V(s/es)   |   To Be: S + am / is / are + N/Adj',
      negative: 'S + do / does + not + V-nguyên mẫu   |   S + am / is / are + not',
      question: 'Do / Does + S + V-nguyên mẫu?   |   Am / Is / Are + S + ...?',
    },
    signals: [
      'every day / week / weekend',
      'always',
      'usually',
      'often',
      'sometimes',
      'never',
      'in the morning',
      'on Mondays',
    ],
    usages: [
      'Diễn tả thói quen, hành động lặp đi lặp lại hằng ngày (She plays the piano every day).',
      'Diễn tả sự thật hiển nhiên, nghề nghiệp, sở thích hoặc trạng thái ở hiện tại.',
      'Chủ ngữ số ít (He / She / It) phải thêm -s/-es ở câu khẳng định và dùng trợ động từ does.',
    ],
    examples: [
      {
        en: 'She plays the piano every day.',
        vi: 'Cô ấy chơi đàn piano mỗi ngày.',
        level: 'A1',
        highlight: 'plays ... every day',
      },
      {
        en: 'I usually study English in the morning.',
        vi: 'Tôi thường học tiếng Anh vào buổi sáng.',
        level: 'A2',
        highlight: 'usually study',
      },
    ],
  },
  {
    id: 'present-continuous',
    section: 'tenses',
    titleVi: 'Thì Hiện tại tiếp diễn',
    titleEn: 'Present Continuous',
    levels: ['A1', 'A2'],
    summaryVi: 'Diễn tả hành động đang diễn ra ngay tại thời điểm nói hoặc tạm thời hôm nay.',
    formulas: {
      affirmative: 'S + am / is / are + V-ing',
      negative: 'S + am / is / are + not + V-ing',
      question: 'Am / Is / Are + S + V-ing?',
    },
    signals: [
      'now',
      'right now',
      'at the moment',
      'at present',
      'Look! / Listen!',
      'today (tạm thời)',
    ],
    usages: [
      'Hành động đang xảy ra ngay lúc nói (She is doing her homework right now).',
      'Hành động mang tính tạm thời khác với thói quen thường ngày (He does his homework every day, but today he is taking a test instead).',
      'Lưu ý: Nhớ chia đúng am (I), is (He/She/It), are (You/We/They) trước V-ing.',
    ],
    examples: [
      {
        en: 'She is doing her homework right now.',
        vi: 'Cô ấy đang làm bài tập về nhà ngay lúc này.',
        level: 'A1',
        highlight: 'is doing ... right now',
      },
      {
        en: 'He is reading a book right now.',
        vi: 'Cậu ấy đang đọc một cuốn sách ngay lúc này.',
        level: 'A2',
        highlight: 'is reading ... right now',
      },
    ],
  },
  {
    id: 'past-simple',
    section: 'tenses',
    titleVi: 'Thì Quá khứ đơn (Có quy tắc & Bất quy tắc)',
    titleEn: 'Past Simple',
    levels: ['A1', 'A2'],
    summaryVi: 'Diễn tả hành động đã xảy ra và chấm dứt hoàn toàn tại một mốc thời gian trong quá khứ.',
    formulas: {
      affirmative: 'S + V-ed / V2   |   To Be: S + was / were + N/Adj',
      negative: 'S + did not (didn’t) + V-nguyên mẫu   |   S + was/were + not',
      question: 'Did + S + V-nguyên mẫu?   |   Was / Were + S + ...?',
    },
    signals: [
      'yesterday',
      'last night / week / summer / year',
      '... ago (2 days ago)',
      'in + năm quá khứ (in 2010)',
      'when I was young',
    ],
    usages: [
      'Hành động đã bắt đầu và kết thúc hoàn toàn trong quá khứ có mốc thời gian cụ thể.',
      'Động từ có quy tắc thêm -ed (played, visited, watched); động từ bất quy tắc phải học thuộc cột V2.',
      'Trong câu phủ định và nghi vấn có "did / didn’t", động từ chính QUAY VỀ NGUYÊN MẪU.',
    ],
    quickTableTitle: 'Động từ bất quy tắc (V2) hay ra thi A1–A2',
    quickTable: [
      { left: 'go → went', right: 'see → saw · eat → ate' },
      { left: 'buy → bought', right: 'take → took · have → had' },
      { left: 'do → did', right: 'come → came · write → wrote' },
      { left: 'be → was / were', right: 'meet → met · make → made' },
    ],
    examples: [
      {
        en: 'Last summer, we went to the beach.',
        vi: 'Mùa hè năm ngoái, chúng tôi đã đi biển.',
        level: 'A1',
        highlight: 'Last summer ... went',
      },
      {
        en: 'My father was at home yesterday.',
        vi: 'Bố tôi đã ở nhà ngày hôm qua.',
        level: 'A1',
        highlight: 'was ... yesterday',
      },
    ],
  },
  {
    id: 'past-continuous',
    section: 'tenses',
    titleVi: 'Thì Quá khứ tiếp diễn',
    titleEn: 'Past Continuous',
    levels: ['A1', 'A2'],
    summaryVi: 'Diễn tả hành động đang diễn ra tại một thời điểm cụ thể trong quá khứ hoặc đang diễn ra thì có hành động khác xen vào.',
    formulas: {
      affirmative: 'S + was / were + V-ing',
      negative: 'S + was / were + not + V-ing',
      question: 'Was / Were + S + V-ing?',
    },
    signals: [
      'at 12 o’clock yesterday',
      'at this time last night',
      'when + S + V2/ed (hành động xen vào)',
      'while + S + was/were + V-ing',
    ],
    usages: [
      'Hành động ĐANG diễn ra trong quá khứ (was/were + V-ing) thì hành động ngắn khác ập đến / xen vào (chia Quá khứ đơn sau "when").',
      'Hành động đang xảy ra tại một giờ chính xác trong quá khứ (at 8 p.m. yesterday).',
      'I / He / She / It / Danh từ số ít đi với "was"; You / We / They / Danh từ số nhiều đi với "were".',
    ],
    examples: [
      {
        en: 'They were eating lunch when I called them at 12 o’clock yesterday.',
        vi: 'Họ đang ăn trưa khi tôi gọi cho họ lúc 12 giờ trưa hôm qua.',
        level: 'A1',
        highlight: 'were eating ... when I called',
      },
      {
        en: 'She was reading a book when I knocked on her door.',
        vi: 'Cô ấy đang đọc sách khi tôi gõ cửa phòng.',
        level: 'A1',
        highlight: 'was reading ... when I knocked',
      },
    ],
  },
  {
    id: 'future-will-going-to',
    section: 'tenses',
    titleVi: 'Thì Tương lai đơn (will) & Tương lai gần (be going to)',
    titleEn: 'Future Simple & Near Future',
    levels: ['A1', 'A2'],
    summaryVi: 'Diễn tả dự đoán, quyết định tại thời điểm nói (will) hoặc kế hoạch đã dự định từ trước (be going to).',
    formulas: {
      affirmative: 'S + will + V-nguyên mẫu   |   S + am/is/are + going to + V-nguyên mẫu',
      negative: 'S + will not (won’t) + V-nguyên mẫu   |   S + am/is/are + not + going to + V',
      question: 'Will + S + V-nguyên mẫu?   |   Am/Is/Are + S + going to + V?',
    },
    signals: [
      'tomorrow',
      'next week / month / summer',
      'this weekend',
      'tonight',
      'in the future',
      'If + S + V(hiện tại), S + will + V',
    ],
    usages: [
      'Dùng "will + V" cho dự đoán tương lai, lời hứa, quyết định ngay lúc nói và mệnh đề chính của câu điều kiện loại 1.',
      'Dùng "be going to + V" cho kế hoạch, dự định đã lên lịch từ trước hoặc dự đoán có dấu hiệu rõ ràng.',
      'Sau cả "will" và "going to" luôn là động từ NGUYÊN MẪU không chia.',
    ],
    examples: [
      {
        en: 'We will go to the zoo tomorrow.',
        vi: 'Ngày mai chúng tôi sẽ đi sở thú.',
        level: 'A1',
        highlight: 'will go ... tomorrow',
      },
      {
        en: 'If parents spend more time with their children, they will be happier.',
        vi: 'Nếu cha mẹ dành nhiều thời gian hơn cho con cái, chúng sẽ hạnh phúc hơn.',
        level: 'A2',
        highlight: 'spend ... will be',
      },
    ],
  },
  {
    id: 'present-perfect',
    section: 'tenses',
    titleVi: 'Thì Hiện tại hoàn thành',
    titleEn: 'Present Perfect (Trọng tâm A2)',
    levels: ['A2'],
    summaryVi: 'Diễn tả hành động bắt đầu trong quá khứ và còn kéo dài đến hiện tại, hoặc trải nghiệm chưa nêu rõ thời điểm.',
    formulas: {
      affirmative: 'S + have / has + V3 / V-ed',
      negative: 'S + have / has + not (haven’t / hasn’t) + V3 / V-ed',
      question: 'Have / Has + S + V3 / V-ed?   |   How long + have/has + S + V3/ed?',
    },
    signals: [
      'since + mốc thời gian (since 2010)',
      'for + khoảng thời gian (for 5 years)',
      'yet (cuối câu phủ định / nghi vấn)',
      'already / just / ever / never',
      'How long...?',
    ],
    usages: [
      'Dùng "since + mốc thời gian" (since 2010, since Monday) và "for + khoảng thời gian" (for 3 years, for two weeks).',
      'Dùng "yet" ở cuối câu hỏi (Have you done your homework yet?) và câu phủ định.',
      'He / She / It dùng "has"; I / You / We / They dùng "have".',
    ],
    examples: [
      {
        en: 'Have you done your homework yet?',
        vi: 'Bạn đã làm xong bài tập về nhà chưa?',
        level: 'A2',
        highlight: 'Have ... done ... yet',
      },
      {
        en: 'They have lived here since 2010.',
        vi: 'Họ đã sống ở đây từ năm 2010.',
        level: 'A2',
        highlight: 'have lived ... since 2010',
      },
    ],
  },

  // ==================== 2. LƯỢNG TỪ & DANH TỪ (4 CARDS) ====================
  {
    id: 'how-much-many',
    section: 'quantifiers',
    titleVi: 'Câu hỏi số lượng: How much / How many',
    titleEn: 'How much vs. How many',
    levels: ['A1', 'A2'],
    summaryVi: 'Dùng để hỏi số lượng (hoặc giá tiền) dựa trên danh từ đếm được số nhiều hay không đếm được.',
    formulas: {
      affirmative: 'How many + Danh từ đếm được số nhiều (apples, chairs, people)...?',
      negative: 'How much + Danh từ không đếm được (water, milk, money, time)...?',
      question: 'Hỏi giá: How much is this shirt? / How much does it cost?',
    },
    signals: [
      'Danh từ thêm -s/-es, people, children → How many',
      'water, juice, milk, rice, time, money, sugar → How much',
    ],
    usages: [
      'How many luôn đi với danh từ đếm được ở dạng SỐ NHIỀU (How many apples / chairs / people...).',
      'How much đi với danh từ KHÔNG ĐẾM ĐƯỢC (chất lỏng, tiền bạc, thời gian) hoặc dùng để hỏi giá cả.',
    ],
    examples: [
      {
        en: 'How many apples do you want?',
        vi: 'Bạn muốn bao nhiêu quả táo?',
        level: 'A1',
        highlight: 'How many apples',
      },
      {
        en: 'How many chairs are there in the classroom?',
        vi: 'Có bao nhiêu chiếc ghế trong phòng học?',
        level: 'A1',
        highlight: 'How many chairs',
      },
    ],
  },
  {
    id: 'some-any',
    section: 'quantifiers',
    titleVi: 'Lượng từ: Some / Any',
    titleEn: 'Some vs. Any',
    levels: ['A1', 'A2'],
    summaryVi: 'Cùng mang nghĩa "một vài / một ít", dùng được cho cả danh từ đếm được số nhiều và không đếm được.',
    formulas: {
      affirmative: 'Some: Dùng trong câu KHẲNG ĐỊNH (I need some water / some apples).',
      negative: 'Any: Dùng trong câu PHỦ ĐỊNH (There aren’t any oranges).',
      question: 'Any dùng trong câu HỎI thông thường · Ngoại lệ: lời mời/đề nghị (Would you like...?) dùng SOME.',
    },
    signals: [
      'Câu khẳng định (+) → some',
      'Câu phủ định (not / aren’t / isn’t) → any',
      'Would you like ...? / Can I have ...? → some',
    ],
    usages: [
      'Dùng "some" trong câu khẳng định và các câu mời/đề nghị lịch sự (Would you like some milk?).',
      'Dùng "any" trong câu phủ định có "not" và câu hỏi xác nhận có hay không.',
    ],
    examples: [
      {
        en: 'Would you like to drink some milk?',
        vi: 'Bạn có muốn uống một chút sữa không?',
        level: 'A2',
        highlight: 'Would you like ... some milk',
      },
      {
        en: "There aren't any oranges.",
        vi: 'Không còn quả cam nào cả.',
        level: 'A2',
        highlight: "aren't any oranges",
      },
    ],
  },
  {
    id: 'alot-much-many',
    section: 'quantifiers',
    titleVi: 'Lượng từ chỉ số lượng lớn: A lot of / Much / Many',
    titleEn: 'A lot of, Much & Many',
    levels: ['A1', 'A2'],
    summaryVi: 'Cách chọn đúng "a lot of", "much", "many" theo loại câu và loại danh từ trong đề thi.',
    formulas: {
      affirmative: 'A lot of / Lots of + N đếm được số nhiều HOẶC N không đếm được (hay dùng trong câu khẳng định)',
      negative: 'Much + N không đếm được (time, water, juice) — thường dùng trong câu phủ định & nghi vấn',
      question: 'Many + N đếm được số nhiều (people, books) — thường dùng trong câu phủ định & nghi vấn',
    },
    signals: [
      'There isn’t ___ time/water/juice → much',
      'There aren’t ___ people/books → many',
      'Câu khẳng định (+): a lot of + N (cả 2 loại)',
    ],
    usages: [
      '"A lot of" linh hoạt nhất: dùng được cho cả danh từ đếm được số nhiều (a lot of people) lẫn không đếm được (a lot of water) ở câu khẳng định.',
      '"Much" CHỈ đi với danh từ không đếm được; "Many" CHỈ đi với danh từ đếm được số nhiều.',
      'Mẹo bậc A2: "a few" + N đếm được số nhiều; "a little" + N không đếm được.',
    ],
    examples: [
      {
        en: "There isn't much time left before the meeting starts.",
        vi: 'Không còn nhiều thời gian trước khi cuộc họp bắt đầu.',
        level: 'A1',
        highlight: "isn't much time",
      },
      {
        en: "There aren't many people at the party today.",
        vi: 'Hôm nay không có nhiều người ở bữa tiệc.',
        level: 'A2',
        highlight: "aren't many people",
      },
    ],
  },
  {
    id: 'there-is-are',
    section: 'quantifiers',
    titleVi: 'Cấu trúc tồn tại: There is / There are',
    titleEn: 'There is & There are',
    levels: ['A1', 'A2'],
    summaryVi: 'Diễn tả "có cái gì đó ở đâu đó", chia theo danh từ đứng ngay phía sau.',
    formulas: {
      affirmative: 'There is + a/an + N số ít (hoặc N không đếm được)   |   There are + N số nhiều',
      negative: 'There isn’t + N số ít / không đếm được   |   There aren’t + any + N số nhiều',
      question: 'Is there + ...?   |   Are there + ...?',
    },
    signals: [
      'a table / a book / much water → There is / isn’t',
      'a lot of people / two books / any oranges → There are / aren’t',
    ],
    usages: [
      'Dùng "There is" khi danh từ theo sau là số ít (có a/an) hoặc danh từ không đếm được.',
      'Dùng "There are" khi danh từ theo sau ở dạng số nhiều (people, books, chairs, a lot of people).',
    ],
    examples: [
      {
        en: 'There is a book on the table.',
        vi: 'Có một cuốn sách ở trên bàn.',
        level: 'A1',
        highlight: 'There is a book',
      },
      {
        en: 'There are a lot of people in the park today.',
        vi: 'Hôm nay có rất nhiều người trong công viên.',
        level: 'A1',
        highlight: 'There are a lot of people',
      },
    ],
  },

  // ==================== 3. GIỚI TỪ (2 CARDS) ====================
  {
    id: 'prep-time',
    section: 'prepositions',
    titleVi: 'Giới từ chỉ thời gian: in, on, at',
    titleEn: 'Prepositions of Time (in / on / at)',
    levels: ['A1', 'A2'],
    summaryVi: 'Quy tắc tam giác ngược từ khoảng thời gian lớn (in) → ngày cụ thể (on) → giờ chính xác (at).',
    formulas: {
      affirmative: 'IN + buổi (in the morning), tháng (in May), mùa (in summer), năm (in 2025)',
      negative: 'ON + thứ trong tuần (on Monday), ngày tháng (on May 5th), ngày lễ có Day (on Christmas Day)',
      question: 'AT + giờ cụ thể (at 7 o’clock), thời điểm cố định (at night, at noon, at the weekend)',
    },
    signals: [
      'at 7 o’clock / at night / at noon',
      'on Monday / on Mondays / on Friday morning',
      'in the morning / in summer / in 2025',
    ],
    usages: [
      'Nhớ nhanh theo độ lớn: IN (lớn: năm, mùa, tháng, buổi) > ON (trung bình: thứ, ngày cụ thể) > AT (nhỏ nhất: giờ chính xác, at night).',
      'Chú ý ngoại lệ hay bẫy: "in the morning" nhưng "on Monday morning" (vì có tên thứ).',
    ],
    quickTableTitle: 'Bảng tra nhanh IN – ON – AT',
    quickTable: [
      { left: 'AT (giờ, mốc ngắn)', right: 'at 7 o’clock, at 12:30, at night, at lunchtime' },
      { left: 'ON (thứ, ngày)', right: 'on Monday, on weekends (US), on 15th June' },
      { left: 'IN (buổi, tháng, mùa, năm)', right: 'in the morning, in July, in winter, in 2010' },
    ],
    examples: [
      {
        en: 'I have a meeting on Monday.',
        vi: 'Tôi có một cuộc họp vào thứ Hai.',
        level: 'A1',
        highlight: 'on Monday',
      },
      {
        en: "I study English at 7 o'clock.",
        vi: 'Tôi học tiếng Anh vào lúc 7 giờ.',
        level: 'A1',
        highlight: "at 7 o'clock",
      },
    ],
  },
  {
    id: 'prep-place',
    section: 'prepositions',
    titleVi: 'Giới từ chỉ nơi chốn & vị trí',
    titleEn: 'Prepositions of Place',
    levels: ['A1', 'A2'],
    summaryVi: 'Bộ 7 giới từ không gian xuất hiện thường xuyên trong Part III và câu mô tả vị trí đồ vật / địa điểm.',
    formulas: {
      affirmative: 'S + be (am/is/are) + Giới từ vị trí + Địa điểm / Đồ vật',
      negative: 'Cặp bắt buộc: between A and B (ở giữa 2 vật/địa điểm)',
      question: 'Where is / are + S? → It is under / on / next to / in front of / behind...',
    },
    signals: [
      'in (bên trong)',
      'on (trên bề mặt)',
      'under (ở dưới)',
      'between ... and ... (ở giữa)',
      'next to (bên cạnh)',
      'in front of (phía trước)',
      'behind (phía sau)',
    ],
    usages: [
      '"between" luôn đi kèm với "and" khi chỉ vị trí ở giữa 2 đối tượng (between the library and the park).',
      'Phân biệt "in" (bên trong không gian kín: in the room, in the kitchen) với "on" (tiếp xúc bề mặt: on the table, on the bed).',
      '"in front of" (phía trước) trái nghĩa với "behind" (phía sau); "next to" = ngay bên cạnh.',
    ],
    quickTableTitle: 'Nghĩa 7 giới từ nơi chốn cốt lõi',
    quickTable: [
      { left: 'in / on / under', right: 'bên trong / ở trên bề mặt / ở phía dưới' },
      { left: 'between ... and ...', right: 'ở giữa (hai vật hoặc hai địa điểm)' },
      { left: 'next to / near', right: 'ngay bên cạnh / ở gần' },
      { left: 'in front of ↔ behind', right: 'ở phía trước ↔ ở phía sau' },
    ],
    examples: [
      {
        en: 'The cat is under the table.',
        vi: 'Con mèo đang ở dưới gầm bàn.',
        level: 'A1',
        highlight: 'under the table',
      },
      {
        en: 'The restaurant is between the library and the park, but it is not near the supermarket.',
        vi: 'Nhà hàng nằm giữa thư viện và công viên, nhưng không ở gần siêu thị.',
        level: 'A1',
        highlight: 'between ... and ...',
      },
    ],
  },

  // ==================== 4. KHUYẾT THIẾU, SỞ HỮU & SO SÁNH (3 CARDS) ====================
  {
    id: 'modals',
    section: 'modals_comparison',
    titleVi: 'Động từ khuyết thiếu: Can / Could / Should / Must',
    titleEn: 'Modal Verbs',
    levels: ['A1', 'A2'],
    summaryVi: 'Diễn tả khả năng, lời khuyên, sự bắt buộc hoặc cấm đoán — luôn cộng động từ nguyên mẫu không "to".',
    formulas: {
      affirmative: 'S + can / could / should / must + V-nguyên mẫu',
      negative: 'S + can’t / couldn’t / shouldn’t / mustn’t + V-nguyên mẫu',
      question: 'Can / Could / Should + S + V-nguyên mẫu?',
    },
    signals: [
      'can (khả năng hiện tại)',
      'could (khả năng quá khứ / yêu cầu lịch sự)',
      'should (lời khuyên: nên)',
      'must / mustn’t (bắt buộc / cấm tuyệt đối — hay gặp ở Biển báo)',
    ],
    usages: [
      'Can / Can’t: khả năng ở hiện tại hoặc sự cho phép (Can you swim?).',
      'Could: khả năng trong quá khứ (when he was younger) hoặc nhờ vả lịch sự (Could you help me?).',
      'Should / Shouldn’t: đưa ra lời khuyên nên hay không nên làm gì (You should eat a lot of vegetables).',
      'Must / Mustn’t: nghĩa vụ bắt buộc hoặc biển cấm (You must not drive fast here).',
    ],
    examples: [
      {
        en: 'You should eat a lot of vegetables.',
        vi: 'Bạn nên ăn nhiều rau củ.',
        level: 'A1',
        highlight: 'should eat',
      },
      {
        en: 'He could swim very well when he was younger.',
        vi: 'Anh ấy có thể bơi rất giỏi khi còn trẻ.',
        level: 'A2',
        highlight: 'could swim ... when he was younger',
      },
    ],
  },
  {
    id: 'possessives',
    section: 'modals_comparison',
    titleVi: 'Tính từ sở hữu (Possessive Adjectives)',
    titleEn: 'my, your, his, her, its, our, their',
    levels: ['A1', 'A2'],
    summaryVi: 'Đứng ngay trước danh từ để chỉ quyền sở hữu của người hoặc vật.',
    formulas: {
      affirmative: 'Tính từ sở hữu (my / your / his / her / its / our / their) + Danh từ',
      negative: 'Không dùng mạo từ a/an/the đứng chung với tính từ sở hữu (Sai: the my book → Đúng: my book)',
      question: 'Whose + N + is this? → This is my / our / her + N.',
    },
    signals: [
      'I → my · You → your',
      'He → his · She → her · It → its',
      'We → our · They → their',
    ],
    usages: [
      'Tính từ sở hữu LUÔN cần một danh từ theo sau (my book, our house, her homework).',
      'Xác định đúng chủ ngữ tương ứng trong câu để chọn đúng tính từ sở hữu (She is doing her homework).',
    ],
    quickTableTitle: 'Bảng chuyển đổi Đại từ chủ ngữ → Tính từ sở hữu',
    quickTable: [
      { left: 'I → my · We → our', right: 'You → your · They → their' },
      { left: 'He → his · She → her', right: 'It → its (không có dấu nháy)' },
    ],
    examples: [
      {
        en: 'This is my book.',
        vi: 'Đây là cuốn sách của tôi.',
        level: 'A1',
        highlight: 'my book',
      },
      {
        en: 'This is our house.',
        vi: 'Đây là ngôi nhà của chúng tôi.',
        level: 'A1',
        highlight: 'our house',
      },
    ],
  },
  {
    id: 'comparisons',
    section: 'modals_comparison',
    titleVi: 'Câu so sánh hơn & So sánh nhất',
    titleEn: 'Comparatives & Superlatives (Trọng tâm A2)',
    levels: ['A2'],
    summaryVi: 'So sánh giữa 2 đối tượng (than) và so sánh nhất trong một nhóm từ 3 đối tượng trở lên (the ...).',
    formulas: {
      affirmative: 'So sánh hơn: Adj ngắn + -er + than   |   more + Adj dài + than',
      negative: 'So sánh nhất: the + Adj ngắn + -est   |   the most + Adj dài',
      question: 'So sánh bằng: as + Adj / Adv + as',
    },
    signals: [
      'than → So sánh hơn (-er / more)',
      'the ... in our class / in the world → So sánh nhất (-est / the most)',
      'as ... as → So sánh bằng',
    ],
    usages: [
      'Tính từ ngắn (1 âm tiết hoặc 2 âm tiết kết thúc bằng -y, -er): thêm -er / -est (younger, cleverer, happiest, nearest).',
      'Tính từ dài (từ 2 âm tiết trở lên như intelligent, expensive, comfortable): dùng "more ... than" và "the most ...".',
      'Bất quy tắc cần thuộc: good → better → the best; bad → worse → the worst; far → farther/further.',
    ],
    examples: [
      {
        en: 'Tom is more intelligent than Peter.',
        vi: 'Tom thông minh hơn Peter.',
        level: 'A2',
        highlight: 'more intelligent than',
      },
      {
        en: 'She is the most intelligent student in our class.',
        vi: 'Cô ấy là học sinh thông minh nhất trong lớp chúng tôi.',
        level: 'A2',
        highlight: 'the most intelligent',
      },
    ],
  },
];

export interface GrammarTopicRef {
  id: string;
  shortTitle: string;
}

const TOPIC_BY_ID = new Map<string, GrammarTopicCard>(
  GRAMMAR_TOPICS.map((t) => [t.id, t])
);

const SHORT_TITLES: Record<string, string> = {
  'present-simple': 'Thì Hiện tại đơn',
  'present-continuous': 'Thì Hiện tại tiếp diễn',
  'past-simple': 'Thì Quá khứ đơn',
  'past-continuous': 'Thì Quá khứ tiếp diễn',
  'future-will-going-to': 'Thì Tương lai (will / going to)',
  'present-perfect': 'Thì Hiện tại hoàn thành',
  'how-much-many': 'How much / How many',
  'some-any': 'Lượng từ Some / Any',
  'alot-much-many': 'A lot of / Much / Many',
  'there-is-are': 'Cấu trúc There is / There are',
  'prep-time': 'Giới từ thời gian (in/on/at)',
  'prep-place': 'Giới từ chỉ nơi chốn',
  modals: 'Động từ khuyết thiếu (Can/Could/Should/Must)',
  possessives: 'Tính từ sở hữu (my/your/his/her...)',
  comparisons: 'So sánh hơn & So sánh nhất',
};

function makeRef(id: string): GrammarTopicRef | null {
  if (!TOPIC_BY_ID.has(id)) return null;
  return {
    id,
    shortTitle: SHORT_TITLES[id] ?? TOPIC_BY_ID.get(id)!.titleVi,
  };
}

export interface QuestionGrammarMatchInput {
  topic?: string;
  prompt?: string;
  explanationVi?: string;
  targetSentence?: string;
  level?: ExamLevel;
}

/**
 * Pure, deterministic mapper connecting any exam question in Góc Ôn Tập
 * to its most relevant GrammarTopicCard for 1-click theory jump.
 */
export function matchGrammarTopicForQuestion(
  input: QuestionGrammarMatchInput
): GrammarTopicRef | null {
  const topic = (input.topic ?? '').toLowerCase();
  const explanation = (input.explanationVi ?? '').toLowerCase();
  const sentence = `${input.prompt ?? ''} ${input.targetSentence ?? ''}`.toLowerCase();

  // 1. High-confidence matches from explicit MCQ topic tag
  if (topic) {
    if (topic.includes('quá khứ tiếp diễn')) return makeRef('past-continuous');
    if (topic.includes('hiện tại hoàn thành') || topic.includes('how long')) return makeRef('present-perfect');
    if (topic.includes('hiện tại tiếp diễn') || topic.includes('tiếp diễn')) return makeRef('present-continuous');
    if (topic.includes('quá khứ đơn')) return makeRef('past-simple');
    if (topic.includes('tương lai') || topic.includes('điều kiện loại 1')) return makeRef('future-will-going-to');
    if (topic.includes('how much') || topic.includes('how many')) return makeRef('how-much-many');
    if (topic.includes('some') || topic.includes('any')) return makeRef('some-any');
    if (topic.includes('much') || topic.includes('many') || topic.includes('a few') || topic.includes('a little') || topic.includes('không đếm được')) {
      return makeRef('alot-much-many');
    }
    if (topic.includes('there is')) return makeRef('there-is-are');
    if (topic.includes('nơi chốn')) return makeRef('prep-place');
    if (topic.includes('thời gian')) return makeRef('prep-time');
    if (topic.includes('so sánh')) return makeRef('comparisons');
    if (topic.includes('khuyết thiếu') || topic.includes('could') || topic.includes('can') || topic.includes('should') || topic.includes('must')) {
      return makeRef('modals');
    }
    if (topic.includes('sở hữu')) return makeRef('possessives');
    if (
      topic.includes('hiện tại đơn') ||
      topic.includes('trạng từ tần suất') ||
      topic.includes('động từ to be')
    ) {
      return makeRef('present-simple');
    }
  }

  // 2. Fallback heuristic using explanationVi + English sentence (covers Scramble, Signs, Comm, and misc MCQ)
  if (explanation.includes('quá khứ tiếp diễn') || /\b(was|were)\s+[a-z]+ing\b/.test(sentence)) {
    return makeRef('past-continuous');
  }
  if (
    explanation.includes('hiện tại hoàn thành') ||
    /\b(have|has)\s+(lived|known|done|eaten|been|visited|worked|studied|finished)\b/.test(sentence) ||
    /\b(since \d{4}|yet\?)/.test(sentence)
  ) {
    return makeRef('present-perfect');
  }
  if (explanation.includes('so sánh') || /\b(more\s+[a-z]+\s+than|the\s+most\s+[a-z]+|\w+er\s+than|\bthe\s+\w+est\b)/.test(sentence)) {
    return makeRef('comparisons');
  }
  if (explanation.includes('how much') || explanation.includes('how many') || /\bhow (much|many)\b/.test(sentence)) {
    return makeRef('how-much-many');
  }
  if (explanation.includes('there is') || explanation.includes('there are') || /\bthere (is|are|isn't|aren't)\b/.test(sentence)) {
    return makeRef('there-is-are');
  }
  if (/\b(some|any)\b/.test(sentence) && (explanation.includes('some') || explanation.includes('any'))) {
    return makeRef('some-any');
  }
  if (explanation.includes('much') || explanation.includes('many') || explanation.includes('a lot of')) {
    return makeRef('alot-much-many');
  }
  if (
    explanation.includes('giới từ chỉ nơi chốn') ||
    /\b(under the|between .+ and|in front of|next to|behind the)\b/.test(sentence)
  ) {
    return makeRef('prep-place');
  }
  if (
    explanation.includes('giới từ') &&
    (explanation.includes('thời gian') || /\b(on monday|on sunday|at \d|in the morning|in summer)\b/.test(sentence))
  ) {
    return makeRef('prep-time');
  }
  if (
    explanation.includes('khuyết thiếu') ||
    explanation.includes('bắt buộc') ||
    explanation.includes('không được') ||
    /\b(must not|mustn't|should not|shouldn't|should|must|can't|cannot|could)\b/.test(sentence)
  ) {
    return makeRef('modals');
  }
  if (explanation.includes('tính từ sở hữu')) {
    return makeRef('possessives');
  }
  if (
    explanation.includes('tương lai') ||
    /\b(will\s+[a-z]+|going to\s+[a-z]+)\b/.test(sentence)
  ) {
    return makeRef('future-will-going-to');
  }
  if (
    explanation.includes('hiện tại tiếp diễn') ||
    /\b(am|is|are)\s+[a-z]+ing\b/.test(sentence)
  ) {
    return makeRef('present-continuous');
  }
  if (
    explanation.includes('quá khứ đơn') ||
    /\b(yesterday|last night|last week|last summer|did you|went to)\b/.test(sentence)
  ) {
    return makeRef('past-simple');
  }
  if (
    explanation.includes('hiện tại đơn') ||
    /\b(every day|usually|always|often|do you|does she|does he)\b/.test(sentence)
  ) {
    return makeRef('present-simple');
  }

  return null;
}
