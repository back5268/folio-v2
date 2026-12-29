# Listening trong Folio

Mở `#/listening`, chọn tên bài và chế độ. Bộ [12 bài mẫu](src/content/listening.json) gồm 152 câu và lượt nói A1–A2. Bạn có thể tự thêm bài A1, A2 hoặc B1. Folio dùng cùng một bộ câu cho các chế độ.

## Luyện tập

- **Dictation**. Bấm phát, gõ câu nghe được và nhấn Enter. Khi sai, bạn có thể sửa ngay trong ô cũ. Chữ đỏ là từ sai, gạch ngang là từ thừa, khoảng trống là từ thiếu. Chạm một từ trong phản hồi hoặc đáp án để tra nghĩa trong Vocabulary. Chọn **Gợi ý** để xem số từ, chữ đầu hoặc một từ. **Hiện đáp án** mở lời thoại và bản dịch.
- **Nghe toàn bài**. Bật hoặc tắt lời tiếng Anh và bản dịch riêng rẽ. Chạm một câu để nghe từ đó. Chọn lặp câu hoặc lặp bài nếu cần.
- **Shadowing**. Chọn Listen and Repeat để có khoảng nghỉ sau câu mẫu. Chọn Shadowing để nói cùng lúc. Có thể tự đánh dấu từng câu. Folio không thu âm hay chấm điểm phát âm.
- **Role Play**. Với hội thoại, chọn vai và mức Guided hoặc Independent. Ở lượt của bạn, Folio chờ tới khi bạn bấm **Tiếp tục**. Bạn có thể nghe lại người đối thoại hoặc yêu cầu câu mẫu.
- **Playlist**. Chọn bài theo thứ tự muốn nghe rồi bấm phát. Có thể chọn nhanh các bài yêu thích, lọc câu từng chép sai, đảo thứ tự bài và chỉnh số lượt. Trình phát nhỏ tiếp tục hoạt động khi đổi trang. Mở một chế độ luyện mới hoặc yêu cầu phát âm từ vựng sẽ dừng playlist. Một số thiết bị tạm dừng phát khi khóa màn hình.

| Phím trong Dictation | Thao tác |
|---|---|
| Enter | Chấm câu hoặc đi tiếp sau khi hoàn tất |
| Ctrl + Space | Phát lại |
| Ctrl + Enter | Đi tiếp |
| Alt + ← hoặc → | Đổi câu |
| Escape | Dừng |

Trình duyệt và bộ gõ có thể giữ một số tổ hợp phím. Các nút trên trang vẫn dùng được.

## Âm thanh

Mở **Cài đặt âm thanh** ngay trong Listening. Chọn giọng theo thứ tự nhân vật, nghe thử bằng nút loa cạnh mỗi giọng. Tên và locale phụ thuộc thiết bị. Gợi ý nam, nữ dựa vào tên thông dụng và thông tin trong bài, không đảm bảo đúng giới tính. Máy chỉ có một giọng sẽ dùng chung giọng đó. Có thể cài thêm giọng tiếng Anh của thiết bị hoặc dùng tệp âm thanh. Giọng của hệ điều hành hoặc trình duyệt có thể cần kết nối mạng.

Tốc độ mặc định là 0.8× cho A1–A2 và 1× cho B1, trừ khi bài khai báo `defaultSpeed`. Lựa chọn của người học được ưu tiên từ lần phát kế tiếp. Khoảng nghỉ từ 0 đến 15 giây. Nút tạm dừng giọng đọc phụ thuộc trình duyệt.

## Thêm và cập nhật bài

1. Chọn **Import**. Tải hoặc sao chép JSON mẫu. Để tạo nội dung bằng ChatGPT, mở **Tạo prompt cho ChatGPT**, chọn các thông số rồi bấm **Copy ChatGPT Prompt**. Folio không tự gửi nội dung cho dịch vụ bên ngoài.
2. Dán JSON hoặc chọn, kéo thả một hay nhiều tệp JSON. Có thể nạp thêm MP3 và WAV cùng lúc. Dùng **Thêm bài** để chỉnh trực tiếp một mẫu JSON.
3. Bấm **Xem trước**. Với ID trùng, chọn bỏ qua, tạo bản sao hoặc cập nhật bài tự tạo. Xác nhận để ghi vào IndexedDB. Bài mẫu tích hợp chỉ có thể sao chép.
4. Dùng menu dấu ba chấm của bài để xuất, sửa, đặt lại tiến độ hoặc xóa bài tự tạo. **Xuất bài tự tạo** xuất tất cả nội dung tự tạo thành một JSON.

Khi chỉnh sửa, giữ nguyên ID của bài và câu. Câu giữ nguyên ID, người nói và nội dung tiếng Anh sẽ giữ kết quả. Câu đổi nội dung hoặc người nói cần luyện lại. Folio lưu bản tiến độ trước cập nhật trong bảng lịch sử. Các thay đổi về bản dịch hoặc ghi chú giữ nguyên điểm.

## JSON Schema phiên bản 1

Xem [JSON Schema 2020-12](listening.schema.json). Tệp có `schemaVersion` bằng 1 và mảng `lessons` có ít nhất một bài. Mỗi bài cần `id`, `title`, `level`, `topic`, `type` và `sentences`.

```json
{
  "schemaVersion": 1,
  "lessons": [
    {
      "id": "b1-office",
      "title": "Office hours",
      "level": "B1",
      "topic": "Work",
      "type": "dialogue",
      "speakers": [
        { "id": "a", "name": "Anna", "locale": "en-US" },
        { "id": "b", "name": "Ben", "locale": "en-GB" }
      ],
      "equivalents": [{ "written": "8:30", "spoken": "half past eight" }],
      "audio": "office.wav",
      "sentences": [
        {
          "id": "s01",
          "speakerId": "a",
          "text": "When does the office open?",
          "translation": "Văn phòng mở cửa lúc mấy giờ?",
          "audio": "question.mp3"
        },
        {
          "id": "s02",
          "speakerId": "b",
          "text": "We open at half past eight.",
          "translation": "Chúng tôi mở cửa lúc tám giờ rưỡi.",
          "acceptedAnswers": ["We open at eight thirty."],
          "notes": ["half past eight — tám giờ rưỡi"],
          "startTime": 2.1,
          "endTime": 5.6
        }
      ]
    }
  ]
}
```

- ID dài tối đa 96 ký tự, bắt đầu bằng chữ cái ASCII hoặc số. Cho phép thêm dấu gạch ngang và gạch dưới. ID nhân vật và ID câu phải duy nhất trong bài.
- `type` nhận `sentences`, `monologue` hoặc `dialogue`. Hội thoại cần ít nhất hai nhân vật có lượt nói. Với một giọng, có thể bỏ `speakers` và `speakerId`. Khi có nhiều giọng, mỗi câu phải tham chiếu một nhân vật. Các kiểm tra liên kết ID, thứ tự thời gian và tệp có sẵn do Folio thực hiện sau khi kiểm tra schema.
- Mỗi câu cần `id` và `text`. Chỉ đặt lời nói tiếng Anh trong `text`. Đặt tiếng Việt vào `translation`, ghi chú vào `notes`. `titleVi`, `description`, `gender`, `locale`, `defaultSpeed` và tệp âm thanh là tùy chọn.
- `acceptedAnswers` chứa các bản chép tương đương của cả câu. `equivalents` quy định các cách viết số hoặc giờ cho cả bài. `expandItIs` cho phép chỉ định rõ cách hiểu “it's” là “it is”. Với “I'd”, “she'd”, “he's”, hãy ghi đầy đủ phương án hợp lệ trong `acceptedAnswers` nếu muốn chấp nhận cả hai cách viết.
- Với ví dụ trên, chọn thêm `question.mp3` và `office.wav`. Tên tệp phải khớp chính xác, không nhập đường dẫn, URL hay dữ liệu base64. Folio ưu tiên audio riêng của câu, tiếp đến đoạn của tệp toàn bài theo giây, sau cùng là giọng đọc. Đoạn cần đủ hai mốc, `0 ≤ startTime < endTime` và nằm trong thời lượng tệp. Để bổ sung tệp về sau, chọn **Chỉnh sửa bài** và thêm tệp trước khi lưu.

## Điểm và dữ liệu cá nhân

Folio căn chỉnh theo từ sau chuẩn hóa. Mỗi lần thêm, thiếu hoặc thay một từ tính một lỗi. Điểm bằng `max(0, 1 − số lỗi / số từ chuẩn) × 100`. Nếu có nhiều đáp án, dùng cách khớp tốt nhất. Điểm trung bình dùng toàn bộ số câu, câu chưa chép tính 0%. Lần đầu được lưu riêng trước khi sửa. Câu đã xem đáp án, bỏ qua hoặc dùng gợi ý đi vào danh sách ôn. Lượt ôn giữ nguyên điểm lượt chính. Nghe thụ động không tính là chép đúng. Thời gian thực hành là ước tính khi trang hiển thị và có tương tác gần đây.

Dexie dùng IndexedDB `folio-listening` riêng trên từng trình duyệt và địa chỉ trang. Các bảng gồm `lessons`, `audio` (Blob), `progress`, `history`, `marks`, `settings`. Bài mẫu tải từ bản dựng. JSON xuất bài chỉ chứa nội dung và tên tệp. Hãy giữ các tệp âm thanh gốc để nhập trên máy khác. Sao lưu chung trong Cài đặt của Folio chưa gồm kho Listening. Xóa dữ liệu trang sẽ xóa tiến độ và bài tự tạo trên máy.

## Phát triển

Mô hình Zod ở `src/services/listening/model.js` là nguồn cho biểu mẫu, kiểm tra JSON và prompt. Khi chỉnh mô hình, tạo lại schema từ thư mục gốc rồi chạy kiểm thử.

```sh
node --input-type=module -e "import {jsonSchema} from './src/services/listening/model.js'; console.log(JSON.stringify(jsonSchema(),null,2))" > listening.schema.json
npm run lint
npm test
npm run build
node scripts/check-pages.js
npm run test:e2e
```

## Bản đồ mã nguồn

| Vị trí | Vai trò |
|---|---|
| `src/App.jsx`, `src/components/Header.jsx`, `src/styles/globals.css` | Route, thanh điều hướng bốn mục và trình phát nhỏ |
| `src/services/speech.js` | Báo cho Listening dừng khi Vocabulary bắt đầu phát âm |
| `src/content/listening.json`, `src/database/listening.js` | Bài mẫu và các bảng trong IndexedDB |
| `src/services/listening/` | `model.js`, `exchange.js` và `repository.js` quản lý cấu trúc, import và lưu bài |
| `src/services/listening/` | `normalize.js`, `scoring.js` và `progress.js` chuẩn hóa, chấm bài và ghi nhận tiến độ |
| `src/services/listening/` | `engine.js`, `voices.js` và `playlist.js` chọn nguồn âm thanh, giọng và thứ tự phát |
| `src/features/listening/` | `Listening.jsx`, `Library.jsx`, `ImportDialog.jsx` và `listening.css` cho trang chọn bài, quản lý, tạo prompt và giao diện |
| `src/features/listening/` | `Dictation.jsx`, `useDictation.js`, `Results.jsx`, `Listen.jsx` và `RolePlay.jsx` cho bốn chế độ và kết quả |
| `src/features/listening/` | `AudioControls.jsx`, `playback.js`, `Playlist.jsx`, `playlistController.js`, `MiniPlayer.jsx` và `miniStore.js` điều khiển phát trong và ngoài trang |
| `src/tests/listening.test.js`, `e2e/listening.e2e.js`, `e2e/responsive.e2e.js` | Kiểm thử dữ liệu, âm thanh, luồng học và điều hướng |
| `README.md`, `LISTENING.md`, `listening.schema.json` | Hướng dẫn và hợp đồng dữ liệu |
