# Folio V2

Sổ học tiếng Anh cá nhân bằng tiếng Việt. Từ vựng mở đầu với Oxford 3000 A1. Ngữ pháp có hai cấp A1 và A2. Sổ tay dùng chung các từ đã lưu và ghi chú giữa các màn hình.

## Chạy local

Dự án được kiểm thử với Node.js 24 và npm 11. Tại thư mục dự án, chạy lần lượt

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Mở [Folio trên máy](http://127.0.0.1:5173/#/vocabulary). Nên sử dụng cùng địa chỉ và cổng qua các lần học. Trình duyệt phân tách dữ liệu của localhost, 127.0.0.1 và các cổng khác nhau.

Bản build dùng đường dẫn gốc `/folio-v2/` và HashRouter để cho phép tải lại liên kết sâu. Chạy `npm run build` rồi `npm run preview` để xem bản build trên máy. Push lên nhánh `folio-v2` của `back5268/folio-v2` sẽ kích hoạt GitHub Actions. Xem [hướng dẫn triển khai và khôi phục](DEPLOYMENT.md) trước lần push đầu tiên.

## Cách học

- Chọn **Học ngay** để mở nhóm mặc định 10 từ. Chạm vào tranh hoặc tên chủ đề để chọn nhóm, cách học và chế độ. Đánh dấu các ô cạnh từ để luyện riêng những mục đã chọn.
- Phím cách lật thẻ, phím mũi tên chuyển thẻ, S lưu từ. Sau khi lật, dùng 1–4 để tự đánh giá. Lật hoặc lướt qua không thay đổi lịch ôn. Dùng Escape đóng hộp thoại.
- Mỗi chủ đề lưu buổi gần nhất cho từng chế độ. **Tiếp tục học** mở lại buổi dở gần nhất. Khi chủ động bắt đầu nhóm khác trong cùng chế độ và chủ đề, vị trí của nhóm mới thay thế vị trí cũ. Tiến độ từng từ vẫn còn.
- Một từ được tính vào số đã học sau khi có câu trả lời hoặc tự đánh giá. Trạng thái ghi nhớ và lịch ôn dùng riêng kết quả tự đánh giá. Ở phần ngữ pháp, xem năm bước nội dung và làm hai phần bài tập để hoàn thành. Không có ngưỡng điểm hoặc khóa bài.
- Trên trang ví dụ, chạm từ có gạch chân để lưu. Trong Sổ tay, tìm cả từ, nghĩa và nội dung ghi chú. Ghi chú dài trên thẻ có thể đọc đầy đủ ở **Chi tiết**.

## Học kết hợp

Ở **Từ vựng**, chọn **Chọn nhiều chủ đề**, chạm các thẻ chủ đề rồi nhấn **Bắt đầu học**. Dùng Escape để rời chế độ chọn. **Học tất cả** mở thẳng phần thiết lập với toàn bộ thư viện.

- Chọn phạm vi từ, chế độ, số từ và thứ tự. Số từ áp dụng cho cả lượt. Ví dụ, chọn ba chủ đề và 30 từ sẽ cho 10 từ mỗi chủ đề khi cả ba đều còn đủ từ. Mặc định, Folio luân phiên các chủ đề và trộn thẻ trong mỗi lượt. Phần thiếu được chuyển cho chủ đề còn từ.
- Danh sách từ phù hợp được chốt khi bắt đầu buổi. **Học tiếp nhóm từ mới** lấy phần tiếp theo của danh sách, kể cả khi bạn vừa luyện lại từ sai. Mở thiết lập và bắt đầu buổi mới để tính lại bộ lọc theo tiến độ hiện tại.
- Trong buổi học, bấm số chủ đề để xem hoặc sửa danh sách. Đổi chế độ ở đầu trang để giữ cùng nhóm từ và quay lại vị trí của từng chế độ. Chế độ **Điền từ** cần câu ví dụ chứa từ đích cho toàn bộ phạm vi luyện.
- Thư viện giữ một buổi kết hợp đang dở, độc lập với các buổi học từng chủ đề. Hủy hoặc bắt đầu buổi mới chỉ thay thế trạng thái buổi kết hợp. Ghi chú, từ đã lưu, lịch sử và lịch ôn vẫn gắn với từ gốc.

## Nội dung và dữ liệu cá nhân

Ba tệp gốc nằm ở thư mục gốc của kho. Adapter trong `src/services/content.js` kiểm tra dữ liệu, giữ thứ tự và ID bài, ID câu hỏi. ID từ ghép cấp độ với nguyên cụm từ tiếng Anh đã chuẩn hóa. Thay nghĩa, chú giải, thứ tự và nhóm học không đổi ID. Nếu cần đổi chính tả của khóa tiếng Anh hoặc xóa một mục, hãy lập bảng chuyển ID trước khi cập nhật để giữ liên kết.

Dexie mở IndexedDB `folio-v2-db`. Các bảng `words`, `topics`, `lessons` là bản nội dung, `meta` lưu phiên bản theo dấu vân tay SHA-256 của nội dung đã đọc. Khi có phiên bản mới, một giao dịch chỉ cập nhật các bảng nội dung. Các bảng `entries`, `cards`, `reviews`, `attempts`, `grammar`, `sessions`, `settings` lưu riêng dữ liệu cá nhân. V2 không cần LocalStorage và không mở kho V1.

Trong **Cài đặt → Dữ liệu**, chọn **Sao lưu** để lấy tệp JSON cá nhân. Mở V2 trên thiết bị đích, chọn **Khôi phục**, chọn tệp, kiểm tra tên và xác nhận thay thế. Nên sao lưu thiết bị đích trước khi thay thế. Folio kiểm tra định dạng, phiên bản, kiểu bản ghi và liên kết trước khi ghi. Nếu có lỗi ghi, IndexedDB hủy toàn bộ giao dịch. Không có bản sao trên máy chủ. Xóa dữ liệu trang web hoặc đóng cửa sổ riêng tư có thể làm mất dữ liệu.

## Ôn lại

- FSRS-6 trong `ts-fsrs` có mức ghi nhớ mục tiêu 0,93. Hai bước học 1 phút và 10 phút, học lại 10 phút. Khoảng hiển thị lấy từ lịch dự kiến của từng thẻ, làm tròn để dễ đọc. Ôn trước hạn có ghi nhận tự đánh giá nhưng giữ nguyên hạn cũ. Hoàn tác khôi phục bản ghi trước lần đánh giá mới nhất của buổi nếu thẻ chưa có đánh giá mới hơn.
- **Hay sai** cần hai lượt sai độc lập. Làm lại riêng câu sai giữ mã lượt ban đầu. Ba lần trả lời đúng liên tiếp hoặc đánh dấu đã khắc phục đưa từ ra khỏi nhóm tự động. Có thể đánh dấu cần ôn thêm.
- **Hay quên** dựa vào ít nhất hai lần chọn Chưa nhớ, hai lần chuyển sang học lại hoặc hai lần giảm độ ổn định. Ba đánh giá Đã nhớ hoặc Dễ liên tiếp ẩn cờ tự động. Cờ đánh dấu thủ công có hiệu lực tới khi bỏ chọn.

## Bổ sung từ vựng A2

1. Đặt `Oxford_A2.tsv` bên cạnh `Oxford_A1.tsv`, UTF-8, phân cách bằng tab. Dùng các cột `word`, `meaning`, `partOfSpeech`, `topic`, `level`, `deck`.
2. Ghi cấp `A2`, bộ `Oxford 3000 - A2`, chủ đề dạng `01. Tên chủ đề`. Mỗi cụm từ có một dòng duy nhất trong cấp. Giữ các nghĩa trên cùng dòng. Có thể thêm `ipa`, `ipaUS`, `ipaUK`, `example`, `translation`, `collocations`.
3. Chạy `npm run validate`, kiểm tra số lượng theo tệp mới, rồi khởi động lại Vite hoặc build lại. Bộ chọn cấp tự hiện khi có A2. Tranh hiện ánh xạ theo số chủ đề, cần kiểm tra sự phù hợp nếu chủ đề A2 khác A1.

## Kiểm tra

```sh
npm run validate
npm run lint
npm run format:check
npm run test
npm run build
npm run test:e2e
```

Vitest dùng IndexedDB mô phỏng, Playwright kiểm tra Chromium với bản build tại cổng 4188. Trên máy mới cần Chromium của Playwright và thư viện hệ thống tương ứng. Có thể cài bằng `npx playwright install --with-deps chromium` nếu có quyền. Trên máy Linux không có quyền cài hệ thống, cấu hình hỗ trợ đọc thư viện Chromium đã giải nén tại `.playwright.local/` được Git bỏ qua.

Xem [nhật ký triển khai](DEVELOPMENT_PROGRESS.md), [các điểm nội dung cần duyệt](CONTENT_ISSUES.md) và [nguồn tranh](src/assets/README.md). Web Speech API sử dụng giọng có trên thiết bị. Bộ dữ liệu hiện tại chưa có IPA và ví dụ từ vựng, nên chế độ điền khuyết chưa hiển thị.
