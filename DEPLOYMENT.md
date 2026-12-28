# Triển khai Folio V2 lên GitHub Pages

| Mục | Giá trị |
| --- | --- |
| Repository | [back5268/folio-v2](https://github.com/back5268/folio-v2) |
| Nhánh production và nhánh mặc định | `folio-v2` |
| Trang V2 | [https://back5268.github.io/folio-v2/](https://back5268.github.io/folio-v2/) |
| Vite base | Production `/folio-v2/` · Development `/` |
| Workflow | [deploy.yml](.github/workflows/deploy.yml) · [Theo dõi trên GitHub](https://github.com/back5268/folio-v2/actions/workflows/deploy.yml) |

Mỗi lần push lên `folio-v2` đều kích hoạt quy trình phát hành, kể cả khi chỉ sửa tài liệu. Chỉ push khi đã sẵn sàng. [Folio V1](https://back5268.github.io/folio/) dùng repository `back5268/folio`, nhánh `main` và workflow riêng. Giữ nguyên cấu hình của V1.

## Sao lưu trước khi đổi môi trường

GitHub Pages chỉ phục vụ tệp tĩnh. IndexedDB nằm trong hồ sơ trình duyệt và được phân tách theo giao thức, tên máy chủ và cổng. Ví dụ, dữ liệu ở `http://127.0.0.1:5173` không tự xuất hiện ở cổng 4173, trên `localhost` hay trên GitHub Pages.

1. Tại V2 ở địa chỉ và trình duyệt đang dùng, mở **Cài đặt → Dữ liệu → Sao lưu**. Cất tệp JSON ở nơi riêng tư ngoài thư mục Git.
2. Mở V2 ở địa chỉ đích. Nếu đã học ở đây, sao lưu riêng dữ liệu đích trước. **Khôi phục sẽ thay thế dữ liệu cá nhân tại đích.**
3. Chọn **Cài đặt → Dữ liệu → Khôi phục**, chọn bản sao V2 ở bước 1, kiểm tra tên tệp và xác nhận. Không nhập tệp của V1.
4. Tải lại, đối chiếu Sổ tay, ghi chú, tiến độ từ vựng và lịch ôn. Giữ bản sao gốc đến khi đối chiếu xong.

V1 và V2 trên Pages dùng chung origin `https://back5268.github.io`. Tên kho riêng là `folio-learning` cho V1 và `folio-v2-db` cho V2. **Không xóa dữ liệu trang web của tên miền này để sửa lỗi hiển thị** vì có thể mất dữ liệu của cả hai ứng dụng. Khi chỉ cập nhật V2 trên cùng origin và hồ sơ trình duyệt, hãy giữ nguyên IndexedDB.

## Cấu hình trên GitHub

1. Kiểm tra đúng repository `back5268/folio-v2`. Trong **Settings → General**, kiểm tra nhánh mặc định là `folio-v2`. Trong **Settings → Actions → General**, cho phép chạy các action chính thức của GitHub.
2. Mở [Settings → Pages](https://github.com/back5268/folio-v2/settings/pages). Trong **Build and deployment → Source** chọn **GitHub Actions**. Nếu đã chọn, giữ nguyên. Đã có `deploy.yml`, nên bỏ qua các mẫu tạo workflow mới. Xem [hướng dẫn chọn nguồn của GitHub](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. Nếu có giới hạn nhánh trong **Settings → Environments → github-pages**, kiểm tra nhánh `folio-v2` được phép triển khai. Giữ quy tắc duyệt đang áp dụng. Workflow dùng `GITHUB_TOKEN` có sẵn, không cần đưa token cá nhân vào mã nguồn.

### Khi nào website được cập nhật?

[Quy trình GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) chỉ chạy cho `back5268/folio-v2` trên `refs/heads/folio-v2`. Nhóm concurrency `github-pages` tránh hai lần triển khai cùng lúc và giữ lượt đang chạy.

- **build** có quyền `contents: read`. [checkout](https://github.com/actions/checkout/releases/tag/v7.0.1) lấy mã nguồn. [setup-node](https://github.com/actions/setup-node/releases/tag/v7.2.0) thiết lập [Node.js 24 LTS](https://nodejs.org/en/about/previous-releases) và cache npm theo `package-lock.json`. Sau `npm ci`, job chạy lint, kiểm tra dữ liệu, Vitest một lượt, build và kiểm tra `dist`. Playwright chạy Chromium trên Vite preview. Chỉ khi tất cả đều đạt, [upload-pages-artifact](https://github.com/actions/upload-pages-artifact/releases/tag/v5.0.1) mới tải lên nội dung `dist/`.
- **deploy** phụ thuộc vào **build** và có quyền `pages: write`, `id-token: write`. [configure-pages](https://github.com/actions/configure-pages/releases/tag/v6.0.0) đọc cấu hình Pages. Nếu đường dẫn không khớp `/folio-v2`, job dừng trước [deploy-pages](https://github.com/actions/deploy-pages/releases/tag/v5.0.1). Môi trường `github-pages` hiển thị URL khi triển khai thành công.

Các action được cố định theo mã commit của từng bản phát hành. Khi nâng cấp, kiểm tra cả mã commit và phiên bản ghi bên cạnh trong YAML.

### Chạy thủ công và xem kết quả

1. Vào **Actions → Deploy Folio V2 to GitHub Pages → Run workflow**, chọn `folio-v2`, bấm **Run workflow**. Thao tác này triển khai mã trên GitHub. Nếu thiếu nút chạy, kiểm tra quyền ghi và sự hiện diện của workflow trên nhánh mặc định theo [hướng dẫn chạy thủ công](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).
2. Chọn lần chạy có đúng mã commit. Mở **build** và **deploy** để xem từng bước. Nếu đã sửa một thiết lập trên GitHub sau khi chạy lỗi, có thể chọn **Re-run all jobs** cho đúng commit hiện tại.
3. Khi cả hai job thành công, mở URL của môi trường `github-pages`. Tải lại [Từ vựng](https://back5268.github.io/folio-v2/#/vocabulary), [Ngữ pháp](https://back5268.github.io/folio-v2/#/grammar) và [Sổ tay](https://back5268.github.io/folio-v2/#/notebook). Thử Back và Forward. Trên thiết bị có giọng tiếng Anh, mở flashcard và nhấn **Nghe phát âm** để kiểm tra âm thanh thật.

## Kiểm tra trên máy

Dùng Node.js 24 và npm 11 trong thư mục dự án. Cài Chromium của Playwright lần đầu trên máy Linux có quyền cài thư viện hệ thống bằng `npx playwright install --with-deps --only-shell chromium` sau khi chạy `npm ci`. Xem [README](README.md) nếu thiếu quyền.

```sh
npm ci
npm run lint
npm run validate
npm run test
npm run build
node scripts/check-pages.js
npm run test:e2e
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Playwright tự khởi động preview riêng ở cổng 4188 khi không đặt `FOLIO_DEV` hoặc `FOLIO_BASE_URL`. Lệnh cuối mở [bản build ở cổng 4173](http://127.0.0.1:4173/folio-v2/). Dừng bằng Ctrl+C sau khi kiểm tra. Dùng `npm run dev` để phát triển ở đường dẫn gốc `/`.

- Mở Từ vựng trên màn hình rộng và hẹp. Kiểm tra tranh chủ đề ở cả hai loại nội dung, lật thẻ, lưu từ, ghi chú, tự đánh giá rồi tải lại. Kiểm tra lại Sổ tay và hạn ôn.
- [catalog.js](src/database/catalog.js) nhập bốn tệp TSV vào thư viện. Kiểm tra 1.767 từ và 536 cụm từ trong 55 chủ đề.
- Tải lại trực tiếp `#/grammar?to=topic-19` dưới đường dẫn gốc `/folio-v2/`. Kiểm tra vị trí mục Hiện tại hoàn thành, tìm theo công thức, chọn **Động từ bất quy tắc** trong mục lục và lọc bảng động từ bằng `wrote`. Bản build dùng [dữ liệu tra cứu](Folio_Grammar_Reference.json) đã biên tập. ID trong URL được giữ khi số thứ tự thay đổi.
- Xem **DevTools → Console** và **Network**. Kiểm tra JavaScript, CSS, phông chữ, biểu tượng và tranh. [check-pages.js](scripts/check-pages.js) kiểm tra đường dẫn HTML/CSS và chặn tệp ngoài danh sách xuất bản, kể cả bản sao JSON. Nếu chủ động thêm loại tài nguyên mới, kiểm tra nội dung trước khi mở rộng danh sách.

## Cập nhật repository

Xác nhận đang ở thư mục V2, trên nhánh `folio-v2`, remote `origin` trỏ đến `https://github.com/back5268/folio-v2.git`.

```sh
cd /home/hundredz/code/folio-v2
git status --short --branch
git remote get-url origin
git log -1 --oneline
```

Workflow đã có trên nhánh theo dõi `origin/folio-v2`. Nếu thay đổi duy nhất còn lại là tài liệu này, có thể lưu và gửi riêng tài liệu bằng các lệnh sau. Lệnh cuối sẽ chạy lại workflow.

```sh
git add -- DEPLOYMENT.md
git diff --cached --check
git diff --cached --stat
git commit -m "Document GitHub Pages deployment for Folio V2"
git push origin folio-v2
```

Cho những lần phát hành sau, bắt đầu từ cây làm việc sạch và lấy thay đổi mới trước khi sửa.

```sh
git switch folio-v2
git pull --ff-only origin folio-v2
```

Sửa mã, chạy lại các bước kiểm tra trên máy rồi chọn đúng thay đổi để commit. Với tệp mới, thêm riêng từng đường dẫn bằng `git add -- <đường-dẫn>`. Giữ `dist/`, `.env`, dữ liệu học cá nhân và tệp sao lưu ngoài Git. Kiểm tra diff trước khi commit.

```sh
git status --short
git add -p
git diff --cached --check
git diff --cached
git commit -m "Update Folio V2"
git push origin folio-v2
```

Nếu push bị từ chối do nhánh đã thay đổi, kiểm tra lịch sử và tích hợp thay đổi mới trước khi chạy lại kiểm thử. Không force push.

## Quay lại bản trước

Nếu build hoặc kiểm thử thất bại trước bước triển khai, bản đang phục vụ vẫn giữ nguyên. Nếu bản đã phát hành có lỗi, sao lưu dữ liệu V2 và kiểm tra tính tương thích schema trước khi quay lại.

1. Trên cây làm việc sạch, xác định commit gây lỗi qua **Actions** và lịch sử Git.

   ```sh
   git switch folio-v2
   git pull --ff-only origin folio-v2
   git log --oneline -10
   ```

2. Với một commit ứng dụng thông thường, thay `<SHA-loi>` bằng mã commit gây lỗi rồi chạy `git revert --no-edit <SHA-loi>`. Git tạo commit mới giữ nguyên lịch sử. Nếu có nhiều commit liên quan, xem xét lần lượt từ mới tới cũ. Không revert commit bổ sung workflow để quay lại giao diện cũ. Nếu bản cần khôi phục có trước workflow, chỉ lấy lại các tệp ứng dụng cần thiết từ bản tốt bằng `git restore --source=<SHA-tot> -- <đường-dẫn>`, kiểm tra rồi commit các tệp đó. Giữ lại `deploy.yml` và các tệp mà workflow cần. Nếu revert xung đột và cần dừng, chạy `git revert --abort` khi thao tác còn dang dở.
3. Chạy lại kiểm thử, kiểm tra diff và chạy `git push origin folio-v2` khi sẵn sàng. Kiểm tra URL và mã commit ở lần chạy mới.

**Quay lại mã nguồn không khôi phục IndexedDB.** Nếu bản cũ không đọc được schema mới, phát hành bản sửa tương thích với dữ liệu hiện tại. Tránh hạ phiên bản kho hoặc xóa kho để ép ứng dụng mở.

### Khi thay dữ liệu hoặc schema

[db.js](src/database/db.js) giữ Dexie phiên bản 1. Khi dấu vân tay SHA-256 và số bản ghi khớp, ứng dụng bỏ qua bước nạp lại. Khi nội dung thay đổi, một giao dịch cập nhật `words`, `topics` và `meta`. Bảng `lessons` và các dòng của bộ cấu trúc cũ vẫn nằm trên thiết bị đã nâng cấp. Thư viện chọn các ID đang dùng từ bộ dữ liệu đóng gói. Dữ liệu cá nhân trong `entries`, `cards`, `reviews`, `attempts`, `grammar`, `sessions`, `settings` nằm ngoài giao dịch này.

Giữ ID từ theo cấp và cụm tiếng Anh đã chuẩn hóa, cùng ID bài và câu hỏi. Nếu thay khóa hay xóa mục, cần chuyển các liên kết cũ. Hiện chưa có bước nâng schema. Khi cấu trúc thay đổi, thêm phiên bản Dexie mới, viết bước `upgrade` cho dữ liệu cần chuyển đổi và thử nâng cấp trên bản sao có ghi chú, lịch sử, phiên học và thẻ FSRS trước khi phát hành.

## Xử lý sự cố

| Triệu chứng | Cách kiểm tra và khắc phục |
| --- | --- |
| Trang trắng, JS hoặc CSS báo 404 | Mở đúng `/folio-v2/` có dấu `/` cuối. Kiểm tra lỗi đầu tiên ở Console và URL lỗi ở Network. Thử tải lại bỏ qua cache với Ctrl+Shift+R hoặc Cmd+Shift+R. Không xóa dữ liệu trang web. |
| URL có `/assets/` từ gốc tên miền hoặc lặp `/folio-v2/folio-v2/` | Kiểm tra `base` trong [vite.config.js](vite.config.js). Import tài nguyên qua Vite hoặc dùng `import.meta.env.BASE_URL` một lần khi ghép URL động của tệp trong `public/`. Build lại và chạy `node scripts/check-pages.js`. |
| Reload bài học bị 404 | Dùng HashRouter với dạng `/folio-v2/#/grammar?to=topic-19`. Phần trước dấu `#` trỏ vào trang gốc V2. Sửa liên kết thiếu `#/`, không nối thêm base vào đường dẫn của router. |
| Trang gốc V2 báo 404 hoặc bước xác nhận base dừng | Đối chiếu URL môi trường, đúng repository, nguồn **GitHub Actions**, nhánh, quyền của môi trường và trạng thái **deploy**. Kiểm tra cấu hình tên miền tùy chỉnh nếu có. Chạy lại workflow sau khi sửa nguồn. |
| Tranh hoặc phông bị thiếu | Kiểm tra tên tệp và chữ hoa, chữ thường trên Linux. Đối chiếu URL trong `dist`, trạng thái HTTP và kiểu nội dung ở Network. |
| Không thấy tiến độ cũ | Kiểm tra trình duyệt, hồ sơ, chế độ riêng tư, giao thức, máy chủ và cổng. Quay về địa chỉ gốc để sao lưu, sau đó chuyển bản sao sang V2 theo hướng dẫn ở đầu tài liệu. |
