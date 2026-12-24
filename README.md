# Folio V2

Sổ học tiếng Anh cá nhân bằng tiếng Việt. Thư viện có từ vựng Oxford, cụm từ thực hành, cấu trúc vận dụng và ngữ pháp ở hai cấp A1 và A2. Sổ tay dùng chung các từ đã lưu và ghi chú giữa các màn hình.

## Chạy local

Dự án được kiểm thử với Node.js 24 và npm 11. Tại thư mục dự án, chạy lần lượt

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Mở [Folio trên máy](http://127.0.0.1:5173/#/vocabulary). Nên sử dụng cùng địa chỉ và cổng qua các lần học. Trình duyệt phân tách dữ liệu của localhost, 127.0.0.1 và các cổng khác nhau.

Bản build dùng đường dẫn gốc `/folio-v2/` và HashRouter để cho phép tải lại liên kết sâu. Chạy `npm run build` rồi `npm run preview` để xem bản build trên máy. Push lên nhánh `folio-v2` của `back5268/folio-v2` sẽ kích hoạt GitHub Actions. Xem [hướng dẫn triển khai và khôi phục](DEPLOYMENT.md) trước lần push đầu tiên.

## Cách học

- Chọn **Học ngay** để mở nhóm mặc định 10 mục. Chạm vào tranh hoặc tên chủ đề để chọn nhóm, cách học và chế độ. Đánh dấu các ô cạnh từ để luyện riêng những mục đã chọn.
- Phím cách lật thẻ, phím mũi tên chuyển thẻ, S lưu từ. Sau khi lật, dùng 1–4 để tự đánh giá. Lật hoặc lướt qua không thay đổi lịch ôn. Dùng Escape đóng hộp thoại.
- Mỗi chủ đề lưu buổi gần nhất cho từng chế độ. **Tiếp tục học** mở lại buổi dở gần nhất. Khi chủ động bắt đầu nhóm khác trong cùng chế độ và chủ đề, vị trí của nhóm mới thay thế vị trí cũ. Tiến độ từng từ vẫn còn.
- Một từ được tính vào số đã học sau khi có câu trả lời hoặc tự đánh giá. Trạng thái ghi nhớ và lịch ôn dùng riêng kết quả tự đánh giá. Ở phần ngữ pháp, xem năm bước nội dung và làm hai phần bài tập để hoàn thành. Không có ngưỡng điểm hoặc khóa bài.
- Trên trang ví dụ, chạm từ có gạch chân để lưu. Trong Sổ tay, tìm cả từ, nghĩa và nội dung ghi chú. Ghi chú dài trên thẻ có thể đọc đầy đủ ở **Chi tiết**.

## Cấu trúc vận dụng

Ở **Từ vựng**, chọn **A1** hoặc **A2** rồi chọn **Cấu trúc vận dụng**. Sáu nhóm có tổng cộng 65 cấu trúc A1 và 85 cấu trúc A2. Folio tự biên soạn và đề xuất các mức này để người học chọn bài phù hợp.

- Thử tìm `prepare`, `chuẩn bị` hoặc `prepare + to + verb`. Mở chi tiết để xem công thức, nghe hai ví dụ Anh–Việt và xem lỗi thường gặp. Chọn mục liên quan để so sánh các cách dùng. Mỗi mục vẫn có ghi chú và lịch ôn riêng.
- Chọn **Vận dụng** để luân phiên chọn cách dùng, hoàn thành câu, sửa lỗi, sắp xếp từ và dịch câu. Có thể chọn riêng một dạng bằng danh sách đầu bài. Khi dịch, bấm **Đối chiếu** rồi chọn **Đúng ý** hoặc **Cần luyện thêm**. Folio giữ câu đã gửi nếu bạn tải lại trước khi tự đánh giá.
- Với cấu trúc, **Luyện viết** và **Điền từ** yêu cầu điền phần bị che trong ngữ cảnh. Câu trả lời được so với đáp án và các biến thể đã biên soạn. Khi chọn **Vận dụng** cho nhóm hỗn hợp, Folio chỉ đưa những mục có bài đặt câu vào lượt học.
- Trong **Ngữ pháp**, mở bước lý thuyết của A1 · 13 hoặc A2 · 13 để xem bảng so sánh và làm bài **Thử phân biệt**. Phần này lưu riêng, giữ nguyên điều kiện hoàn thành bài học.

## Học kết hợp

Ở **Từ vựng**, chọn **Chọn nhiều chủ đề**, chạm các thẻ chủ đề rồi nhấn **Bắt đầu học**. Dùng Escape để rời chế độ chọn. **Học tất cả** chọn các chủ đề theo cấp độ và bộ lọc đang mở. Muốn ôn hai cấp độ, chọn **Cả A1 và A2** trong thiết lập.

- Chọn phạm vi, chế độ, số lượng và thứ tự. Số lượng áp dụng cho cả lượt. Khi học hỗn hợp, Folio luân phiên giữa từ, cụm từ và cấu trúc rồi chia đều cho các chủ đề trong mỗi loại. Ví dụ, chọn ba chủ đề cùng loại và 30 từ sẽ cho 10 từ mỗi chủ đề khi cả ba đều còn đủ từ. Mặc định, Folio luân phiên các chủ đề và trộn thẻ trong mỗi lượt. Phần thiếu được chuyển cho chủ đề còn từ.
- Danh sách từ phù hợp được chốt khi bắt đầu buổi. **Học tiếp nhóm từ mới** lấy phần tiếp theo của danh sách, kể cả khi bạn vừa luyện lại từ sai. Mở thiết lập và bắt đầu buổi mới để tính lại bộ lọc theo tiến độ hiện tại.
- Trong buổi học, bấm số chủ đề để xem hoặc sửa danh sách. Đổi chế độ ở đầu trang để giữ cùng nhóm từ và quay lại vị trí của từng chế độ. Chế độ **Điền từ** sử dụng các câu có nguyên cụm từ và còn ngữ cảnh sau khi che đáp án, cùng các câu có khoảng trống được đánh dấu trong bộ cấu trúc. Trong một buổi đang học, có thể chuyển thẳng sang chế độ này nếu mọi mục trong lượt hiện tại và hàng đợi đều đủ điều kiện.
- Thư viện giữ một buổi kết hợp đang dở cho mỗi tổ hợp cấp độ và loại nội dung, độc lập với các buổi học từng chủ đề. Hủy hoặc bắt đầu buổi mới chỉ thay thế trạng thái buổi kết hợp. Ghi chú, từ đã lưu, lịch sử và lịch ôn vẫn gắn với từ gốc.

## Nội dung và dữ liệu cá nhân

Tám tệp nội dung nằm ở thư mục gốc của kho. Adapter trong `src/services/content.js` kiểm tra dữ liệu, giữ thứ tự và ID bài, ID câu hỏi. ID Oxford ghép cấp độ với mục tiếng Anh đã chuẩn hóa. Cụm từ có thêm phần `phrase` trong ID, ví dụ `A2:phrase:take care of`. Thay nghĩa, chú giải, thứ tự và nhóm học không đổi ID. Nếu cần đổi chính tả của khóa tiếng Anh hoặc xóa một mục, hãy lập bảng chuyển ID trước khi cập nhật để giữ liên kết.

Dexie mở IndexedDB `folio-v2-db`. Các bảng `words`, `topics`, `lessons` là bản nội dung, `meta` lưu phiên bản SHA-256 riêng cho từng tệp. Khi mở ứng dụng, Folio kiểm tra các khóa và số bản ghi, bổ sung các mục còn thiếu và cập nhật những bản ghi nguồn có thay đổi. Các bản ghi và phiên bản được ghi cùng giao dịch. Nếu xảy ra lỗi, IndexedDB hoàn tác giao dịch. Các bảng `entries`, `cards`, `reviews`, `attempts`, `grammar`, `sessions`, `settings` lưu riêng dữ liệu cá nhân. V2 không cần LocalStorage và không mở kho V1.

Trong **Cài đặt → Dữ liệu**, chọn **Sao lưu** để lấy tệp JSON cá nhân. Mở V2 trên thiết bị đích, chọn **Khôi phục**, chọn tệp, kiểm tra tên và xác nhận thay thế. Nên sao lưu thiết bị đích trước khi thay thế. Folio kiểm tra định dạng, phiên bản, kiểu bản ghi và liên kết trước khi ghi. Nếu có lỗi ghi, IndexedDB hủy toàn bộ giao dịch. Không có bản sao trên máy chủ. Xóa dữ liệu trang web hoặc đóng cửa sổ riêng tư có thể làm mất dữ liệu.

## Ôn lại

- FSRS-6 trong `ts-fsrs` có mức ghi nhớ mục tiêu 0,93. Hai bước học 1 phút và 10 phút, học lại 10 phút. Khoảng hiển thị lấy từ lịch dự kiến của từng thẻ, làm tròn để dễ đọc. Ôn trước hạn có ghi nhận tự đánh giá nhưng giữ nguyên hạn cũ. Hoàn tác khôi phục bản ghi trước lần đánh giá mới nhất của buổi nếu thẻ chưa có đánh giá mới hơn.
- **Hay sai** cần hai lượt sai độc lập. Làm lại riêng câu sai giữ mã lượt ban đầu. Ba lần trả lời đúng liên tiếp hoặc đánh dấu đã khắc phục đưa từ ra khỏi nhóm tự động. Có thể đánh dấu cần ôn thêm.
- **Hay quên** dựa vào ít nhất hai lần chọn Chưa nhớ, hai lần chuyển sang học lại hoặc hai lần giảm độ ổn định. Ba đánh giá Đã nhớ hoặc Dễ liên tiếp ẩn cờ tự động. Cờ đánh dấu thủ công có hiệu lực tới khi bỏ chọn.

## Nguồn từ vựng, cụm từ và cấu trúc

Hai tệp Oxford và hai tệp Folio_Phrases dùng UTF-8 và phân cột bằng tab. Nguồn tệp quyết định loại nội dung, kể cả khi mục Oxford có khoảng trắng. Folio giữ riêng từng hệ chủ đề. Xem [bảng đối chiếu bản ghi](DUPLICATES.md) để kiểm tra các trường dữ liệu, các mục cùng cách viết và các bản dịch trùng nhau.

Hai tệp `Folio_Patterns_A1.tsv` và `Folio_Patterns_A2.tsv` dùng khóa cố định ở cột `id`. Ví dụ, `prepare-event` tạo ID `A2:pattern:prepare-event`. Không đổi khóa khi chỉnh cách diễn đạt. Dấu ngoặc vuông trong ví dụ thứ nhất đánh dấu phần cần điền. Trong `[carry|to carry]`, cách đầu tiên dùng cho câu mẫu, cả hai đều được chấp nhận khi nhập. Ví dụ thứ hai dùng cho xếp từ và dịch câu. Cột `links` chứa ID liên quan phân cách bằng `|`. Folio tạo liên kết hai chiều khi nạp. Tệp `src/content/usage.js` chứa chú giải cho các mục cũ theo ID.

Khi cập nhật nguồn, đối chiếu số lượng theo chủ đề trong `src/services/content.js` và `src/services/patterns.js` và chạy `npm run validate`. Vite đóng gói dữ liệu vào bản build.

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

Xem [nhật ký triển khai](DEVELOPMENT_PROGRESS.md), [các điểm nội dung cần duyệt](CONTENT_ISSUES.md) và [nguồn tranh](src/assets/README.md). Web Speech API sử dụng giọng có trên thiết bị. Các bộ hiện tại chưa cung cấp IPA.
