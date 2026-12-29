# Folio V3 · Tiến độ

Bắt đầu từ 1801a96. Dự án dùng React 19, Vite, HashRouter, Zustand, Zod và hai kho Dexie có sẵn. Giữ nguyên `folio-v2-db` của Vocabulary, Grammar và Notebook. Mở rộng `folio-listening` bằng migration chỉ thêm bảng. Tái sử dụng engine phát, bộ chấm và mẫu nhập bài. Không push hoặc deploy.

| Giai đoạn | Phạm vi | Trạng thái hiện tại |
|---|---|---|
| 1 | Điều hướng, Dashboard, đồng hồ, mục tiêu, phiên thủ công, lịch sử | Đã kiểm thử |
| 2 | Comprehension, Dictation, Review, schema, nâng cấp 12 bài | Đã kiểm thử |
| 3 | Microphone, nhận diện, lưu và so sánh, Shadowing, Role Play | Đã kiểm thử với mic mô phỏng |
| 4 | Năm chế độ Speaking, lịch sử, xuất, quản lý bản thu | Đã kiểm thử |
| 5 | 18 bài nghe mới, 100 câu dịch, 20 chủ đề, 30 câu phỏng vấn, prompt | Đã kiểm thử |
| 6 | Backup, Playlist, responsive, kiểm thử và build cuối | Đã kiểm thử |

Mỗi mục dưới đây ghi kết quả thực tế sau từng giai đoạn. Chưa xác minh thiết bị âm thanh thật.

## 1 · Dashboard

Đã thêm src/features/dashboard, route gốc trong App, Header và liên kết hoạt động trong Grammar và playback. Migration Dexie v2 của src/database/listening.js thêm study, manual, events, comprehension, partial, speaking, recordings. Tách ngày UTC+7, heartbeat 10 giây, BroadcastChannel và hợp khoảng thời gian khi tổng hợp. Build qua, có cảnh báo dung lượng chunk. Đã chạy 3 kiểm thử time.test.js. Còn cần kiểm thử trình duyệt, điều chỉnh test cũ cho trang chủ và kiểm tra CSS. Tiếp theo là Listening.

## 2 · Listening

Đã build thành công. Nâng model, exchange, listening.json, Listening, Library, ImportDialog, Dictation, useDictation, Results. Thêm Comprehension, Review và analysis. 12 bài gốc có 60 câu hỏi mỗi loại, dùng chung bộ dữ liệu và ID cũ. Cần kiểm thử giao diện, rà soát reset, xuất schema khi hoàn thành dữ liệu. Tiếp theo là microphone.

## 3 · Microphone

Build qua. Thêm services/speaking/capture, features/speaking/{Recorder,takes,MicSettings,speaking.css}, mở rộng engine phát Blob, Settings, Listen và RolePlay. Tách MediaRecorder và SpeechRecognition, có giới hạn khởi động lại, phát theo hàng đợi và chỉ so văn bản ở chế độ có mẫu bắt buộc. Chưa thử mic thật. Tiếp theo là thư viện và các phòng Speaking.

## 4 · Speaking

Build qua. Thêm route Speaking, thư viện, Practice, History, xuất file và Copy for ChatGPT. Dùng chung câu, hội thoại và Q&A từ Listening. Còn cần điền bộ speaking.json, rà soát giao diện và kiểm thử từng chế độ. Tiếp theo là nội dung và prompt.

## 5 · Dữ liệu

Build qua. Đã kiểm tra bằng validateBook. listening.json có 30 bài, 332 lượt thoại/câu, 150 câu nghe hiểu, 150 Q&A. speaking.json có 100 câu dịch, 20 bài nói và 30 câu phỏng vấn. ImportDialog, model, exchange và listening.schema.json dùng cùng schema. Tiếp theo là backup, playlist, responsive, kiểm thử.

## 6 · Hoàn thiện và kiểm thử

Đã cập nhật backup, playlist, giao diện responsive, tài liệu và kiểm thử tích hợp. Đã sửa các test phụ thuộc trang chủ cũ và số bài mẫu. Trang ôn lỗi cho phép trả lời lại câu nghe hiểu hoặc chép riêng câu bằng chứng. Bộ so sánh nhận diện bỏ qua trường hợp thiếu văn bản hoặc lỗi nhận diện. Những kết quả thử ban đầu và công việc tiếp theo trong mục 1–5 đã được đối chiếu ở giai đoạn này.

- `npm run lint`, `npm run format:check`, `npm run validate` và `git diff --check` đều qua.
- `npm test` qua 95/95 bài trong 9 tệp. Có kiểm tra ID, bằng chứng, chuyển dữ liệu Dexie từ v1, backup, lỗi nhận diện, kết quả trả muộn, đồng hồ, thiết bị ngủ và phiên qua nửa đêm.
- `npm run build` thành công sau cả 6 giai đoạn. Gói chính của bản cuối khoảng 468 kB trước gzip. `node scripts/check-pages.js` xác nhận 63 tệp hợp lệ tại `/folio-v2/`.
- `CI=true npm run test:e2e` qua 103/103 bài với Chromium và Vite preview. Có kiểm tra V3 ở 320, 390, 768, 1024 và 1440 px. Đã xem ảnh thực tế của giao diện ở các kích thước đại diện. Đã dùng MediaRecorder của Chromium trên luồng âm thanh tổng hợp, mô phỏng quyền mic, SpeechRecognition và giọng đọc. Đã kiểm tra thứ tự Compare, Role Play, dừng thu, tải WebM và xóa bản thu.
- Dữ liệu mẫu được nạp trực tiếp từ JSON. 12 ID bài cũ và các ID câu cũ còn nguyên. 18 bài mới đưa tổng số lên 30, gồm 332 câu hoặc lượt thoại, 150 câu nghe hiểu, 150 Q&A. Read Aloud dùng lại 332 câu và 30 bài nguyên văn. Có thêm 100 câu dịch, 20 bài nói theo chủ đề và 30 câu phỏng vấn.

### Giới hạn và bước xác minh trên thiết bị

- Chưa xác minh mic vật lý, chất âm, chọn thiết bị, nhận diện trực tuyến en-US/en-GB hoặc hành vi khóa màn hình trên điện thoại thật. Nên thử trên Chrome máy tính và điện thoại với tai nghe, nói ngắt quãng và thu lại. Không có điểm phát âm.
- Các phiên nhập tay chỉ có thời lượng và ngày. Khi trình duyệt đóng đột ngột có thể mất phần chưa ghi từ lần lưu gần nhất. Mốc gián đoạn 15 giây thiên về tránh cộng thừa. Thời gian học và dữ liệu cục bộ không tự đồng bộ giữa thiết bị.
- JSON không chứa tệp âm thanh. Mặc định giữ tạm tối đa 300 bản trong bộ nhớ của trang. Khi khôi phục, hai kho có giao dịch riêng và bước phục hồi nếu lần ghi thứ hai báo lỗi. Nên sao lưu máy đích và không đóng trang trong lúc nhập.
- Chưa push hoặc deploy. Đã kiểm tra bản dựng ở đường dẫn GitHub Pages qua Vite preview.

### Tệp thay đổi so với 1801a96

- `FOLIO_V3_PROGRESS.md`
- `LISTENING.md`
- `README.md`
- `e2e/audio.e2e.js`
- `e2e/combined.e2e.js`
- `e2e/folio.e2e.js`
- `e2e/listening.e2e.js`
- `e2e/pages.e2e.js`
- `e2e/responsive.e2e.js`
- `e2e/v3.e2e.js`
- `listening.schema.json`
- `src/App.jsx`
- `src/components/Header.jsx`
- `src/content/listening.json`
- `src/content/speaking.json`
- `src/database/backup.js`
- `src/database/extensions.js`
- `src/database/listening.js`
- `src/features/dashboard/Clock.jsx`
- `src/features/dashboard/Dashboard.jsx`
- `src/features/dashboard/dashboard.css`
- `src/features/dashboard/time.js`
- `src/features/dashboard/tracking.js`
- `src/features/grammar/Grammar.jsx`
- `src/features/listening/AudioControls.jsx`
- `src/features/listening/Comprehension.jsx`
- `src/features/listening/Dictation.jsx`
- `src/features/listening/ImportDialog.jsx`
- `src/features/listening/Library.jsx`
- `src/features/listening/Listen.jsx`
- `src/features/listening/Listening.jsx`
- `src/features/listening/Playlist.jsx`
- `src/features/listening/Results.jsx`
- `src/features/listening/Review.jsx`
- `src/features/listening/RolePlay.jsx`
- `src/features/listening/listening.css`
- `src/features/listening/playback.js`
- `src/features/listening/playlistController.js`
- `src/features/listening/useDictation.js`
- `src/features/settings/Settings.jsx`
- `src/features/speaking/History.jsx`
- `src/features/speaking/MicSettings.jsx`
- `src/features/speaking/Practice.jsx`
- `src/features/speaking/Recorder.jsx`
- `src/features/speaking/Speaking.jsx`
- `src/features/speaking/speaking.css`
- `src/features/speaking/takes.js`
- `src/services/listening/analysis.js`
- `src/services/listening/engine.js`
- `src/services/listening/exchange.js`
- `src/services/listening/model.js`
- `src/services/listening/playlist.js`
- `src/services/listening/progress.js`
- `src/services/listening/repository.js`
- `src/services/speaking/capture.js`
- `src/tests/listening.test.js`
- `src/tests/time.test.js`
- `src/tests/v3.test.js`
