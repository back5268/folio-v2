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

## 7 · Cách dùng từ và luyện đặt câu ngày 24/12/2026

Thư viện tăng từ 2.303 lên 2.453 mục và từ 55 lên 67 chủ đề. A1 tăng từ 1.150 lên 1.215 mục, A2 từ 1.153 lên 1.238 mục. Giữ nguyên 1.767 từ, 536 cụm từ và 32 bài ngữ pháp. Sau khi rà soát 536 cụm, số mục phân loại lại là **0**. Xem [các trường hợp dễ trùng](DUPLICATES.md#đối-chiếu-cấu-trúc-vận-dụng).

| Nhóm cấu trúc | A1 | A2 | Tổng |
|---|---:|---:|---:|
| Cấu trúc động từ | 12 | 18 | 30 |
| Giới từ đi kèm | 10 | 14 | 24 |
| Cách kết hợp từ | 12 | 17 | 29 |
| Cấu trúc tính từ | 9 | 12 | 21 |
| Mẫu câu thông dụng | 12 | 14 | 26 |
| Cụm giới từ | 10 | 10 | 20 |
| **Tổng** | **65** | **85** | **150** |

Folio tự biên soạn 150 cấu trúc và 300 ví dụ có bản dịch. A1 và A2 là mức đề xuất. Có 169 mục cũ được bổ sung liên kết hoặc chú giải, trong đó 20 mục có nội dung biên soạn riêng. Người học có thể mở chi tiết từ `prepare` để so sánh ba cách dùng hoặc tìm công thức `prepare + to + verb`.

### Phạm vi thay đổi

- `Folio_Patterns_A1.tsv`, `Folio_Patterns_A2.tsv`, `src/content/{patterns,usage}.js` và `src/services/{patterns,content}.js` cung cấp dữ liệu, kiểm tra trùng, tham chiếu hai chiều và công thức.
- `src/features/vocabulary/` thêm `Application.jsx`, cập nhật thư viện, chi tiết từ, Flashcard, bài luyện và học kết hợp. `src/services/{application,library,combined}.js` xử lý năm dạng bài, tìm kiếm và lọc. Các trang dùng chung bộ lọc và Sổ tay cũ.
- `Folio_Grammar_A1.json`, `Folio_Grammar_A2.json` và `src/features/grammar/` thêm bảng so sánh, lỗi thường gặp và 25 câu phân biệt. A1 · 13 có 11 câu về lượng từ và danh từ không đếm được. A2 · 13 có 8 câu về bổ ngữ của động từ, gồm các cặp với need và prepare. A1 · 04, 08, 10, 14 và A2 · 04, 14 bổ sung từ loại, tân ngữ, câu hỏi, giới từ và nối ý. Giữ đủ 160 câu luyện tập và 64 câu cuối bài cùng điều kiện hoàn thành cũ.
- `src/database/{catalog,study,backup}.js` nạp danh mục, giữ dạng bài, câu dịch chờ đối chiếu và kết quả phân biệt khi sao lưu. `scripts/validate-content.js`, `src/tests/` và `e2e/` kiểm tra dữ liệu, nâng cấp, các chế độ và giao diện. Hướng dẫn nằm trong `README.md`, `DEPLOYMENT.md` và `DUPLICATES.md`.

### Bảo toàn dữ liệu và kiểm thử

- Giữ `folio-v2-db` ở Dexie v1 và định dạng sao lưu v1. Tám nguồn nội dung có mã SHA-256 riêng. Giao dịch cập nhật danh mục chỉ mở bốn bảng nội dung và phiên bản. Các trường bổ sung là tùy chọn. Giữ nguyên ID cũ và thuật toán FSRS.
- Dùng hồ sơ Chromium cách ly, mở bản production 2.303 mục, tạo ghi chú, lưu thẻ, tự đánh giá, làm bài, đổi âm lượng và xuất bản sao lưu. Mở bản mới tại cùng địa chỉ. Bảy bảng cá nhân khớp hoàn toàn, bao gồm ba phiên học. Toàn bộ ID và trường cũ của mục, chủ đề, bài học được giữ nguyên. Tải lại lần hai không ghi trùng. Khôi phục bản sao lưu cũ thành công.
- Lint, Prettier, kiểm tra dữ liệu và build đạt. Vitest đạt 54/54 và Playwright Chromium đạt 85/85 trên Vite preview, gồm bảy kích thước từ 360×800 đến 1920×1080. Đã kiểm tra cả bảy chế độ cũ, năm dạng vận dụng, tìm kiếm, nhiều chủ đề, Sổ tay, lịch ôn, tải lại và liên kết sâu.
- `node scripts/check-pages.js` đạt. Cả 46 tệp dưới `/folio-v2/` trả HTTP 200 và khớp từng byte với `dist/`. Chưa push hoặc triển khai GitHub Pages.

### Giới hạn

Các câu điền và sửa lỗi dùng đáp án mẫu cùng biến thể đã khai báo. Bài sắp xếp dùng trật tự câu mẫu. Bài dịch do người học tự đối chiếu trước khi ghi điểm. Kiểm thử trình duyệt tự động chạy trên Chromium, chưa kiểm tra thiết bị Safari hoặc Firefox thực tế.

## 8 · Sổ tay tra cứu ngữ pháp ngày 25/12/2026

### Nội dung và giao diện

Đã chuyển `English_Grammar_A1_A2.docx` thành [Folio_Grammar_Reference.json](Folio_Grammar_Reference.json) bằng [scripts/import-grammar.py](scripts/import-grammar.py). Khi chuyển, chương trình dựng lại thứ tự văn bản và đối chiếu 407 đoạn trong phần thân tài liệu, gồm tiêu đề, ký hiệu, dòng tiêu đề bảng, công thức, lưu ý, ví dụ và hướng dẫn cuối tài liệu. Giữ hai liên kết tham chiếu trong phần Ký hiệu. Tệp Word không được nhúng vào ứng dụng.

| Phần | Nhóm theo tài liệu | Số chủ điểm |
|---|---|---:|
| A1 | 1–5 | 29 |
| A2 | 6–12 | 45 |
| Phụ lục chung | 13–15 | 22 |
| **Tổng** | **15 nhóm** | **96** |

- `src/features/grammar/Grammar.jsx`, `grammar.css` và `src/services/reference.js` hiển thị nội dung liên tục, hỗ trợ tra cứu không dấu, tìm theo công thức và cuộn tới nhóm hoặc chủ điểm. Phụ lục xuất hiện ở cả hai cấp độ từ một nguồn chung. Trên điện thoại, nút Mục lục mở danh sách. Các liên kết của 32 bài cũ cuộn đến chủ điểm gần nhất.
- Đã bỏ quy trình bảy bước, phần chấm bài và hiển thị tiến độ ngữ pháp. Loại bỏ `Practice.jsx`, `Application.jsx` và bộ nạp thẻ cấu trúc. Cập nhật `src/features/vocabulary/`, `src/services/{content,library,practice,combined}.js`, `src/hooks/useLibrary.js` và `src/features/notebook/Notebook.jsx` để thư viện chỉ còn từ và cụm từ.
- Thư viện đang học giảm từ 2.453 xuống 2.303 mục trong 55 chủ đề. A1 có 900 từ và 250 cụm, A2 có 867 từ và 286 cụm. Không có mục từng chuyển khỏi bộ cụm từ. Toàn bộ 536 cụm vẫn giữ ID ban đầu.

### Dữ liệu và kiểm chứng

- `src/database/{catalog,db,study,backup}.js`, `src/services/legacy.js` và `src/content/legacy.json` duy trì khả năng đọc dữ liệu cũ. Dexie và định dạng sao lưu vẫn ở phiên bản 1. Khi mở thư viện, Folio chỉ cập nhật bộ đệm từ và cụm từ. Các bảng cá nhân, dữ liệu bài học cũ và bản ghi của 150 thẻ ngừng sử dụng được giữ nguyên. Buổi học hỗn hợp tiếp tục với các mục còn hoạt động. Ghi chú ngữ pháp và các mục cũ đã lưu vẫn đọc và sửa ghi chú được trong Sổ tay.
- Đã tạo hồ sơ Chromium cách ly với bản build từ commit `76b9b93`. Hồ sơ có hai thẻ FSRS, ghi chú, bài ngữ pháp dở, phiên kết hợp, câu dịch chờ tự đánh giá, âm lượng tùy chỉnh và bộ lọc đã gỡ. Sau nâng cấp, cả bảy bảng cá nhân khớp bản gốc. Tải lại không tạo bản ghi trùng. Bản sao lưu cũ khôi phục được trên hồ sơ đã nâng cấp và hồ sơ mới.
- Cập nhật `scripts/validate-content.js`, `src/tests/` và `e2e/`. Các kiểm thử từng bước và bài tập đã gỡ được thay bằng kiểm thử dữ liệu tài liệu, tra cứu, điều hướng và tương thích ngược. Lint, Prettier, validate, build và kiểm tra đường dẫn Pages đều đạt. Vitest đạt 50/50. Playwright Chromium đạt 72/72, gồm tám kích thước màn hình từ 320×640 đến 1920×1080. Đã kiểm tra thêm mức chữ 90%, 100% và 120%.
- Bản preview dưới `/folio-v2/` trả HTTP 200 và khớp từng byte cho cả 45 tệp. Chưa push hoặc triển khai. Kiểm thử trình duyệt giới hạn ở Chromium.

## 9 · Sổ tay ngữ pháp thống nhất ngày 26/12/2026

- Chuyển `Ngu_phap_A1_A2_25-12-2026.docx` thành `Folio_Grammar_Reference.json`. Script đối chiếu 703 đoạn theo thứ tự gốc, kể cả các ô của 25 bảng. Các mục 13–16, 17–18 và 29–32 giữ bảng so sánh chung và có liên kết riêng tới từng dòng được đánh số.
- Trang Ngữ pháp hiển thị 14 nhóm liên tục với 36 chủ điểm, 60 động từ bất quy tắc và 20 quy tắc. Mục lục theo dõi vị trí cuộn. Tìm kiếm hỗ trợ tên tiếng Anh, tiếng Việt có dấu hoặc không dấu và công thức. Hai bảng động từ trong Word dùng chung một bộ lọc bốn cột.
- Đã mở trực tiếp cả 36 chủ điểm ở chiều rộng 320 và 1366 px. Đã kiểm tra trường hợp phông chữ tải chậm. Trong hồ sơ Chromium thử nghiệm, dữ liệu của 11 bảng IndexedDB khớp trước và sau khi nâng cấp từ `f40ee32`, bao gồm từ đã lưu, ghi chú, thẻ FSRS và lịch sử ôn.
- Lint, Prettier, kiểm tra dữ liệu và build đều đạt. Vitest đạt 51/51 và Playwright Chromium đạt 75/75. Kiểm tra GitHub Pages tại đường dẫn cục bộ `/folio-v2/` xác nhận 45 tệp hợp lệ.
