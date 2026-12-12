const { createTrietQuestions, createFlashcards } = require('./triet_data');

// Real HUST 2026.1 Timetable (Weeks 15-19, Dec 12, 2026 -> Jan 10, 2027)
function buildHustTimetable() {
  const map = {};
  const add = (date, time, name, room) => {
    if (!map[date]) map[date] = [];
    map[date].push({ time, name, room });
  };

  // Sat Dec 12 (end of Week 15)
  add('2026-12-12', '06:45 – 10:05', 'IT3280E · CA Lab', 'B1-203');
  add('2026-12-12', '08:25 – 10:05', 'SSH1111 · Triết (Học bù)', 'Teams');

  // Helper for Weeks 16 (Dec 14-20), 17 (Dec 21-27), 18 (Dec 28 - Jan 3)
  const weekStarts = [
    { start: '2026-12-14', week: 16, even: true },
    { start: '2026-12-21', week: 17, even: false },
    { start: '2026-12-28', week: 18, even: true }
  ];

  const offsetDate = (iso, days) => {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  for (const w of weekStarts) {
    const mon = offsetDate(w.start, 0);
    const tue = offsetDate(w.start, 1);
    const wed = offsetDate(w.start, 2);
    const thu = offsetDate(w.start, 3);
    const sat = offsetDate(w.start, 5);

    // Monday
    add(mon, '12:30 – 14:55', 'IT3283E · Computer Architecture', 'D9-405');
    add(mon, '15:05 – 17:30', 'IT4172E · Signal Processing', 'D9-306');

    // Tuesday
    add(tue, '12:30 – 14:00', 'PH1120E · Vật lý đại cương II (LT)', 'D9-401');
    if (w.even) add(tue, '14:10 – 15:50', 'PH1120E · Vật lý đại cương II (BT)', 'D9-403');
    add(tue, '16:00 – 17:30', 'SSH1111 · Triết học Mác - Lênin (LT)', 'D9-401');

    // Wednesday
    add(wed, '08:00 – 09:00', 'PE2401 · Bóng bàn 1', 'NTD');
    add(wed, '12:30 – 14:00', 'IT3170E · Applied Algorithms', 'D9-401');
    if (w.even) add(wed, '15:05 – 17:30', 'ED3220 · Kỹ năng mềm', 'D5-101');

    // Thursday
    add(thu, '12:30 – 14:00', 'MI2020E · Prob & Stat (LT)', 'D9-402');
    if (w.even) add(thu, '14:10 – 15:50', 'MI2020E · Prob & Stat (BT)', 'D9-402');
    if (!w.even) add(thu, '16:00 – 17:30', 'SSH1111 · Triết học Mác - Lênin (BT)', 'D9-402');

    // Friday: FREE! (IT3170E TN finished at Week 15)
    // Saturday
    add(sat, '06:45 – 10:05', 'IT3280E · CA Lab', 'B1-203');
  }

  // Week 19: only Thu Jan 7 BT Triết
  add('2027-01-07', '16:00 – 17:30', 'SSH1111 · Triết (BT)', 'D9-402');

  return map;
}

function createInitialState() {
  const subjects = [
    {
      id: 'physics2',
      code: 'PH1120E',
      name: 'Physics II (VLĐC II)',
      shortName: 'Lý 2',
      color: '#C84B31',
      examDate: '2027-01-07',
      nextExamDate: '2027-01-07',
      priority: 'Ưu tiên #1 · Kém tự tin nhất',
      statusNote: 'Chưa ôn gì từ phần giữa kì → dồn lực Chương 4–9 + Công thức & Bài tập định hướng.',
      baseProgress: 15,
      progress: 15,
      localFiles: [
        { label: 'Công thức VL2 chuẩn hóa', path: 'D:\\2026.1\\VLDC II\\Công thức Vật lý đại cương II (PH1120) - Bản chuẩn hóa.pdf' },
        { label: 'Bài tập định hướng PH1120E', path: 'D:\\2026.1\\VLDC II\\Exercise\\PH1120E_Physics II_The List of Oriented Exercises.pdf' },
        { label: 'Ch.4 Từ trường (Buổi 7)', path: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 7-Chương 4-Từ trường-end.pdf' },
        { label: 'Ch.5 Cảm ứng điện từ (Buổi 11)', path: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-Buổi 11-Chương 5-Cảm ứng điện từ.pdf' },
        { label: 'Ch.6 Vật liệu từ (Buổi 12)', path: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 12-chương 6-Vật liệu từ.pdf' },
        { label: 'Ch.7 Trường điện từ (Buổi 13)', path: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 13 - Chương 7-Trường điện từ-end.pdf' },
        { label: 'Ch.8 + Ch.9 (Buổi 14)', path: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 14- Chương 8+Chương 9.pdf' }
      ],
      webLinks: [
        { label: 'Tài liệu VLĐC 2 CTTT (tailieuhust)', url: 'https://tailieuhust.com/tai-lieu-vat-ly-dai-cuong-2-cttt-hust/' },
        { label: 'Đề CK & Trắc nghiệm thầy Đức', url: 'https://tailieuhust.com/tai-lieu-mon-vat-ly-dai-cuong-2-hust/' },
        { label: 'Ebook VLĐC 2 (TN & Tự luận)', url: 'https://tailieuhust.com/ebook-vat-ly-dai-cuong-2-tai-lieu-hust/' }
      ]
    },
    {
      id: 'algo',
      code: 'IT3170E',
      name: 'Applied Algorithms',
      shortName: 'Algo',
      color: '#B87A14',
      examDate: '2027-01-08',
      nextExamDate: '2027-01-08',
      priority: 'Ưu tiên #2 · Cụm 3 ngày liền',
      statusNote: 'Đã học tới Graph (Cut Vertex & Bridge), chưa code lại từ sau GK (phần DP) → cần luyện code lại từ DP → Graph → NP-Complete.',
      baseProgress: 38,
      progress: 38,
      localFiles: [
        { label: 'Chap 5: Dynamic Programming', path: 'D:\\2026.1\\Applied Algorithms\\Slide\\Chap5-dynamic-programming.pdf' },
        { label: 'Chap 6: Graph DFS / Cut Vertex', path: 'D:\\2026.1\\Applied Algorithms\\Slide\\week10-chap6-graph-algorithms_DFS.pdf' },
        { label: 'Chap 6: Sum Path on Tree', path: 'D:\\2026.1\\Applied Algorithms\\Slide\\week11-chap6-graph-algorithms_sum_path_on_tree.pdf' },
        { label: 'Chap 6: MaxFlow & Matching', path: 'D:\\2026.1\\Applied Algorithms\\Slide\\week12-chap6-MaxFlow-max-matching-Hungarian.pdf' },
        { label: 'Chap 7: NP-Complete', path: 'D:\\2026.1\\Applied Algorithms\\Slide\\week15-chap7-np-complete.pdf' },
        { label: 'Ôn tập trắc nghiệm TTUD', path: 'D:\\2026.1\\Applied Algorithms\\Midterm Test\\Thuật toán ứng dụng - ôn tập trắc nghiệm.pdf' }
      ],
      webLinks: [
        { label: 'Đề Cũ IT3170 (25 đề · 339 câu)', url: 'https://dodangchien.id.vn/courses/40' },
        { label: 'Thi thử & Replay (dodangchien)', url: 'https://dodangchien.id.vn/tests' }
      ]
    },
    {
      id: 'probstat',
      code: 'MI2020E',
      name: 'Prob & Stat (XSTK)',
      shortName: 'XSTK',
      color: '#2B5B84',
      examDate: '2027-01-09',
      nextExamDate: '2027-01-09',
      priority: 'Ưu tiên #3 · Cụm 3 ngày liền',
      statusNote: 'Đang học Chương 4 (tiến độ ~30%) → hoàn thiện 70% Chương 4 + Chương 5 + tổng ôn đề cuối kì.',
      baseProgress: 48,
      progress: 48,
      localFiles: [
        { label: 'Chapter 4 Slides', path: 'D:\\2026.1\\XSTK\\chapter_4_.9m.pdf' },
        { label: 'Chapter 5 Slides', path: 'D:\\2026.1\\XSTK\\chapter_5_.8m.pdf' },
        { label: 'Problems Ch.1–2–3', path: 'D:\\2026.1\\XSTK\\MI2020E Problems of chaper 1-2-3.pdf' },
        { label: 'Đề MI2020E 2025.1', path: 'D:\\2026.1\\XSTK\\Midterm Test\\XSTK_MI2020E_20251.pdf' }
      ],
      webLinks: [
        { label: 'XSTK CTTT Tiếng Anh (tailieuhust)', url: 'https://tailieuhust.com/tai-lieu-xac-suat-thong-ke-cttt/' },
        { label: 'Giải BT & Đề CK MI2020', url: 'https://tailieuhust.com/tai-lieu-mon-xac-suat-thong-ke-hust/' }
      ]
    },
    {
      id: 'ca',
      code: 'IT3283E',
      name: 'Computer Architecture',
      shortName: 'CA',
      color: '#4B6B50',
      examDate: '2027-01-11',
      nextExamDate: '2027-01-11',
      priority: 'Ưu tiên #4 · Chưa ôn sau GK',
      statusNote: 'Chưa ôn gì từ phần giữa kì → tập trung Chap 5 CPU, Chap 6 Memory, Chap 7 IO & RISC-V.',
      baseProgress: 20,
      progress: 20,
      localFiles: [
        { label: 'Chap 4: Arithmetics', path: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap4-Arithmetics.pdf' },
        { label: 'Chap 5: CPU', path: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap5-CPU.pdf' },
        { label: 'Chap 6: Memory', path: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap6-Memory.pdf' },
        { label: 'Chap 7: IO System', path: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap7-IO System.pdf' },
        { label: 'RISC-V Instruction Summary', path: 'D:\\2026.1\\Computer Architecture\\RISC-V Instruction Set Summary_ Key Formats and Operations - Studocu.pdf' }
      ],
      webLinks: [
        { label: 'Đề Cũ IT3030 (18 đề · 729 câu)', url: 'https://dodangchien.id.vn/courses/22' },
        { label: 'Đề Cũ CA Lab IT3280', url: 'https://dodangchien.id.vn/courses/23' }
      ]
    },
    {
      id: 'triet',
      code: 'SSH1111',
      name: 'Triết học Mác - Lênin',
      shortName: 'Triết',
      color: '#2D6A4F',
      examDate: '2027-01-14',
      nextExamDate: '2027-01-14',
      priority: 'Rải đều mỗi ngày 35–45p',
      statusNote: 'Chưa học câu nào (0/15 câu trọng tâm). Dùng Flashcard 3D + 3 Cấp độ + gom cụm liên thông File 1 × File 2.',
      baseProgress: 0,
      progress: 0,
      localFiles: [
        { label: 'Câu hỏi ôn tập 2026.1 (.docx)', path: 'D:\\2026.1\\Triết\\2026.1 - CÂU HỎI ÔN TẬP TH.docx' },
        { label: 'Giáo trình Triết học', path: 'D:\\2026.1\\Triết\\giao_trinh_triet_hoc_1.1m.pdf' },
        { label: 'CLB Hỗ trợ Học tập', path: 'D:\\2026.1\\Triết\\Triết học Mác Lênin_CLB Hỗ trợ Học tập.pdf' }
      ],
      webLinks: [
        { label: 'Đề cương SSH1111 (tailieuhust)', url: 'https://tailieuhust.com/tai-lieu-mon-triet-hoc-mac-lenin-triet-1-hust/' }
      ]
    },
    {
      id: 'signal',
      code: 'IT4172E',
      name: 'Signal Processing',
      shortName: 'Signal',
      color: '#6B5B95',
      examDate: '2027-01-20',
      midtermDate: '2026-12-21',
      nextExamDate: '2026-12-21',
      priority: 'Thi GK 21/12 (còn 9 ngày!) · CK 20/01',
      statusNote: 'Đã ôn xong file viết tay thầy Tùng (20261 - IT4172E.pdf); chỉ cần bổ sung buổi gần nhất + buổi T2 14/12 & luyện đề GK trước 21/12.',
      baseProgress: 62,
      progress: 62,
      localFiles: [
        { label: 'Bài viết tay thầy Tùng (20261 - IT4172E.pdf)', path: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf' },
        { label: 'SOICT Lecture Note', path: 'D:\\2026.1\\Signal Processing\\SOICT_LectureNote_SignalProcessing (1).pdf' },
        { label: 'Đề GK 2024.1', path: 'D:\\2026.1\\Signal Processing\\MIdterm Test\\Xử lý tín hiệu - giữa kì 20241.pdf' },
        { label: 'Đề GK 2021.1', path: 'D:\\2026.1\\Signal Processing\\MIdterm Test\\Xử lý tín hiệu - giữa kì 20211.pdf' }
      ],
      webLinks: [
        { label: 'Đề Cũ IT4172 (7 đề · 256 câu)', url: 'https://dodangchien.id.vn/courses/51' }
      ]
    }
  ];

  // Exam calendar markers (NO birthday!)
  const exams = [
    { date: '2026-12-21', subjectId: 'signal', label: 'GK Signal', fullTitle: 'Thi Giữa kì Signal Processing (IT4172E)', color: '#6B5B95', isMidterm: true },
    { date: '2027-01-07', subjectId: 'physics2', label: 'CK Lý 2', fullTitle: 'Thi Cuối kì Physics II (PH1120E)', color: '#C84B31' },
    { date: '2027-01-08', subjectId: 'algo', label: 'CK Algo', fullTitle: 'Thi Cuối kì Applied Algorithms (IT3170E)', color: '#B87A14' },
    { date: '2027-01-09', subjectId: 'probstat', label: 'CK XSTK', fullTitle: 'Thi Cuối kì Prob & Stat (MI2020E)', color: '#2B5B84' },
    { date: '2027-01-11', subjectId: 'ca', label: 'CK CA', fullTitle: 'Thi Cuối kì Computer Architecture (IT3283E)', color: '#4B6B50' },
    { date: '2027-01-14', subjectId: 'triet', label: 'CK Triết', fullTitle: 'Thi Cuối kì Triết học Mác - Lênin (SSH1111)', color: '#2D6A4F' },
    { date: '2027-01-20', subjectId: 'signal', label: 'CK Signal', fullTitle: 'Thi Cuối kì Signal Processing (IT4172E)', color: '#6B5B95' }
  ];

  // Complete 39-day study schedule (2026-12-12 -> 2027-01-19, NO empty days!)
  // Phase 1 (12/12–17/12): Build core Lý 2 (Ch.4–7), Algo (DP->Graph), XSTK (Ch.4–5), CA (Ch.4–5), Triết daily
  // Phase 2 (18/12–20/12): Focus GK Signal (21/12) + maintain Lý 2 & Triết
  // Phase 3 (21/12–01/01): Finish 100% Lý 2, Algo, XSTK, CA, 15/15 Triết
  // Phase 4 (02/01–06/01): Pre-exam taper — 02–03/01 Algo & XSTK; 04–06/01 100% Lý 2 (exam 07/01)
  // Phase 5 (07/01–19/01): 100% focused on the immediately upcoming exam!
  const studyBlocks = {
    // === PHASE 1: FOUNDATION (12/12 - 17/12) ===
    '2026-12-12': [
      { id: 'b12_1', subjectId: 'physics2', time: '10:30 – 12:00', title: 'Lý 2 · Chương 4: Từ trường (Buổi 7–8) + Tóm tắt công thức', file: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 7-Chương 4-Từ trường-end.pdf', webUrl: 'https://tailieuhust.com/tai-lieu-vat-ly-dai-cuong-2-cttt-hust/', webLabel: 'tailieuhust VL2', done: false },
      { id: 'b12_2', subjectId: 'algo', time: '14:30 – 16:15', title: 'Algo · Code lại Dynamic Programming (Knapsack, LIS, Coin Change)', file: 'D:\\2026.1\\Applied Algorithms\\Slide\\Chap5-dynamic-programming.pdf', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false },
      { id: 'b12_3', subjectId: 'triet', time: '21:00 – 21:40', title: 'Triết (Cụm 1) · Flashcard + 3 Cấp độ Câu 1 (6đ & 4đ)', file: 'D:\\2026.1\\Triết\\2026.1 - CÂU HỎI ÔN TẬP TH.docx', done: false }
    ],
    '2026-12-13': [
      { id: 'b13_1', subjectId: 'physics2', time: '08:30 – 10:45', title: 'Lý 2 · Chương 4: Từ trường (Buổi 9–10) + Bài tập định hướng', file: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 9-chương 4 Từ trường-end.pdf', webUrl: 'https://tailieuhust.com/ebook-vat-ly-dai-cuong-2-tai-lieu-hust/', webLabel: 'Ebook VL2', done: false },
      { id: 'b13_2', subjectId: 'probstat', time: '14:00 – 16:00', title: 'XSTK · Hoàn thiện nốt 70% Chapter 4 (Ước lượng & Kiểm định)', file: 'D:\\2026.1\\XSTK\\chapter_4_.9m.pdf', webUrl: 'https://tailieuhust.com/tai-lieu-xac-suat-thong-ke-cttt/', webLabel: 'XSTK CTTT', done: false },
      { id: 'b13_3', subjectId: 'signal', time: '19:30 – 20:45', title: 'Signal (GK 21/12) · Tổng hợp lại kiến thức buổi gần nhất + File thầy Tùng', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', deadlineDate: '2026-12-21', done: false },
      { id: 'b13_4', subjectId: 'triet', time: '21:00 – 21:40', title: 'Triết (Cụm 2) · Ôn Cụm 1 + Câu 2 (6đ): Định nghĩa Vật chất Lênin', done: false }
    ],
    '2026-12-14': [
      { id: 'b14_1', subjectId: 'physics2', time: '08:15 – 10:15', title: 'Lý 2 · Chương 5: Cảm ứng điện từ (Buổi 11) + Công thức', file: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-Buổi 11-Chương 5-Cảm ứng điện từ.pdf', done: false },
      { id: 'b14_2', subjectId: 'triet', time: '10:30 – 11:15', title: 'Triết (Cụm 3) · Câu 3 (6đ): Nguồn gốc & Bản chất Ý thức', done: false },
      { id: 'b14_3', subjectId: 'signal', time: '20:00 – 21:30', title: 'Signal (GK 21/12) · Ghi chép & ôn ngay bài học chiều T2 14/12', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', webUrl: 'https://dodangchien.id.vn/courses/51', webLabel: 'Đề Cũ IT4172', deadlineDate: '2026-12-21', done: false }
    ],
    '2026-12-15': [
      { id: 'b15_1', subjectId: 'algo', time: '08:30 – 10:30', title: 'Algo · Code lại DP nâng cao + Graph DFS, Cut Vertex & Bridge', file: 'D:\\2026.1\\Applied Algorithms\\Slide\\week10-chap6-graph-algorithms_DFS.pdf', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false },
      { id: 'b15_2', subjectId: 'ca', time: '19:45 – 21:15', title: 'CA · Khởi động sau GK: Chap 4 Arithmetics + RISC-V Summary', file: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap4-Arithmetics.pdf', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false },
      { id: 'b15_3', subjectId: 'triet', time: '21:20 – 21:55', title: 'Triết (Cụm 4) · Câu 4 (6đ): Nguyên tắc Toàn diện & MLHPB', done: false }
    ],
    '2026-12-16': [
      { id: 'b16_1', subjectId: 'physics2', time: '09:30 – 11:30', title: 'Lý 2 · Chương 6: Vật liệu từ (Buổi 12) + Giải BT định hướng', file: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 12-chương 6-Vật liệu từ.pdf', done: false },
      { id: 'b16_2', subjectId: 'probstat', time: '19:45 – 21:15', title: 'XSTK · Chapter 5 (Phần 1) + Tóm tắt công thức cốt lõi', file: 'D:\\2026.1\\XSTK\\chapter_5_.8m.pdf', webUrl: 'https://tailieuhust.com/tai-lieu-mon-xac-suat-thong-ke-hust/', webLabel: 'tailieuhust XSTK', done: false },
      { id: 'b16_3', subjectId: 'triet', time: '21:20 – 21:55', title: 'Triết (Cụm 5) · Câu 5 (6đ): Quy luật Lượng – Chất', done: false }
    ],
    '2026-12-17': [
      { id: 'b17_1', subjectId: 'physics2', time: '08:30 – 10:45', title: 'Lý 2 · Chương 7: Trường điện từ (Buổi 13) + Phương trình Maxwell', file: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 13 - Chương 7-Trường điện từ-end.pdf', done: false },
      { id: 'b17_2', subjectId: 'ca', time: '19:45 – 21:15', title: 'CA · Chap 5: CPU Datapath & Pipeline (Phần 1)', file: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap5-CPU.pdf', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false },
      { id: 'b17_3', subjectId: 'triet', time: '21:20 – 21:55', title: 'Triết · Ôn SM-2 Cụm 1–5 + Câu 6 (6đ): Con đường nhận thức', done: false }
    ],

    // === PHASE 2: FOCUS GK SIGNAL (18/12 - 20/12 -> EXAM 21/12) ===
    '2026-12-18': [
      { id: 'b18_1', subjectId: 'signal', time: '08:30 – 11:00', title: 'Signal (Sát GK 21/12) · Ôn trọn bộ File thầy Tùng + 2 buổi mới nhất', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', deadlineDate: '2026-12-21', done: false },
      { id: 'b18_2', subjectId: 'signal', time: '14:00 – 16:30', title: 'Signal (Sát GK 21/12) · Giải đề GK 2021.1 + 2024.1 bấm giờ', file: 'D:\\2026.1\\Signal Processing\\MIdterm Test\\Xử lý tín hiệu - giữa kì 20241.pdf', webUrl: 'https://dodangchien.id.vn/courses/51', webLabel: 'Đề Cũ IT4172', deadlineDate: '2026-12-21', done: false },
      { id: 'b18_3', subjectId: 'physics2', time: '19:30 – 21:00', title: 'Lý 2 · Chương 8 + Chương 9 (Buổi 14) — Khép lại lý thuyết', file: 'D:\\2026.1\\VLDC II\\Tiếng Việt\\PH1120-buổi 14- Chương 8+Chương 9.pdf', done: false },
      { id: 'b18_4', subjectId: 'triet', time: '21:15 – 21:50', title: 'Triết (Cụm 7) · Câu 7 (6đ): LLSX–QHSX (nền Câu 3–4–5 4đ)', done: false }
    ],
    '2026-12-19': [
      { id: 'b19_1', subjectId: 'signal', time: '14:00 – 16:30', title: 'Signal (Sát GK 21/12) · Replay 2 đề GK trên dodangchien.id.vn/courses/51', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', webUrl: 'https://dodangchien.id.vn/courses/51', webLabel: 'Đề Cũ IT4172', deadlineDate: '2026-12-21', done: false },
      { id: 'b19_2', subjectId: 'signal', time: '19:30 – 21:00', title: 'Signal (Sát GK 21/12) · Chữa lỗi sai & Ghi nhớ dạng bài trọng tâm', file: 'D:\\2026.1\\Signal Processing\\SOICT_LectureNote_SignalProcessing (1).pdf', deadlineDate: '2026-12-21', done: false },
      { id: 'b19_3', subjectId: 'triet', time: '21:15 – 21:50', title: 'Triết (Cụm 8) · Câu 8 (6đ): TTXH–YTXH (nền Câu 6–7 4đ)', done: false }
    ],
    '2026-12-20': [
      { id: 'b20_1', subjectId: 'signal', time: '08:30 – 11:30', title: 'Signal (Ngày cuối trước GK 21/12) · Tổng duyệt File thầy Tùng + Làm đề chốt', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', webUrl: 'https://dodangchien.id.vn/courses/51', webLabel: 'Đề Cũ IT4172', deadlineDate: '2026-12-21', done: false },
      { id: 'b20_2', subjectId: 'signal', time: '14:30 – 16:30', title: 'Signal · Lướt lại bảng biến đổi, LTI & công thức hay nhầm', file: 'D:\\2026.1\\Signal Processing\\Tiếng Anh\\unit_4_linear_time-invariant_discrete-time_systems_.6m.pdf', deadlineDate: '2026-12-21', done: false },
      { id: 'b20_3', subjectId: 'triet', time: '20:30 – 21:05', title: 'Triết · Lật Flashcard 3D ôn giữ nhịp 15 phút', done: false }
    ],
    '2026-12-21': [
      { id: 'b21_1', subjectId: 'signal', time: '08:30 – 10:00', title: 'Signal · Xem nhanh công thức trước giờ thi Giữa kì chiều nay', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', done: false },
      { id: 'b21_2', subjectId: 'triet', time: '20:30 – 21:15', title: 'Triết · Câu 2 (4đ): So sánh Phương pháp Siêu hình vs Biện chứng', done: false }
    ],

    // === PHASE 3: COMPLETE ALL 5 REMAINING COURSES (22/12 - 01/01) ===
    '2026-12-22': [
      { id: 'b22_1', subjectId: 'physics2', time: '08:30 – 11:00', title: 'Lý 2 · Giải Bài tập định hướng Ch.4 & Ch.5 (Từ trường + Cảm ứng)', file: 'D:\\2026.1\\VLDC II\\Exercise\\PH1120E_Physics II_The List of Oriented Exercises.pdf', webUrl: 'https://tailieuhust.com/tai-lieu-mon-vat-ly-dai-cuong-2-hust/', webLabel: 'tailieuhust VL2', done: false },
      { id: 'b22_2', subjectId: 'algo', time: '19:45 – 21:30', title: 'Algo · Code Graph: Sum Path on Tree + Luyện bài trên Codeforces/Đề Cũ', file: 'D:\\2026.1\\Applied Algorithms\\Slide\\week11-chap6-graph-algorithms_sum_path_on_tree.pdf', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false }
    ],
    '2026-12-23': [
      { id: 'b23_1', subjectId: 'probstat', time: '09:30 – 11:30', title: 'XSTK · Hoàn thiện nốt Chapter 5 + Giải bài tập chương 4–5', file: 'D:\\2026.1\\XSTK\\chapter_5_.8m.pdf', webUrl: 'https://tailieuhust.com/tai-lieu-mon-xac-suat-thong-ke-hust/', webLabel: 'Giải BT XSTK', done: false },
      { id: 'b23_2', subjectId: 'ca', time: '19:45 – 21:15', title: 'CA · Chap 5: CPU Pipeline Hazards & Exercises', file: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap5-CPU-Exercises.pdf', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false },
      { id: 'b23_3', subjectId: 'triet', time: '21:20 – 21:55', title: 'Triết · Câu 3, 4, 5 (4đ): Người LĐ · Công cụ LĐ · Khoa học LLSX', done: false }
    ],
    '2026-12-24': [
      { id: 'b24_1', subjectId: 'physics2', time: '08:30 – 11:00', title: 'Lý 2 · Giải Bài tập định hướng Ch.6, Ch.7, Ch.8–9', file: 'D:\\2026.1\\VLDC II\\Exercise\\PH1120E_Physics II_The List of Oriented Exercises.pdf', done: false },
      { id: 'b24_2', subjectId: 'algo', time: '19:45 – 21:30', title: 'Algo · Chap 6: MaxFlow, Max Matching, Hungarian', file: 'D:\\2026.1\\Applied Algorithms\\Slide\\week12-chap6-MaxFlow-max-matching-Hungarian.pdf', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false }
    ],
    '2026-12-25': [
      { id: 'b25_1', subjectId: 'physics2', time: '08:30 – 11:00', title: 'Lý 2 · Ôn lại Ch.1–3 (Điện trường, Vật dẫn, Điện môi) + Bảng công thức', file: 'D:\\2026.1\\VLDC II\\Công thức Vật lý đại cương II (PH1120) - Bản chuẩn hóa.pdf', webUrl: 'https://tailieuhust.com/ebook-vat-ly-dai-cuong-2-tai-lieu-hust/', webLabel: 'Ebook VL2', done: false },
      { id: 'b25_2', subjectId: 'ca', time: '14:00 – 16:30', title: 'CA · Chap 6: Memory (Cache, Virtual Memory) + Exercises', file: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap6-Memory.pdf', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false },
      { id: 'b25_3', subjectId: 'triet', time: '20:30 – 21:20', title: 'Triết · Câu 6 & Câu 7 (4đ): YTXH lạc hậu & vượt trước (Xong 15/15 câu!)', done: false }
    ],
    '2026-12-26': [
      { id: 'b26_1', subjectId: 'algo', time: '14:00 – 16:15', title: 'Algo · Chap 7 NP-Complete + Ôn tập trắc nghiệm TTUD', file: 'D:\\2026.1\\Applied Algorithms\\Slide\\week15-chap7-np-complete.pdf', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false },
      { id: 'b26_2', subjectId: 'probstat', time: '19:30 – 21:15', title: 'XSTK · Ôn lại Problems Ch.1–2–3 + Tổng hợp công thức toàn môn', file: 'D:\\2026.1\\XSTK\\MI2020E Problems of chaper 1-2-3.pdf', webUrl: 'https://tailieuhust.com/tai-lieu-mon-xac-suat-thong-ke-hust/', webLabel: 'tailieuhust XSTK', done: false },
      { id: 'b26_3', subjectId: 'triet', time: '21:20 – 21:55', title: 'Triết · Vòng 2 SM-2: Quét Flashcard 3D Câu 1–4 (6đ)', done: false }
    ],
    '2026-12-27': [
      { id: 'b27_1', subjectId: 'physics2', time: '08:30 – 11:00', title: 'Lý 2 · Luyện bộ trắc nghiệm cuối kỳ thầy Đức + Video chữa', webUrl: 'https://tailieuhust.com/tai-lieu-mon-vat-ly-dai-cuong-2-hust/', webLabel: 'Trắc nghiệm VL2', done: false },
      { id: 'b27_2', subjectId: 'ca', time: '14:00 – 16:30', title: 'CA · Chap 7 IO System + Replay 1 đề cuối kì IT3030', file: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap7-IO System.pdf', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false },
      { id: 'b27_3', subjectId: 'probstat', time: '19:30 – 21:30', title: 'XSTK · Giải đề CK mẫu MI2020E + So đáp án', webUrl: 'https://tailieuhust.com/tai-lieu-mon-xac-suat-thong-ke-hust/', webLabel: 'Đề CK XSTK', done: false }
    ],
    '2026-12-28': [
      { id: 'b28_1', subjectId: 'physics2', time: '08:30 – 10:45', title: 'Lý 2 · Làm đề cuối kì #1 (bấm giờ) + Chấm & ghi sổ lỗi sai', file: 'D:\\2026.1\\VLDC II\\Công thức Vật lý đại cương II (PH1120) - Bản chuẩn hóa.pdf', webUrl: 'https://tailieuhust.com/ebook-vat-ly-dai-cuong-2-tai-lieu-hust/', webLabel: 'Ebook VL2', done: false },
      { id: 'b28_2', subjectId: 'algo', time: '19:45 – 21:30', title: 'Algo · Replay đề CK 2023.1 & 2023.2 trên dodangchien.id.vn', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false },
      { id: 'b28_3', subjectId: 'triet', time: '21:35 – 22:05', title: 'Triết · Vòng 2 SM-2: Quét Flashcard 3D Câu 5–8 (6đ)', done: false }
    ],
    '2026-12-29': [
      { id: 'b29_1', subjectId: 'probstat', time: '08:30 – 10:45', title: 'XSTK · Giải đề CK #2 (bấm giờ) + Rà soát phần hay sai ở Ch.4–5', webUrl: 'https://tailieuhust.com/tai-lieu-xac-suat-thong-ke-cttt/', webLabel: 'XSTK CTTT', done: false },
      { id: 'b29_2', subjectId: 'ca', time: '19:45 – 21:30', title: 'CA · Luyện tập RISC-V Assembly + Đề IT3030 trên Đề Cũ', file: 'D:\\2026.1\\Computer Architecture\\RISC-V Instruction Set Summary_ Key Formats and Operations - Studocu.pdf', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false }
    ],
    '2026-12-30': [
      { id: 'b30_1', subjectId: 'physics2', time: '09:30 – 11:30', title: 'Lý 2 · Ôn câu hỏi tự luận lý thuyết & bài tập điện từ trường', webUrl: 'https://tailieuhust.com/tai-lieu-mon-vat-ly-dai-cuong-2-hust/', webLabel: 'Tự luận VL2', done: false },
      { id: 'b30_2', subjectId: 'algo', time: '19:45 – 21:30', title: 'Algo · Code lại các dạng khó: DP trên cây, Cut Vertex/Bridge, MaxFlow', file: 'D:\\2026.1\\Applied Algorithms\\Code Midterm\\TongHop_Code_Midterm.cpp', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false },
      { id: 'b30_3', subjectId: 'triet', time: '21:35 – 22:05', title: 'Triết · Vòng 2 SM-2: 7 câu 4 điểm + Nghe TTS', done: false }
    ],
    '2026-12-31': [
      { id: 'b31_1', subjectId: 'physics2', time: '08:30 – 11:00', title: 'Lý 2 · Làm đề cuối kì #2 (bấm giờ) + Ôn lại các câu sai', webUrl: 'https://tailieuhust.com/ebook-vat-ly-dai-cuong-2-tai-lieu-hust/', webLabel: 'Ebook VL2', done: false },
      { id: 'b31_2', subjectId: 'ca', time: '19:30 – 21:15', title: 'CA · Replay đề CK 2024.2 & 2025.1 trên dodangchien.id.vn', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false }
    ],
    '2027-01-01': [
      { id: 'b01_1', subjectId: 'probstat', time: '09:00 – 11:30', title: 'XSTK · Tổng duyệt toàn bộ 5 chương + Giải đề CK #3', webUrl: 'https://tailieuhust.com/tai-lieu-mon-xac-suat-thong-ke-hust/', webLabel: 'Đề CK XSTK', done: false },
      { id: 'b01_2', subjectId: 'algo', time: '14:30 – 17:00', title: 'Algo · Replay đề CK 2024.1 & 2024.2 bấm giờ', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false },
      { id: 'b01_3', subjectId: 'triet', time: '20:30 – 21:15', title: 'Triết · Tự test Cấp 2 (Cloze) 4 câu 6đ đầu tiên', done: false }
    ],

    // === PHASE 4: PRE-EXAM TAPER FOR CLUSTER 07-08-09/01 (02/01 - 06/01) ===
    '2027-01-02': [
      { id: 'b02_1', subjectId: 'algo', time: '14:00 – 16:45', title: 'Algo (Chuẩn bị trước cụm thi) · Thi thử đề 2025.1 + Rà soát Greedy/D&C/DP/Graph', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false },
      { id: 'b02_2', subjectId: 'probstat', time: '19:30 – 21:45', title: 'XSTK (Chuẩn bị trước cụm thi) · Làm đề tổng hợp cuối + Chốt bảng tra', webUrl: 'https://tailieuhust.com/tai-lieu-mon-xac-suat-thong-ke-hust/', webLabel: 'tailieuhust XSTK', done: false }
    ],
    '2027-01-03': [
      { id: 'b03_1', subjectId: 'algo', time: '08:30 – 11:30', title: 'Algo · Chốt sổ công thức độ phức tạp & code mẫu để sẵn sàng thi 08/01', file: 'D:\\2026.1\\Applied Algorithms\\Midterm Test\\Thuật toán ứng dụng - ôn tập trắc nghiệm.pdf', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false },
      { id: 'b03_2', subjectId: 'probstat', time: '14:00 – 16:45', title: 'XSTK · Chốt toàn bộ dạng bài khó Ch.4–5 để tối 08/01 chỉ cần lướt lại', file: 'D:\\2026.1\\XSTK\\chapter_4_.9m.pdf', done: false },
      { id: 'b03_3', subjectId: 'physics2', time: '19:30 – 21:30', title: 'Lý 2 (Bắt đầu 3 ngày nước rút) · Tổng rà toàn bộ Công thức chuẩn hóa', file: 'D:\\2026.1\\VLDC II\\Công thức Vật lý đại cương II (PH1120) - Bản chuẩn hóa.pdf', done: false }
    ],
    // 04/01 - 06/01: 100% FOCUS ON PHYSICS II (EXAM 07/01 - HARDEST SUBJECT!)
    '2027-01-04': [
      { id: 'b04_1', subjectId: 'physics2', time: '08:30 – 11:30', title: 'Lý 2 (100% Nước rút 07/01) · Tổng ôn Ch.1–4 + Giải nhanh bài tập chuẩn', file: 'D:\\2026.1\\VLDC II\\Exercise\\PH1120E_Physics II_The List of Oriented Exercises.pdf', done: false },
      { id: 'b04_2', subjectId: 'physics2', time: '14:00 – 17:00', title: 'Lý 2 (100% Nước rút 07/01) · Tổng ôn Ch.5–9 + Trắc nghiệm lý thuyết', webUrl: 'https://tailieuhust.com/tai-lieu-mon-vat-ly-dai-cuong-2-hust/', webLabel: 'tailieuhust VL2', done: false },
      { id: 'b04_3', subjectId: 'physics2', time: '19:30 – 21:30', title: 'Lý 2 · Thi thử đề CK #3 (bấm giờ thật) + Chữa chi tiết', webUrl: 'https://tailieuhust.com/ebook-vat-ly-dai-cuong-2-tai-lieu-hust/', webLabel: 'Ebook VL2', done: false }
    ],
    '2027-01-05': [
      { id: 'b05_1', subjectId: 'physics2', time: '08:30 – 11:30', title: 'Lý 2 (100% Nước rút 07/01) · Thi thử đề CK #4 & #5 (bấm giờ)', webUrl: 'https://tailieuhust.com/tai-lieu-mon-vat-ly-dai-cuong-2-hust/', webLabel: 'Đề CK VL2', done: false },
      { id: 'b05_2', subjectId: 'physics2', time: '14:30 – 17:30', title: 'Lý 2 · Luyện toàn bộ câu tự luận & bẫy lý thuyết hay mất điểm', webUrl: 'https://tailieuhust.com/ebook-vat-ly-dai-cuong-2-tai-lieu-hust/', webLabel: 'Ebook VL2', done: false },
      { id: 'b05_3', subjectId: 'physics2', time: '19:30 – 21:15', title: 'Lý 2 · Đọc thuộc bảng công thức chuẩn hóa không nhìn tài liệu', file: 'D:\\2026.1\\VLDC II\\Công thức Vật lý đại cương II (PH1120) - Bản chuẩn hóa.pdf', done: false }
    ],
    '2027-01-06': [
      { id: 'b06_1', subjectId: 'physics2', time: '08:30 – 11:30', title: 'Lý 2 (Ngày cuối trước thi 07/01) · Rà lại toàn bộ lỗi sai trong 5 đề đã làm', file: 'D:\\2026.1\\VLDC II\\Công thức Vật lý đại cương II (PH1120) - Bản chuẩn hóa.pdf', done: false },
      { id: 'b06_2', subjectId: 'physics2', time: '14:30 – 17:00', title: 'Lý 2 · Làm 1 đề nhẹ giữ phong độ + Nghỉ sớm trước 22:30', webUrl: 'https://tailieuhust.com/tai-lieu-vat-ly-dai-cuong-2-cttt-hust/', webLabel: 'VL2 CTTT', done: false }
    ],

    // === PHASE 5: EXAM WEEK — 100% FOCUSED ON NEXT EXAM ===
    '2027-01-07': [
      { id: 'b07_1', subjectId: 'algo', time: '19:30 – 22:15', title: 'Algo (100% Cho ngày mai 08/01) · Tổng duyệt DP, Graph, Greedy, NP-Complete + 1 đề chốt', webUrl: 'https://dodangchien.id.vn/courses/40', webLabel: 'Đề Cũ IT3170', done: false }
    ],
    '2027-01-08': [
      { id: 'b08_1', subjectId: 'probstat', time: '19:30 – 22:15', title: 'XSTK (100% Cho ngày mai 09/01) · Lướt công thức Ch.1–5, bảng tra & 1 đề chốt', webUrl: 'https://tailieuhust.com/tai-lieu-mon-xac-suat-thong-ke-hust/', webLabel: 'Công thức XSTK', done: false }
    ],
    '2027-01-09': [
      { id: 'b09_1', subjectId: 'ca', time: '19:30 – 22:00', title: 'CA (100% Cho 11/01) · Tổng ôn CPU Pipeline, Datapath & RISC-V', file: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap5-CPU.pdf', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false }
    ],
    '2027-01-10': [
      { id: 'b10_1', subjectId: 'ca', time: '08:30 – 11:30', title: 'CA (100% Ngày cuối trước 11/01) · Tổng ôn Memory (Cache/VM) + IO System', file: 'D:\\2026.1\\Computer Architecture\\Tiếng Anh\\IT3030E-IT3283E-CA-Chap6-Memory.pdf', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false },
      { id: 'b10_2', subjectId: 'ca', time: '14:30 – 17:30', title: 'CA · Thi thử 2 đề CK gần nhất trên dodangchien.id.vn/courses/22', webUrl: 'https://dodangchien.id.vn/courses/22', webLabel: 'Đề Cũ IT3030', done: false },
      { id: 'b10_3', subjectId: 'ca', time: '19:30 – 21:00', title: 'CA · Rà lại bảng lệnh RISC-V & lỗi sai hay gặp', file: 'D:\\2026.1\\Computer Architecture\\RISC-V Instruction Set Summary_ Key Formats and Operations - Studocu.pdf', done: false }
    ],
    '2027-01-11': [
      { id: 'b11_1', subjectId: 'triet', time: '19:30 – 21:45', title: 'Triết (100% Cho 14/01) · Quét toàn bộ 17 Flashcard 3D + Nghe TTS Cụm 1–4', done: false }
    ],
    '2027-01-12': [
      { id: 'b12j_1', subjectId: 'triet', time: '08:30 – 11:30', title: 'Triết (100% Cho 14/01) · Tự gõ Cấp 3 dàn ý Câu 1–4 (6đ) theo thang điểm File 2', done: false },
      { id: 'b12j_2', subjectId: 'triet', time: '14:30 – 17:30', title: 'Triết · Tự gõ Cấp 3 dàn ý Câu 5–8 (6đ) + Ví dụ ăn điểm File 1', done: false },
      { id: 'b12j_3', subjectId: 'triet', time: '20:00 – 21:30', title: 'Triết · Nghe đọc TTS toàn bộ 8 câu 6đ trên điện thoại', done: false }
    ],
    '2027-01-13': [
      { id: 'b13j_1', subjectId: 'triet', time: '08:30 – 11:30', title: 'Triết (Ngày cuối trước 14/01) · Tự gõ Cấp 3 toàn bộ 7 câu 4đ + 2 câu mở rộng', done: false },
      { id: 'b13j_2', subjectId: 'triet', time: '14:30 – 17:00', title: 'Triết · Tự bấm giờ viết nháp 2 đề mẫu (1 câu 6đ + 1 câu 4đ)', done: false },
      { id: 'b13j_3', subjectId: 'triet', time: '20:00 – 21:00', title: 'Triết · Lướt lại các mốc 1895–1916, 1986, 500 tỷ USD & ngủ sớm', done: false }
    ],
    '2027-01-14': [
      { id: 'b14j_1', subjectId: 'signal', time: '19:30 – 21:15', title: 'Signal (Môn cuối 20/01) · Khởi động nhẹ: đọc mục lục phần sau GK', file: 'D:\\2026.1\\Signal Processing\\SOICT_LectureNote_SignalProcessing (1).pdf', done: false }
    ],
    '2027-01-15': [
      { id: 'b15j_1', subjectId: 'signal', time: '08:30 – 11:30', title: 'Signal (100% Cho 20/01) · Ôn lý thuyết & bài tập phần sau giữa kì (Phần 1)', file: 'D:\\2026.1\\Signal Processing\\SOICT_LectureNote_SignalProcessing (1).pdf', done: false },
      { id: 'b15j_2', subjectId: 'signal', time: '14:30 – 17:00', title: 'Signal · Đối chiếu ghi chú viết tay thầy Tùng (20261 - IT4172E.pdf)', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', done: false }
    ],
    '2027-01-16': [
      { id: 'b16j_1', subjectId: 'signal', time: '08:30 – 11:30', title: 'Signal (100% Cho 20/01) · Ôn lý thuyết & bài tập phần sau giữa kì (Phần 2)', file: 'D:\\2026.1\\Signal Processing\\SOICT_LectureNote_SignalProcessing (1).pdf', webUrl: 'https://dodangchien.id.vn/courses/51', webLabel: 'Đề Cũ IT4172', done: false },
      { id: 'b16j_2', subjectId: 'signal', time: '14:30 – 17:00', title: 'Signal · Luyện câu hỏi trắc nghiệm & tính toán trên Đề Cũ', webUrl: 'https://dodangchien.id.vn/courses/51', webLabel: 'Đề Cũ IT4172', done: false }
    ],
    '2027-01-17': [
      { id: 'b17j_1', subjectId: 'signal', time: '08:30 – 11:30', title: 'Signal · Replay đề CK #1 & #2 trên dodangchien.id.vn/courses/51', webUrl: 'https://dodangchien.id.vn/courses/51', webLabel: 'Đề Cũ IT4172', done: false },
      { id: 'b17j_2', subjectId: 'signal', time: '14:30 – 17:00', title: 'Signal · Chữa chi tiết các câu sai & ghi lại công thức biến đổi', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', done: false }
    ],
    '2027-01-18': [
      { id: 'b18j_1', subjectId: 'signal', time: '08:30 – 11:30', title: 'Signal · Replay toàn bộ đề CK còn lại trên Đề Cũ (bấm giờ)', webUrl: 'https://dodangchien.id.vn/courses/51', webLabel: 'Đề Cũ IT4172', done: false },
      { id: 'b18j_2', subjectId: 'signal', time: '14:30 – 17:00', title: 'Signal · Tổng hợp 1 tờ công thức rút gọn toàn bộ môn', file: 'D:\\2026.1\\Signal Processing\\SOICT_LectureNote_SignalProcessing (1).pdf', done: false }
    ],
    '2027-01-19': [
      { id: 'b19j_1', subjectId: 'signal', time: '09:00 – 11:30', title: 'Signal (Ngày cuối trước thi 20/01) · Tổng duyệt File viết tay thầy Tùng & nghỉ sớm', file: 'C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf', done: false }
    ]
  };

  const todos = {
    '2026-12-12': [
      { id: 'td1', text: 'In bảng công thức VLĐC II chuẩn hóa để kẹp bàn học', tag: 'Lý 2', done: false },
      { id: 'td2', text: 'Hỏi bạn hoặc xem lại slide buổi học Signal gần nhất thầy chưa up', tag: 'Signal GK', done: false },
      { id: 'td3', text: 'Lật thử 5 thẻ Flashcard Cụm 1 Triết trên điện thoại trước khi ngủ', tag: 'Triết', done: false }
    ],
    '2026-12-13': [
      { id: 'td4', text: 'Làm 8 bài tập Chương 4 Từ trường trong file bài tập định hướng', tag: 'Lý 2', done: false },
      { id: 'td5', text: 'Hoàn thiện nốt 70% Chapter 4 XSTK', tag: 'XSTK', done: false }
    ]
  };

  return {
    version: 2,
    todayDefault: '2026-12-12',
    subjects,
    exams,
    hustTimetable: buildHustTimetable(),
    studyBlocks,
    todos,
    trietQuestions: createTrietQuestions(),
    flashcards: createFlashcards(),
    pomodoro: {
      presetMinutes: 50,
      remainingSec: 50 * 60,
      running: false,
      startedAt: null,
      subjectId: 'physics2',
      taskTitle: 'Lý 2 · Chương 4: Từ trường (Buổi 7–8)',
      sessionsCompleted: 0,
      totalFocusedMinutes: 0
    }
  };
}

module.exports = { createInitialState };
