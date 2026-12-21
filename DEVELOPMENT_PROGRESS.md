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
