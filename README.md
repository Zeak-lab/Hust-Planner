# HUST Planner · 2026.1

Ứng dụng lập kế hoạch ôn thi cuối kỳ học kỳ **2026.1 (ĐH Bách Khoa Hà Nội — HUST)** đồng bộ thời gian thực **24/7** giữa **Máy tính** và **Điện thoại (iOS/Android PWA)**, sử dụng giao diện **Paper & Ink Studio** dịu mắt và tối ưu cho chế độ học thuộc môn **Triết học Mác – Lênin**.

🔗 **Live Web App (24/7 HTTPS & Offline PWA):** https://zeak-lab.github.io/Hust-Planner/

---

## Tính năng chính

- **Lịch ôn & thi 39 ngày liên tục (`12/12/2026 → 19/01/2027`):**
  - Tự động trừ giờ học cố định theo **Thời khóa biểu HUST 2026.1** (Tuần 15–19).
  - Bám sát 7 mốc thi thực tế: **GK Signal (21/12)**, cụm 3 môn liền **Lý 2 (07/01) · Applied Algorithms (08/01) · Prob & Stat (09/01)**, **Computer Architecture (11/01)**, **Triết (14/01)**, và **CK Signal (20/01)**.
  - Tự động dồn lực **100% vào môn sắp thi** ở các ngày cận thi.
  - **⚡ 1-Click Rebalance (*Hôm nay mệt / Bận đột xuất*):** Tự động đẩy các ca học chưa hoàn thành sang các ngày trống gần nhất (ưu tiên Thứ 6 & Chủ Nhật), đảm bảo không bao giờ vượt quá ngày thi.
- **Việc cần làm trong ngày (Daily To-Do & Time-blocks):**
  - Quản lý checklist cá nhân theo từng ngày, thêm/tick/xóa nhanh, đồng bộ tức thì giữa PC và điện thoại.
- **🃏 Phòng luyện thuộc Triết học Mác – Lênin (File 1 × Thang điểm File 2):**
  - Nạp sẵn **15 câu Trọng tâm 2026.1** (8 câu 6 điểm + 7 câu 4 điểm đúng thang điểm từng ý) + **2 câu Mở rộng**, gom cụm kiến thức liên thông để giảm ~40% khối lượng học thuộc.
  - **Flashcard 3D lật thẻ** chia theo bộ (*Định nghĩa cốt lõi · Ví dụ ăn điểm · Mốc lịch sử & So sánh · Cụm 1–8*) kết hợp thuật toán lặp lại ngắt quãng **SM-2**.
  - **Học thuộc 3 cấp độ:** *Cấp 1 (Khung xương & điểm)* → *Cấp 2 (Ẩn từ khóa Cloze)* → *Cấp 3 (Màn hình trắng tự gõ dàn ý + đối chiếu thang điểm)*.
  - **Nghe đọc thụ động TTS tiếng Việt** (`0.85x / 1.0x / 1.25x`).
- **Kho tài liệu hợp nhất 6 môn:**
  - Liên kết trực tiếp kho luyện đề `dodangchien.id.vn` (3 môn IT), `tailieuhust.com` (3 môn đại cương) và hỗ trợ mở PDF nội bộ khi chạy chế độ Local Server.
- **◎ Pomodoro Focus đồng bộ 2 máy (`50/10 · 25/5 · 15p Triết`):**
  - Đồng hồ chạy đồng bộ trạng thái giữa điện thoại và máy tính, ghi nhận số phiên & tổng phút tập trung.
- **Cloud 24/7 + Offline-First PWA:**
  - Đồng bộ thời gian thực qua **Supabase Realtime** (RLS bật sẵn) và lưu cache ngoại tuyến bằng **Service Worker** — tắt máy tính điện thoại vẫn hoạt động độc lập 100%.

---

## Kiến trúc & Công nghệ

- **Frontend:** Vanilla HTML/CSS/JS (Zero-build, nhẹ, tốc độ tải tức thì), PWA (`manifest.json` + `sw.js`), font tiếng Việt `Be Vietnam Pro` & `Lora`.
- **Cloud Sync (24/7):** GitHub Pages (`/docs`) + Supabase Postgres + Row Level Security (RLS) + Supabase Realtime.
- **Local Mode (Tùy chọn):** Node.js (`express`, `ws`, `qrcode`) cho phép quét QR qua Wi-Fi và mở trực tiếp file PDF từ ổ đĩa máy tính.

---

## Cấu trúc thư mục

```text
├── docs/                  # Bản build tĩnh triển khai trên GitHub Pages
├── public/                # Mã nguồn Frontend PWA (HTML, CSS, JS, Icons, SW)
├── data/
│   ├── seed.js            # Lịch học HUST, 7 mốc thi & lịch ôn 39 ngày
│   └── triet_data.js      # Bộ 17 câu hỏi Triết & 17 thẻ Flashcard 3D
├── server.js              # Local Express + WebSocket server (tùy chọn)
├── build-cloud.js         # Script đóng gói seed & đồng bộ public/ -> docs/
├── supabase_setup.sql     # SQL tạo bảng planner_sync, RLS & Realtime
└── start-app.bat          # Chạy nhanh bản Local trên Windows
```

---

## Cài đặt & Sử dụng

### 1. Dùng ngay trên Cloud (Khuyên dùng)
1. Mở **https://zeak-lab.github.io/Hust-Planner/** trên máy tính và điện thoại.
2. Trên iPhone (Safari/Chrome): bấm **Chia sẻ → Thêm vào Màn hình chính** để cài như ứng dụng độc lập.

### 2. Tự cấu hình Supabase (nếu fork repo)
1. Chạy toàn bộ nội dung file `supabase_setup.sql` trong **Supabase → SQL Editor**.
2. Cập nhật `supabaseUrl`, `supabaseKey` *(chỉ dùng Publishable/Anon key)* và `syncKey` trong `public/cloud-config.js`.
3. Chạy `node build-cloud.js` để cập nhật thư mục `docs/` rồi `git push`.

### 3. Chạy bản Local trên Windows (để mở trực tiếp file PDF cục bộ)
```bash
npm install
npm start
```
Hoặc nhấp đúp vào `start-app.bat` và truy cập `http://localhost:3456`.
