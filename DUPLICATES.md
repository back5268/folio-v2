# Đối chiếu từ vựng và cụm từ Folio A1, A2

Bốn tệp TSV từ vựng và cụm từ dưới đây dùng UTF-8 không BOM, xuống dòng LF và phân cột bằng tab. Dòng 1 là tên cột. Mỗi dòng sau đó là một mục học. Tất cả các dòng có đủ cột, không có ô trống. Các cột chung gồm `word`, `meaning`, `partOfSpeech`, `topic`, `level`, `deck`.

| Tệp | Loại | Mục | Chủ đề | Cột bổ sung |
|---|---|---:|---:|---|
| Oxford_A1.tsv | Từ vựng | 900 | 16 | Không có |
| Oxford_A2.tsv | Từ vựng | 867 | 16 | notes |
| Folio_Phrases_A1.tsv | Cụm từ | 250 | 12 | example, notes |
| Folio_Phrases_A2.tsv | Cụm từ | 286 | 11 | example, notes |

Hai bộ Oxford có cùng tên chủ đề theo thứ tự. Hai bộ cụm từ có cách phân nhóm riêng. Mỗi chủ đề được định danh theo bộ và cấp độ. Các mục Oxford gồm nhiều tiếng, như *ice cream* hay *according to*, tiếp tục thuộc bộ từ vựng. Tệp cụm từ ghi rõ cấp độ mang tính tham khảo. Bốn tệp trên không cung cấp IPA hay bản dịch câu ví dụ.

## Đối chiếu cấu trúc vận dụng ở bản ngày 24/12/2026

Từ ngày 25/12/2026, Folio giữ từ và cụm từ ở thư viện, chuyển phần tra cứu sang tài liệu ngữ pháp mới. Bảng sau ghi lại quyết định phân loại của phiên bản trước.

Đã rà soát 250 cụm A1 và 286 cụm A2. Giữ nguyên phân loại và ID của cả 536 cụm. Hai tệp `Folio_Patterns_*.tsv` bổ sung 150 cấu trúc có 300 ví dụ kèm bản dịch. Bộ đọc kiểm tra trùng cách viết với cả bốn tệp ở trên và giữa hai mức mới. Việc phân biệt hai cách dùng gần nhau còn dựa vào nghĩa, vị trí tân ngữ và ví dụ.

| Mục có sẵn | Cách xử lý |
|---|---|
| `because of`, `instead of` | Giữ ID từ vựng cũ, thêm công thức, ví dụ và lỗi thường gặp. |
| `need to`, `a piece of advice`, `be interested in`, `look forward to` | Bổ sung chi tiết trên ID cụm từ có sẵn. |
| `stop doing something`, `try to do something` | Liên kết với `stop to do something`, `try doing something` để phân biệt ý nghĩa. |
| `invite someone to`, `be ready for` | Giữ cụm chỉ sự kiện và thêm mẫu diễn đạt hành động theo sau bằng động từ. |
| `explain to someone` | Liên kết mẫu nêu người nghe với công thức có đủ nội dung và người nhận, nhấn mạnh trật tự tân ngữ. |
| `how much`, `what time`, `would like` | Giữ cụm ngắn và liên kết với mẫu câu hỏi hoàn chỉnh để luyện trợ động từ hoặc lời mời. |

## Trùng cách viết tiếng Anh

So sánh sau khi chuẩn hóa Unicode NFKC, hoa thường, dấu nháy đơn, khoảng trắng và dấu câu đầu cuối. Tiếp theo đối chiếu nghĩa, từ loại, chú thích cách dùng, bộ nguồn và cấp độ. Không có cách viết lặp trong từng tệp, giữa hai tệp cụm từ hoặc giữa Oxford và cụm từ ở bất kỳ cấp nào. Không hợp nhất hay loại bỏ dòng nào.

Cả 74 cặp dưới đây có trường từ loại khác nhau và có ghi chú học thêm nghĩa hoặc từ loại ở A2. Ba cặp *between*, *better* và *sure* còn có cùng bản dịch, nhưng khác từ loại. Mỗi dòng có một lịch ôn riêng. Ví dụ, `A1:book` giữ lịch ôn cũ còn `A2:book` bắt đầu ở trạng thái chưa học. Hai cột ghi số dòng gốc, mục từ, từ loại và nghĩa.

| Oxford_A1.tsv | Oxford_A2.tsv |
|---|---|
| 139 · **adult** · noun · người trưởng thành | 71 · **adult** · adjective · thuộc người trưởng thành |
| 6 · **after** · preposition · sau | 4 · **after** · conjunction, adverb · sau khi; sau đó |
| 7 · **all** · determiner, pronoun · tất cả | 7 · **all** · adverb · hoàn toàn; tất cả |
| 12 · **any** · determiner, pronoun · bất kỳ; chút nào | 12 · **any** · adverb · chút nào; ở mức nào |
| 16 · **as** · preposition · với tư cách là; như | 17 · **as** · adverb, conjunction · như; khi; bởi vì |
| 860 · **back** · noun, adverb · lưng; trở lại; phía sau | 580 · **back** · adjective · ở phía sau |
| 21 · **before** · preposition · trước | 18 · **before** · conjunction, adverb · trước khi; trước đó |
| 687 · **best** · adjective · tốt nhất | 19 · **best** · adverb, noun · tốt nhất; điều tốt nhất |
| 688 · **better** · adjective · tốt hơn | 20 · **better** · adverb · tốt hơn |
| 24 · **between** · preposition · ở giữa | 21 · **between** · adverb · ở giữa |
| 591 · **book** · noun · sách | 317 · **book** · verb · đặt trước; đặt chỗ |
| 29 · **can** · modal verb · có thể | 200 · **can** · noun · lon; hộp kim loại |
| 775 · **check** · verb · kiểm tra | 714 · **check** · noun · sự kiểm tra; hóa đơn (Mỹ) |
| 777 · **close** · verb · đóng; khép lại | 591 · **close** · adjective · gần; thân thiết |
| 327 · **cook** · verb · nấu ăn | 202 · **cook** · noun · người nấu ăn; đầu bếp |
| 699 · **dark** · adjective · tối; sẫm màu | 598 · **dark** · noun · bóng tối |
| 700 · **dear** · adjective · thân mến; quý mến | 25 · **dear** · exclamation · ôi!; trời ơi! |
| 294 · **downstairs** · adverb · ở tầng dưới; xuống tầng dưới | 177 · **downstairs** · adjective · ở tầng dưới (tính từ) |
| 411 · **drive** · verb · lái xe | 273 · **drive** · noun · chuyến đi bằng xe; động lực |
| 785 · **fall** · verb · rơi; ngã | 734 · **fall** · noun · mùa thu (Mỹ); sự ngã |
| 639 · **farm** · noun · nông trại | 489 · **farm** · verb · làm nông |
| 376 · **fat** · adjective · béo; nhiều mỡ | 205 · **fat** · noun · chất béo; mỡ |
| 599 · **film** · noun · phim | 493 · **film** · verb · quay phim |
| 199 · **final** · adjective · cuối cùng | 494 · **final** · noun · trận chung kết; bài thi cuối kỳ |
| 789 · **finish** · verb · hoàn thành; kết thúc | 495 · **finish** · noun · sự kết thúc; vạch đích |
| 200 · **first** · determiner, number, adverb · đầu tiên; thứ nhất | 143 · **first** · noun · người/vật đầu tiên |
| 336 · **fish** · noun · cá | 496 · **fish** · verb · câu cá; đánh bắt cá |
| 295 · **flat** · noun · căn hộ | 613 · **flat** · adjective · phẳng; bằng phẳng; xẹp |
| 415 · **fly** · verb · bay | 275 · **fly** · noun · con ruồi |
| 713 · **free** · adjective · miễn phí; rảnh; tự do | 33 · **free** · adverb · miễn phí; tự do |
| 601 · **fun** · noun · niềm vui; sự vui vẻ | 500 · **fun** · adjective · vui; thú vị |
| 207 · **future** · noun · tương lai | 146 · **future** · adjective · thuộc tương lai; sau này |
| 717 · **good** · adjective · tốt | 617 · **good** · noun · điều tốt; lợi ích |
| 46 · **half** · noun, determiner, pronoun · một nửa | 147 · **half** · adverb · một nửa; chỉ một nửa |
| 47 · **have** · verb · có | 35 · **have** · auxiliary verb · trợ động từ dùng trong thì hoàn thành |
| 721 · **high** · adjective · cao | 620 · **high** · adverb · ở trên cao; ở mức cao |
| 54 · **his** · determiner · của anh ấy | 39 · **his** · pronoun · cái của anh ấy |
| 299 · **home** · noun, adverb · nhà; về nhà | 181 · **home** · adjective · ở nhà; thuộc về nhà |
| 800 · **hope** · verb · hy vọng | 743 · **hope** · noun · niềm hy vọng |
| 420 · **land** · noun · đất; đất liền | 281 · **land** · verb · hạ cánh; cập bến |
| 213 · **last** · determiner · cuối cùng; vừa qua | 148 · **last** · adverb, noun, verb · cuối cùng; người/vật cuối cùng; kéo dài (thời gian) |
| 215 · **later** · adverb · sau đó; muộn hơn | 149 · **later** · adjective · sau này; muộn hơn (tính từ) |
| 303 · **light** · noun, adjective · ánh sáng; sáng | 630 · **light** · verb, adjective · thắp sáng; châm lửa; nhẹ |
| 65 · **little** · adjective, determiner, pronoun · nhỏ; ít | 632 · **little** · adverb · một chút; ít |
| 813 · **look** · verb · nhìn; trông có vẻ | 755 · **look** · noun · vẻ ngoài; cái nhìn |
| 217 · **May** · noun · tháng năm | 45 · **may** · modal verb · có thể; được phép |
| 821 · **need** · verb · cần | 760 · **need** · noun · nhu cầu; sự cần thiết |
| 233 · **number** · noun · số | 154 · **number** · verb · đánh số |
| 92 · **outside** · adverb · ở bên ngoài | 652 · **outside** · preposition, noun, adjective · bên ngoài; phần ngoài |
| 94 · **own** · adjective, pronoun · riêng; của mình | 761 · **own** · verb · sở hữu |
| 239 · **past** · adjective, noun, preposition · quá khứ; đã qua; qua khỏi | 155 · **past** · adverb · qua (một vị trí) |
| 468 · **pay** · verb · trả tiền | 329 · **pay** · noun · tiền công; lương |
| 613 · **photograph** · noun · bức ảnh | 765 · **photograph** · verb · chụp ảnh |
| 647 · **plant** · noun · cây; thực vật | 549 · **plant** · verb · trồng cây |
| 95 · **please** · exclamation · làm ơn; xin vui lòng | 56 · **please** · verb · làm hài lòng |
| 890 · **present** · adjective, noun · hiện tại; có mặt; món quà | 768 · **present** · verb · trình bày; trao tặng |
| 525 · **question** · noun · câu hỏi | 387 · **question** · verb · đặt câu hỏi; chất vấn |
| 532 · **report** · noun · báo cáo | 392 · **report** · verb · báo cáo; tường thuật |
| 431 · **ride** · verb · đi; cưỡi; đạp (xe) | 290 · **ride** · noun · chuyến đi bằng xe; lượt đi |
| 833 · **run** · verb · chạy | 513 · **run** · noun · cuộc chạy; lượt chạy |
| 243 · **second** · determiner, number, noun · thứ hai; giây | 161 · **second** · adverb · thứ hai; ở vị trí thứ hai (trạng từ) |
| 392 · **sleep** · verb · ngủ | 248 · **sleep** · noun · giấc ngủ |
| 622 · **star** · noun · ngôi sao | 526 · **star** · verb · đóng vai chính |
| 841 · **start** · verb · bắt đầu | 796 · **start** · noun · sự bắt đầu |
| 842 · **stay** · verb · ở lại | 298 · **stay** · noun · khoảng thời gian lưu lại |
| 755 · **sure** · adjective · chắc chắn | 62 · **sure** · adverb · chắc chắn |
| 845 · **talk** · verb · nói chuyện | 803 · **talk** · noun · cuộc nói chuyện; bài nói |
| 259 · **third** · number · thứ ba | 165 · **third** · noun · một phần ba; người/vật thứ ba |
| 443 · **train** · noun · tàu hỏa | 806 · **train** · verb · đào tạo; tập luyện |
| 310 · **upstairs** · adverb · trên tầng; lên tầng trên | 192 · **upstairs** · adjective · ở tầng trên (tính từ) |
| 852 · **use** · verb · sử dụng | 807 · **use** · noun · việc sử dụng; công dụng |
| 853 · **wait** · verb · chờ | 808 · **wait** · noun · thời gian chờ; sự chờ đợi |
| 855 · **wash** · verb · rửa; giặt | 193 · **wash** · noun · việc rửa; giặt |
| 856 · **welcome** · exclamation, verb, adjective · chào mừng; đón tiếp; được hoan nghênh | 809 · **welcome** · noun · sự chào đón |

## Cùng bản dịch tiếng Việt

Có 63 nhóm cùng toàn bộ nghĩa sau chuẩn hóa, trong đó 28 nhóm có cụm từ. Đây là các trường hợp cần xem xét khi ra câu hỏi. Cùng bản dịch có thể chỉ những cách diễn đạt hoặc từ loại khác nhau. Giữ nguyên từng mục, loại các phương án trùng nghĩa khi ra trắc nghiệm và ghép thẻ. Luyện viết cụm từ yêu cầu đủ các từ theo đúng thứ tự của cụm đang học.

Trong bảng, mỗi mục ghi nguyên văn tiếng Anh, cấp độ, từ loại và số dòng. `phrase` chỉ tệp Folio_Phrases tương ứng, các từ loại khác thuộc Oxford.

| Nghĩa | Các dòng cần đối chiếu |
|---|---|
| ai đó | **somebody** (A1, pronoun, dòng 103) · **someone** (A1, pronoun, dòng 104) |
| bình thường | **normal** (A2, adjective, dòng 648) · **ordinary** (A2, adjective, dòng 650) |
| bất kỳ ai | **anyone** (A1, pronoun, dòng 13) · **anybody** (A2, pronoun, dòng 14) |
| bắt đầu | **begin** (A1, verb, dòng 767) · **start** (A1, verb, dòng 841) |
| cho phép | **let** (A1, verb, dòng 810) · **allow** (A2, verb, dòng 698) |
| chăm sóc | **look after** (A2, phrase, dòng 46) · **take care of** (A2, phrase, dòng 215) |
| chương trình | **programme** (A1, noun, dòng 581) · **program** (A2, noun, dòng 455) |
| chắc chắn | **sure** (A1, adjective, dòng 755) · **definitely** (A2, adverb, dòng 26) · **sure** (A2, adverb, dòng 62) |
| chờ | **wait for** (A2, phrase, dòng 250) · **wait** (A1, verb, dòng 853) |
| chụp ảnh | **take a photo** (A1, phrase, dòng 158) · **photograph** (A2, verb, dòng 765) |
| cuối cùng | **final** (A1, adjective, dòng 199) · **finally** (A2, adverb, dòng 142) |
| có lẽ | **maybe** (A1, adverb, dòng 817) · **perhaps** (A2, adverb, dòng 55) |
| có thể | **can** (A1, modal verb, dòng 29) · **might** (A2, modal verb, dòng 46) |
| căn hộ | **apartment** (A1, noun, dòng 281) · **flat** (A1, noun, dòng 295) |
| cũng | **as well** (A2, phrase, dòng 256) · **also** (A1, adverb, dòng 8) |
| giải thưởng | **award** (A2, noun, dòng 315) · **prize** (A2, noun, dòng 509) |
| gần đây | **near here** (A1, phrase, dòng 154) · **recent** (A2, adjective, dòng 158) · **recently** (A2, adverb, dòng 159) |
| họ | **last name** (A1, phrase, dòng 27) · **family name** (A1, phrase, dòng 31) · **they** (A1, pronoun, dòng 111) |
| học tiếng Anh | **learn English** (A1, phrase, dòng 177) · **study English** (A1, phrase, dòng 178) |
| khát | **be thirsty** (A1, phrase, dòng 115) · **thirsty** (A1, adjective, dòng 361) |
| không ai | **nobody** (A1, pronoun, dòng 78) · **no one** (A1, pronoun, dòng 79) |
| không thể | **cannot** (A1, modal verb, dòng 30) · **impossible** (A2, adjective, dòng 624) |
| loại; kiểu | **type** (A1, noun, dòng 900) · **sort** (A2, noun, dòng 858) |
| lựa chọn | **choice** (A2, noun, dòng 321) · **option** (A2, noun, dòng 328) |
| may mắn | **luck** (A2, noun, dòng 638) · **lucky** (A2, adjective, dòng 639) |
| mẹ | **mother** (A1, noun, dòng 159) · **mum** (A1, noun, dòng 160) |
| mệt | **be tired** (A1, phrase, dòng 123) · **tired** (A1, adjective, dòng 393) |
| mọi người | **everybody** (A1, pronoun, dòng 40) · **everyone** (A1, pronoun, dòng 41) |
| một vài | **a few** (A1, phrase, dòng 234) · **several** (A2, determiner, pronoun, dòng 163) |
| ngay lập tức | **at once** (A2, phrase, dòng 61) · **immediately** (A2, adverb, dòng 623) |
| nhanh | **fast** (A1, adjective, adverb, dòng 711) · **quick** (A1, adjective, dòng 742) |
| nói | **say** (A1, verb, dòng 535) · **speak** (A1, verb, dòng 543) |
| năm | **five** (A1, number, dòng 201) · **year** (A1, noun, dòng 279) |
| phim | **film** (A1, noun, dòng 599) · **movie** (A1, noun, dòng 607) |
| quyết định | **decide** (A1, verb, dòng 781) · **decision** (A2, noun, dòng 352) |
| quần áo | **clothes** (A1, noun, dòng 661) · **clothing** (A2, noun, dòng 564) |
| rửa bát (Anh) | **do the washing-up** (A1, phrase, dòng 82) · **wash up** (A2, phrase, dòng 44) |
| sợ | **be afraid of** (A1, phrase, dòng 229) · **be scared of** (A2, phrase, dòng 234) · **afraid** (A1, adjective, dòng 682) |
| thuộc về | **belong to** (A2, phrase, dòng 248) · **belong** (A2, verb, dòng 707) |
| thành công | **success** (A1, noun, dòng 897) · **successful** (A2, adjective, dòng 677) · **succeed** (A2, verb, dòng 798) |
| thông thường | **normally** (A2, adverb, dòng 649) · **usual** (A2, adjective, dòng 688) |
| thế còn... thì sao? | **how about...?** (A1, phrase, dòng 249) · **what about...?** (A1, phrase, dòng 250) |
| thứ ba | **third** (A1, number, dòng 259) · **Tuesday** (A1, noun, dòng 269) |
| thứ năm | **fifth** (A1, number, dòng 197) · **Thursday** (A1, noun, dòng 264) |
| thứ tư | **fourth** (A1, number, dòng 205) · **Wednesday** (A1, noun, dòng 275) |
| tuyệt vời | **fantastic** (A1, adjective, dòng 710) · **wonderful** (A1, adjective, dòng 761) |
| tuổi | **years old** (A1, phrase, dòng 30) · **age** (A1, noun, dòng 176) |
| tìm kiếm | **look for** (A1, phrase, dòng 192) · **search for** (A2, phrase, dòng 209) |
| tương tự | **be similar to** (A2, phrase, dòng 242) · **similar** (A1, adjective, dòng 749) |
| tắm vòi sen | **have a shower** (A1, phrase, dòng 73) · **take a shower** (A1, phrase, dòng 74) |
| tốt hơn | **better** (A1, adjective, dòng 688) · **better** (A2, adverb, dòng 20) |
| từ | **from** (A1, preposition, dòng 45) · **word** (A1, noun, dòng 559) |
| ví dụ | **for example** (A2, phrase, dòng 26) · **example** (A1, noun, dòng 496) |
| xa | **far from** (A1, phrase, dòng 155) · **far** (A1, adverb, dòng 786) |
| xe đạp | **bicycle** (A1, noun, dòng 400) · **bike** (A1, noun, dòng 401) |
| ít hơn | **less than** (A2, phrase, dòng 76) · **less** (A2, determiner, pronoun, adverb, dòng 151) |
| ít nhất | **at least** (A2, phrase, dòng 74) · **least** (A2, determiner, pronoun, adverb, dòng 150) |
| điện thoại; gọi điện | **telephone** (A1, noun, verb, dòng 583) · **phone** (A1, noun, verb, dòng 885) |
| đã kết hôn | **be married** (A1, phrase, dòng 37) · **married** (A1, adjective, dòng 730) |
| đói | **be hungry** (A1, phrase, dòng 114) · **hungry** (A1, adjective, dòng 339) |
| được sinh ra | **be born** (A1, phrase, dòng 239) · **born** (A1, verb, dòng 368) |
| đặc biệt là | **in particular** (A2, phrase, dòng 262) · **especially** (A2, adverb, dòng 28) |
| ở giữa | **in the middle of** (A2, phrase, dòng 268) · **between** (A1, preposition, dòng 24) · **between** (A2, adverb, dòng 21) |
