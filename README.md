# Folio V3

Sổ học tiếng Anh cá nhân bằng tiếng Việt. Thư viện có từ vựng Oxford và cụm từ thực hành ở hai cấp A1 và A2, cùng một sổ tay ngữ pháp chung. Sổ tay dùng chung các từ đã lưu và ghi chú giữa các màn hình.

## Chạy local

Dự án được kiểm thử với Node.js 24 và npm 11. Tại thư mục dự án, chạy lần lượt

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Mở [Folio trên máy](http://127.0.0.1:5173/#/). Nên sử dụng cùng địa chỉ và cổng qua các lần học. Trình duyệt phân tách dữ liệu của localhost, 127.0.0.1 và các cổng khác nhau.

Bản build dùng đường dẫn gốc `/folio-v2/` và HashRouter để cho phép tải lại liên kết sâu. Chạy `npm run build` rồi `npm run preview` để xem bản build trên máy. Push lên nhánh `folio-v2` của `back5268/folio-v2` sẽ kích hoạt GitHub Actions. Xem [hướng dẫn triển khai và khôi phục](DEPLOYMENT.md) trước lần push đầu tiên.

## Cách học

- Chọn **Học ngay** để mở nhóm mặc định 10 mục. Chạm vào tranh hoặc tên chủ đề để chọn nhóm, cách học và chế độ. Đánh dấu các ô cạnh từ để luyện riêng những mục đã chọn.
- Phím cách lật thẻ, phím mũi tên chuyển thẻ, S lưu từ. Sau khi lật, dùng 1–4 để tự đánh giá. Lật hoặc lướt qua không thay đổi lịch ôn. Dùng Escape đóng hộp thoại.
- Mỗi chủ đề lưu buổi gần nhất cho từng chế độ. **Tiếp tục học** mở lại buổi dở gần nhất. Khi chủ động bắt đầu nhóm khác trong cùng chế độ và chủ đề, vị trí của nhóm mới thay thế vị trí cũ. Tiến độ từng từ vẫn còn.
- Một từ được tính vào số đã học sau khi có câu trả lời hoặc tự đánh giá. Trạng thái ghi nhớ và lịch ôn dùng riêng kết quả tự đánh giá. Trong Sổ tay, có thể tìm theo từ, nghĩa và nội dung ghi chú. Xem ghi chú dài trên thẻ ở **Chi tiết**.

## Luyện nghe

## Focus Mode

Trên Trang chủ, bấm **Bắt đầu** để tính giờ. Đồng hồ dùng thời gian thực, kể cả lúc đổi tab hoặc đóng trình duyệt. Bạn có thể tạm dừng và tiếp tục từ thanh đầu trang. Các tab cùng trình duyệt dùng chung một phiên. Nếu quên tạm dừng, hãy sửa thời lượng khi lưu.

**Lưu phiên** tạm dừng đồng hồ. Kiểm tra thời gian, chọn kỹ năng, thêm ghi chú nếu muốn rồi xác nhận. Đóng cửa sổ sẽ giữ phiên ở trạng thái tạm dừng. Dùng **Thêm thời gian học** để ghi lại một buổi đã học ở nơi khác. Có thể sửa hoặc xóa các phiên Focus và buổi nhập tay trong lịch sử.

Thống kê hôm nay, 7 ngày và 30 ngày chỉ dùng dữ liệu đã lưu. Các đoạn chạy qua nửa đêm được chia theo giờ Việt Nam, bỏ qua các khoảng tạm dừng. Khi giảm thời lượng, Folio trừ từ cuối phiên. Thời gian tăng thêm được tính vào ngày kết thúc. Lịch sử tự động cũ có nhãn riêng. Trong **Đặt mục tiêu**, chọn số phút từng ngày, đặt 0 cho ngày nghỉ hoặc tắt mục tiêu.

**Âm thanh tập trung** tạo brown noise hoặc white noise trên thiết bị. Bật trước khi bắt đầu hoặc trong lúc tập trung. Phát bài, phát âm từ và dùng mic sẽ dừng âm nền. Bấm **Phát âm thanh** để bật lại. Trình duyệt có thể hạn chế âm thanh khi khóa màn hình.

## Nghe và nói

Mở **Listening** để nghe toàn bài, chép từ hoặc cả câu, nói theo, đóng vai, trả lời Q&A và đọc đoạn tự nhập. Có 30 bài mẫu song ngữ và hỗ trợ nhập bài A1–B1. Speaking độc lập và phần trắc nghiệm nghe hiểu đang tạm ẩn. Bản thu trước đây nằm trong **Listening → Lịch sử và bản thu**. Xem [hướng dẫn ghi âm, quản lý bản thu và nhập bài](LISTENING.md).

## Tra cứu ngữ pháp

Mở **Ngữ pháp** để đọc liên tục 46 chủ điểm, bảng 60 động từ bất quy tắc và 20 quy tắc ôn nhanh.

- Chọn tên nhóm trong **Mục lục** để mở hoặc thu gọn danh sách. Chọn một chủ điểm để cuộn tới tiêu đề tương ứng. Trên điện thoại, mở **Mục lục** bên cạnh tiêu đề.
- Tìm theo số thứ tự hiện trên mục lục, tên tiếng Anh hoặc tiếng Việt, công thức và từ khóa, chẳng hạn `present perfect`, `hien tai hoan thanh`, `S + have/has + V3` hoặc `prepare for`. Chọn kết quả để xem phần được tô sáng. Liên kết dùng ID ổn định, độc lập với số hiển thị. Ví dụ, `#/grammar?to=topic-19` luôn mở **Hiện tại hoàn thành**.
- Trong bảng động từ, nhập V1, V2, V3 hoặc nghĩa tiếng Việt để lọc nhanh.
- Đọc hoặc tìm kiếm không tạo tiến độ. Các liên kết bài học cũ trỏ đến phần gần nhất trong sổ tay. Ghi chú cũ vẫn đọc và sửa được ở **Sổ tay**.

## Học kết hợp

Ở **Từ vựng**, chọn **Chọn nhiều chủ đề**, chạm các thẻ chủ đề rồi nhấn **Bắt đầu học**. Dùng Escape để rời chế độ chọn. **Học tất cả** chọn các chủ đề theo cấp độ và bộ lọc đang mở. Muốn ôn hai cấp độ, chọn **Cả A1 và A2** trong thiết lập.

- Chọn phạm vi, chế độ, số lượng và thứ tự. Số lượng áp dụng cho cả lượt. Khi học hỗn hợp, Folio luân phiên giữa từ và cụm từ rồi chia đều cho các chủ đề trong mỗi loại. Ví dụ, chọn ba chủ đề cùng loại và 30 từ sẽ cho 10 từ mỗi chủ đề khi cả ba đều còn đủ từ. Mặc định, Folio luân phiên các chủ đề và trộn thẻ trong mỗi lượt. Phần thiếu được chuyển cho chủ đề còn từ.
- Danh sách từ phù hợp được chốt khi bắt đầu buổi. **Học tiếp nhóm từ mới** lấy phần tiếp theo của danh sách, kể cả khi bạn vừa luyện lại từ sai. Mở thiết lập và bắt đầu buổi mới để tính lại bộ lọc theo tiến độ hiện tại.
- Trong buổi học, bấm số chủ đề để xem hoặc sửa danh sách. Đổi chế độ ở đầu trang để giữ cùng nhóm từ và quay lại vị trí của từng chế độ. Chế độ **Điền từ** sử dụng các câu có nguyên cụm từ và còn ngữ cảnh sau khi che đáp án. Trong một buổi đang học, có thể chuyển thẳng sang chế độ này nếu mọi mục trong lượt hiện tại và hàng đợi đều đủ điều kiện.
- Thư viện giữ một buổi kết hợp đang dở cho mỗi tổ hợp cấp độ và loại nội dung, độc lập với các buổi học từng chủ đề. Hủy hoặc bắt đầu buổi mới chỉ thay thế trạng thái buổi kết hợp. Ghi chú, từ đã lưu, lịch sử và lịch ôn vẫn gắn với từ gốc.

## Nội dung và dữ liệu cá nhân

Bốn tệp TSV đang dùng có 1.767 từ và 536 cụm từ trong 55 chủ đề. Bộ đọc `src/services/content.js` giữ nguyên ID và thứ tự mục học. ID Oxford ghép cấp độ với mục tiếng Anh đã chuẩn hóa. Cụm từ có thêm phần `phrase` trong ID, ví dụ `A2:phrase:take care of`. Thay nghĩa, chú giải, thứ tự và nhóm học không đổi ID. Nếu cần đổi chính tả của khóa tiếng Anh hoặc xóa một mục, hãy lập bảng chuyển ID trước khi cập nhật để giữ liên kết.

Dexie mở IndexedDB `folio-v2-db`. Hai bảng `words`, `topics` lưu nội dung từ vựng. Bảng `meta` lưu mã SHA-256 riêng cho từng bộ từ. Bảng `lessons` cũ được giữ nguyên. Khi mở ứng dụng, Folio kiểm tra các khóa đang sử dụng, bổ sung các mục còn thiếu và cập nhật những bản ghi nguồn có thay đổi. Các bản ghi và phiên bản được ghi cùng giao dịch. Nếu xảy ra lỗi, IndexedDB hoàn tác giao dịch. Các bảng `entries`, `cards`, `reviews`, `attempts`, `grammar`, `sessions`, `settings` lưu riêng dữ liệu cá nhân. V2 không cần LocalStorage và không mở kho V1.

Trong **Cài đặt → Dữ liệu**, chọn **Sao lưu** để tải tệp JSON cá nhân. Tệp V3 có `schemaVersion` bằng 2 và giữ trường phiên bản cũ của phần V2. Bao gồm các bảng cá nhân V2, bài tự tạo, tiến độ nghe, lịch sử nói, đồng hồ và cài đặt. Hãy tải riêng các bản thu và giữ tệp âm thanh bài nghe gốc. Mỗi trình duyệt và thiết bị có dữ liệu cục bộ riêng.

Sao lưu máy đích trước. Chọn **Khôi phục**, xem trước, chọn giữ ID trùng, cập nhật ID trùng hoặc thay thế toàn bộ bảng trong tệp rồi xác nhận. Tệp V2 cũ chỉ áp dụng cho kho V2. Folio kiểm tra dữ liệu trước khi ghi. Hai kho IndexedDB có giao dịch riêng. Nếu bước ghi V2 lỗi, Folio thử phục hồi kho mở rộng từ ảnh chụp trước khi nhập. Tránh đóng trang giữa chừng. Xóa dữ liệu trang hoặc đóng cửa sổ riêng tư có thể làm mất dữ liệu.

## Ôn lại

- FSRS-6 trong `ts-fsrs` có mức ghi nhớ mục tiêu 0,93. Hai bước học 1 phút và 10 phút, học lại 10 phút. Khoảng hiển thị lấy từ lịch dự kiến của từng thẻ, làm tròn để dễ đọc. Ôn trước hạn có ghi nhận tự đánh giá nhưng giữ nguyên hạn cũ. Hoàn tác khôi phục bản ghi trước lần đánh giá mới nhất của buổi nếu thẻ chưa có đánh giá mới hơn.
- **Hay sai** cần hai lượt sai độc lập. Làm lại riêng câu sai giữ mã lượt ban đầu. Ba lần trả lời đúng liên tiếp hoặc đánh dấu đã khắc phục đưa từ ra khỏi nhóm tự động. Có thể đánh dấu cần ôn thêm.
- **Hay quên** dựa vào ít nhất hai lần chọn Chưa nhớ, hai lần chuyển sang học lại hoặc hai lần giảm độ ổn định. Ba đánh giá Đã nhớ hoặc Dễ liên tiếp ẩn cờ tự động. Cờ đánh dấu thủ công có hiệu lực tới khi bỏ chọn.

## Nguồn nội dung

Hai tệp Oxford và hai tệp Folio_Phrases dùng UTF-8 và phân cột bằng tab. Nguồn tệp quyết định loại nội dung, kể cả khi mục Oxford có khoảng trắng. Folio giữ riêng từng hệ chủ đề. Xem [bảng đối chiếu bản ghi](DUPLICATES.md) để kiểm tra các trường dữ liệu, các mục cùng cách viết và các bản dịch trùng nhau.

[Folio_Grammar_Reference.json](Folio_Grammar_Reference.json) là nguồn chung cho nội dung, mục lục và tìm kiếm. Vite chỉ tải sổ tay khi mở Ngữ pháp. Khi biên tập, giữ nguyên ID nhóm, chủ điểm, đoạn và hàng của bảng. Thứ tự trong `groups[].sections` quyết định số hiển thị. Thêm tên tiếng Anh vào `english` và các cách tìm khác vào `aliases`.

Bản biên tập dựa trên `Ngu_phap_A1_A2_25-12-2026.docx`, đối chiếu với phần Language specifications trong [Cambridge A2 Key Handbook](https://www.cambridgeenglish.org/images/168163-cambridge-english-key-handbook-for-teachers.pdf#page=51) và [British Council A1–A2 Grammar](https://learnenglish.britishcouncil.org/free-resources/grammar/a1-a2).

Lệnh sau kiểm tra 703 đoạn của bản Word gốc khi chuyển đổi, mã SHA-256 của tài liệu, các điểm neo cũ, bảng động từ và quy tắc ôn nhanh. Bỏ `--check` để xuất riêng `Folio_Grammar_Reference.word.json` phục vụ đối chiếu. Cách này giữ nguyên bản đã biên tập.

```sh
python3 scripts/import-grammar.py --check Ngu_phap_A1_A2_25-12-2026.docx
```

Các tệp `Folio_Grammar_A1.json`, `Folio_Grammar_A2.json` và `Folio_Patterns_*.tsv` chỉ dùng cho kiểm thử tương thích với phiên bản cũ. Tệp `src/content/legacy.json` giữ nhãn và khóa cần cho Sổ tay và khôi phục bản sao lưu. Các lượt học kết hợp cũ tiếp tục với từ và cụm từ còn trong thư viện.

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
