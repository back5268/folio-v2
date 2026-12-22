# Nhật ký Folio V2

## 1 · Nền tảng
- Đã kiểm tra V1 tại ../folio (main, 6882985, sạch) và truy cập giao diện GitHub Pages bằng Chromium. V2 có kho Git riêng, dùng nhánh folio-v2, không cần worktree trong kho V1.
- Đã đọc ba nguồn. A1 có 900 mục duy nhất, 16 chủ đề. Hai cấp ngữ pháp có 32 bài, 224 ID câu hỏi riêng.
- Đã chọn lại token, Inter, Lora, tranh, Header, Dialog, phím tắt, âm thanh và hàm FSRS của V1. Đã tách kho dữ liệu và kiểm tra cấu hình học lần đầu.
- Không triển khai lên máy chủ.

## 2 · Từ vựng
- Đã nối bộ kiểm tra dữ liệu, database độc lập và thư viện, chia nhóm theo ID, chọn từ, ôn đến hạn, các chế độ và kết quả. Thẻ có lật, đảo, trộn, phím tắt, lưu, hoàn tác.
- Thử scheduler mặc định của V1 thấy mức Dễ lần đầu gần 54 ngày. Chọn FSRS-6 với bước học 1 và 10 phút, học lại 10 phút, mục tiêu 0,93. Đã kiểm thử tích hợp giao diện.
- Không tạo phần điền khuyết vì TSV chưa có ví dụ.

## 3 · Ngữ pháp
- Hai cấp có bảy bước mỗi bài. Luyện tập có phản hồi, kiểm tra chờ nộp bài, tự đối chiếu câu dịch. Lưu bước, ID và lịch sử bài làm, câu sai và ghi chú.

## 4 · Sổ tay
- Dùng chung ID từ và bài trong entries. Lọc từ đã lưu, có ghi chú, hay sai và hay quên. Hỗ trợ luyện nhóm lọc, nhóm tự chọn và ôn đến hạn. Ghi lại từng đáp án, phân biệt làm lại với lượt độc lập.

## 5 · Hoàn thiện và kiểm tra ngày 21/12/2026
- Đã sửa kích thước nhóm kế tiếp và nhóm cuối, vùng bấm tiêu đề trên điện thoại, phân biệt từ khác từ loại khi luyện viết và chờ lưu xong trước khi chuyển câu ngữ pháp.
- Đã tách gói nội dung, bộ lập lịch và sao lưu để giảm kích thước tải ban đầu. Dữ liệu riêng được kiểm tra trước khi thay thế trong một giao dịch.
- `npm run validate` đạt. 900 từ A1, 16 chủ đề, 16 bài mỗi cấp, 160 câu luyện và 64 câu kiểm tra. Có 128 câu chọn, 32 câu sắp xếp và 64 câu dịch.
- `npm run lint`, `npm run format:check` và `npm run build` đạt. Vitest đạt 20/20, Playwright Chromium đạt 23/23. Các bài kiểm thử trình duyệt đã đi qua cả 224 câu theo dữ liệu gốc.
- Đã kiểm tra bốn theme trên các kích thước 1920×1080, 1440×900, 1366×768, 1280×720, 768×1024, 390×844, 360×800. Thử bổ sung thao tác vuốt và chạm bằng sự kiện cảm ứng Chromium ở 390×844. Kiểm tra gọi Web Speech API với giọng mô phỏng, chưa nghe thử âm thanh trên thiết bị thật.
- Đã kiểm tra máy chủ local tại http://127.0.0.1:5173/#/vocabulary và V1 vẫn sạch. Không push hoặc deploy.
- README hướng dẫn tiếp tục phát triển, sao lưu và thêm A2. CONTENT_ISSUES.md liệt kê các mục cần hiệu đính. Giữ nguyên ba tệp nguồn.

## 6 · Mở rộng thư viện A1 và A2 ngày 22/12/2026

| Tệp nguồn | Số mục | Số chủ đề |
| --- | ---: | ---: |
| Oxford_A1.tsv | 900 | 16 |
| Folio_Phrases_A1.tsv | 250 | 12 |
| Oxford_A2.tsv | 867 | 16 |
| Folio_Phrases_A2.tsv | 286 | 11 |
| Tổng | 2.303 | 55 |

Giữ nguyên cả bốn TSV. Số chủ đề được tính riêng theo bộ và cấp độ. Hai bộ cụm từ có 536 câu ví dụ, trong đó 207 câu A1 và 187 câu A2 cho phép che nguyên cụm và vẫn còn ngữ cảnh. [Báo cáo đối chiếu](DUPLICATES.md) ghi số dòng và lý do giữ từng cặp cùng cách viết hoặc bản dịch.

### Tệp liên quan

| Phần | Tệp | Thay đổi |
| --- | --- | --- |
| Dữ liệu người dùng cung cấp | `Oxford_A2.tsv`, `Folio_Phrases_A1.tsv`, `Folio_Phrases_A2.tsv` | Dùng trực tiếp khi đóng gói. Ba tệp này cần đi cùng mã nguồn khi phát hành. |
| Đọc và kiểm tra | `scripts/validate-content.js`, `src/services/content.js`, `src/database/catalog.js` | Kiểm tra UTF-8, trường, ID, chủ đề và số lượng. |
| Lưu trữ | `src/database/db.js`, `src/database/backup.js`, `src/database/study.js` | Phiên bản nguồn độc lập, khôi phục bản sao lưu và giữ buổi học riêng theo phạm vi. |
| Luyện tập | `src/services/library.js` mới, `src/services/combined.js`, `src/services/practice.js` | Bộ lọc, tìm kiếm, chia đều lượt, đáp án và chấm cụm từ. |
| Thư viện trong `src/features/vocabulary/` | `ScopeFilters.jsx` mới, `Vocabulary.jsx`, `Artwork.jsx`, `WordList.jsx` | Chọn cấp độ, loại nội dung và nhóm chủ đề, xem thông tin mục học. |
| Buổi học trong `src/features/vocabulary/` | `CombinedSetup.jsx`, `CombinedStudy.jsx`, `Study.jsx`, `Exercises.jsx`, `Flashcards.jsx`, `launch.js`, `combined.css`, `study.css` | Học kết hợp, hiển thị cụm dài, điền từ, chỉ ra chỗ sai và bố cục trên điện thoại. |
| Sổ tay | `src/features/notebook/Notebook.jsx` | Lọc theo cấp độ và loại, tìm ghi chú, luyện lại. |
| Vitest | `src/tests/expansion.test.js` mới, `src/tests/database.test.js` | So từng dòng với TSV, kiểm tra lịch ôn, cập nhật tăng dần, hoàn tác và sao lưu. |
| Playwright | `e2e/expansion.e2e.js` mới, `e2e/combined.e2e.js`, `e2e/folio.e2e.js`, `e2e/pages.e2e.js`, `e2e/responsive.e2e.js` | Thao tác học, phím tắt, tìm kiếm, Sổ tay, giao diện và bản production. |
| Tài liệu | `DUPLICATES.md` mới, `README.md`, `DEVELOPMENT_PROGRESS.md` | Đối chiếu dữ liệu, cách học và kết quả thử nghiệm. |

### Kiểm chứng nâng cấp

- Giữ schema Dexie phiên bản 1 của `folio-v2-db`. Sáu nguồn có mã phiên bản SHA-256 riêng. Giao dịch chỉ mở `words`, `topics`, `lessons`, `meta`. Bản ghi mới hoặc thay đổi được ghi cùng phiên bản sau khi kiểm tra số lượng. Các bảng cá nhân không tham gia giao dịch.
- Trên Chromium cách ly, dựng bản cũ từ Git với 900 mục và 32 bài ngữ pháp, tạo tiến độ, đánh giá, ghi chú, ba buổi học, theme Clay và mức âm lượng tùy chỉnh. Mở bản mới trên cùng địa chỉ rồi so sánh đủ bảy bảng cá nhân. Nội dung cả bảy bảng khớp. Cả 900 mục giữ ID và trường cũ, có thêm thông tin loại và nguồn. Khôi phục tệp xuất từ bản cũ rồi tải lại vẫn có 2.303 mục và tiếp tục đúng vị trí.
- Trên IndexedDB mô phỏng, chủ động gây lỗi lúc ghi phiên bản. Giao dịch hoàn tác và giữ nguyên dữ liệu trước cập nhật. Khi thay một chú thích thử nghiệm, chỉ một mục và phiên bản nguồn liên quan được cập nhật. Các thử nghiệm không dùng hồ sơ cá nhân thật.
- Đã kiểm tra qua giao diện việc xuất và khôi phục một buổi học cụm từ A2 có ghi chú, lượt điền từ và đánh giá FSRS. Web Speech được kiểm tra bằng giọng mô phỏng về nội dung, số lần gọi, giọng, tốc độ, âm lượng và ngắt khi chuyển thẻ.

### Kết quả chạy tại máy

- `npm run validate`, `npm run lint`, `npm run format:check` và `npm run build` đạt. Vitest đạt 50/50. Playwright Chromium đạt 68/68 trên Vite preview, gồm cả kiểm tra phím S ngay khi hiện flashcard.
- Đã thử bố cục ở 1920×1080, 1440×900, 1366×768, 1280×720, 768×1024, 390×844 và 360×800.
- `node scripts/check-pages.js` đạt. Trên bản preview tại `/folio-v2/`, tải đủ 45 tệp với HTTP 200 và đối chiếu từng byte với bản build. Chưa triển khai GitHub Pages.
