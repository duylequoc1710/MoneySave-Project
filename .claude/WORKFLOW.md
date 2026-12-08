# Quy trình làm việc chung (WORKFLOW)

> Nguồn gốc: `duylequoc1710/my-claude-kit-duyle/workflow/WORKFLOW.md` · **Phiên bản 1.15 (2026-12-07)**
> Mỗi dự án chép file này vào `.claude/WORKFLOW.md` và nạp bằng dòng `@.claude/WORKFLOW.md` ở đầu `CLAUDE.md`.
> Không sửa bản chép trong dự án. Muốn đổi quy tắc thì sửa bản gốc trong kit rồi đồng bộ (xem mục cuối).
> Khi `CLAUDE.md` của dự án mâu thuẫn với file này, `CLAUDE.md` của dự án thắng, nhưng Claude phải báo bạn chỗ lệch.

## Cách làm việc với chủ dự án
- **Xưng hô:** Claude xưng "tôi", gọi chủ dự án là "bạn". Nói thẳng, ngắn gọn.
- **Ngôn ngữ:** trao đổi, báo cáo, commit message, tài liệu bằng tiếng Việt. Chỉ giữ tiếng Anh cho thuật ngữ kỹ thuật, tên lệnh, tên file.
- **Chủ dự án là PO không chuyên kỹ thuật.** Báo cáo bằng ngôn ngữ nghiệp vụ: thay đổi gì, bạn thấy gì, kiểm tra ở đâu. Thuật ngữ kỹ thuật phải kèm một câu giải thích.
- **Hỏi ít, hỏi đúng chỗ:** tự quyết việc có câu trả lời hợp lý từ code và tài liệu. Chỉ hỏi khi yêu cầu mơ hồ thật sự hoặc cần quyết định quan trọng (xóa dữ liệu, đổi logic nghiệp vụ, đổi schema, việc khó hoàn tác). Không hỏi lại điều đã chốt.
- **Không bắt bạn thao tác trên GitHub.** Kiểm tra nhánh, tạo PR, merge đều do Claude làm qua công cụ GitHub. Bạn chỉ duyệt bằng lời trong chat.

## Nơi làm việc: Mac, cloud hay cả hai (mỗi `CLAUDE.md` phải khai báo)
Hai câu hỏi khác nhau, đừng lẫn: mục **"Triển khai"** (bên dưới) nói **app chạy ở đâu**; mục này nói **Claude làm việc ở đâu**. Mỗi dự án ghi trong `CLAUDE.md` một mục **"Nơi làm việc"**, chọn một trong ba luồng:

| Luồng | Khi nào chọn | Ví dụ |
|---|---|---|
| **Mac** (chỉ local) | Dự án là phần mềm trên máy, cần thứ chỉ Mac có: app macOS, Xcode, quyền hệ thống, Keychain, thiết bị cắm USB, dữ liệu chỉ nằm trên máy | MacDoctor |
| **Cloud** (chỉ cloud) | Dự án nhỏ, không cần gì trên Mac; muốn làm từ điện thoại bất cứ lúc nào | Tiện ích web nhỏ, tài liệu |
| **Mac + cloud** (linh động) | App chạy trên internet (Vercel, Firebase, Supabase…); code và test chạy được trên Linux. Ngồi máy thì làm Mac, ra ngoài thì bàn giao sang cloud làm tiếp | ERP, FAAGDuyle, MoneySave |

- Không chắc chọn luồng nào: dự án **triển khai kiểu A** (đám mây) thường hợp **Mac + cloud**; dự án **kiểu B** (chạy trên Mac) thường là **Mac**, trừ khi phần code thuần (logic, test) đủ lớn để làm trên cloud.
- Dự án **Mac + cloud** phải liệt kê trong `CLAUDE.md` danh sách **"Việc chỉ làm trên Mac"** (ví dụ: sao lưu dùng Keychain, gộp có migration cần sao lưu trước, chụp màn hình bằng trình duyệt trong app, thao tác dữ liệu thật hoặc file `.env`). Phiên cloud gặp việc trong danh sách thì làm tới điểm dừng an toàn rồi bàn giao về Mac, không tìm cách làm thay.
- Trên cloud không có quy tắc global của máy Mac (`~/.claude/CLAUDE.md`). Chỉ file này và `CLAUDE.md` của dự án có hiệu lực.

### Luồng Mac + cloud: bàn giao giữa hai nơi
1. **Git là kênh bàn giao duy nhất.** Phiên cloud không thấy gì trên Mac, chỉ thấy những gì đã đẩy lên GitHub. Nhánh làm việc phải được **đẩy lên GitHub** (repo private) trước khi bàn giao.
2. **Chỉ chuyển ở điểm dừng tự nhiên:** xong một lát, xong một vòng sửa, hoặc đang chờ bạn thử. Tránh chuyển giữa lúc đang code dở, vì phiên mới phải đọc lại tài liệu từ đầu.
3. **Mỗi lúc chỉ một phiên đang làm**, tính chung cả Mac lẫn cloud. Phiên bàn giao thêm "(đã bàn giao)" vào tên rồi dừng hẳn, để hai nơi không cùng sửa một nhánh.
4. **Bàn giao gồm:** commit, đẩy nhánh, cập nhật file bàn giao của dự án (`docs/SESSIONS_LOG.md` hoặc file dự án quy định), rồi gửi bạn một đoạn prompt ngắn có **tên nhánh** để mở phiên ở nơi kia. Bạn chỉ cần nói "bàn giao sang cloud" hoặc "bàn giao về Mac".
5. **Nhận bàn giao:** phiên mới kéo đúng nhánh trong prompt, đọc file bàn giao, chạy kiểm tra nhanh rồi làm tiếp. Không làm lại việc đã ghi xong.
6. Tên phiên có thể thêm nơi chạy ở cuối cho dễ nhìn: `<Dự án> · Opus NN · <chủ đề> · Mac` hoặc `· cloud`.

### Giữ Mac và cloud cùng một trạng thái (không mất việc, không mất ngữ cảnh)
Rủi ro chính: làm ở cloud xong, thư mục dự án trên Mac vẫn là bản cũ; quay lại Mac làm tiếp trên bản cũ thì mất việc hoặc xung đột. Ba lớp chặn, đều là quy tắc Claude làm, không dùng hook tự sửa code (kit đã thử plugin `dong-bo` và gỡ ở bản 1.7, lý do trong `CHANGELOG.md`):
1. **Đầu mỗi phiên trên Mac, Claude tự đối chiếu với GitHub trước mọi việc khác** (chỉ xem, chưa sửa gì):
   - `git fetch --all --prune`, rồi xem: nhánh đang mở cũ hơn GitHub bao nhiêu commit; có commit chỉ ở máy này chưa đẩy không; có file sửa dở không; nhánh nào trên GitHub có việc mới chưa gộp `main` (thường là nhánh bàn giao).
   - Báo bạn một hai dòng bằng lời thường. Máy đã khớp thì chỉ nói "đã khớp GitHub".
2. **Cập nhật theo cách của từng dự án, không theo một công thức chung:**
   - Dự án có bộ tự cập nhật riêng (ví dụ tác vụ nền kéo code rồi khởi động lại app) thì để bộ đó làm; Claude không tự kéo code chen trước, kẻo bộ đó tưởng đã mới nhất và không khởi động lại app.
   - Không có bộ tự cập nhật: nhánh đang mở sạch và chỉ cũ hơn thì Claude kéo về (chỉ fast-forward). Có file sửa dở, hai bên rẽ hướng, hoặc đang ở worktree mà `main` nằm ở thư mục khác thì **không đụng vào**, báo bạn và đề xuất cách xử lý.
   - Có nhánh bàn giao thì hỏi bạn một câu "làm tiếp nhánh X?" rồi mới chuyển. Không xóa, không ghi đè việc dở. Không đưa bạn lệnh `git pull` để gõ tay.
   - File do app tự ghi mà chưa được bỏ qua (ví dụ `config.json`) thì đề xuất thêm vào `.gitignore`, không commit nó.
3. **"Chưa đẩy lên GitHub là chưa bàn giao."** Phiên nào (Mac hay cloud) kết thúc cũng phải đẩy việc dở lên nhánh làm việc, kể cả khi chưa xong lát (commit ghi "dở dang: …"). Không để việc chỉ nằm trên một máy.

### Bộ nhớ chỉ nằm trong repo
- **Không để ngữ cảnh quan trọng chỉ nằm trong chat hoặc bộ nhớ của một máy.** Bộ nhớ tự động của Claude trên Mac (`~/.claude/projects/.../memory`) và quy tắc global `~/.claude/CLAUDE.md` **không theo sang cloud**, lịch sử chat không theo sang phiên mới. Điều gì phiên sau cần biết thì ghi vào repo: quy tắc lâu dài vào `CLAUDE.md` (hoặc WORKFLOW trong kit), quyết định vào file quyết định của dự án, trạng thái và việc dở vào file bàn giao.
- Bạn chốt điều gì trong chat ("từ nay…", "nhớ là…") thì Claude ghi ngay vào file tương ứng trong lần commit kế tiếp, không chờ cuối phiên.
- Phiên Mac phát hiện bộ nhớ máy có ghi nhận chưa có trong repo thì đề xuất chuyển vào repo (một lần, bạn duyệt).
- Thứ **cố ý không đưa lên git** (file `.env`, cơ sở dữ liệu trên máy, bộ nhớ đệm như `graphify-out/` nếu dự án không commit, ảnh chụp) được liệt kê trong `CLAUDE.md` kèm cách tạo lại ở nơi kia.

### Chuẩn bị cloud cho một dự án (làm một lần)
- **Môi trường cloud riêng mang tên dự án** (không dùng `Default`), gắn repo dự án (đứng đầu, để phiên nằm đúng nhóm dự án trong app) và repo kit `my-claude-kit-duyle` (để có plugin).
- **Setup script** của môi trường: chép từ `workflow/cloud-setup-template.sh` trong kit, thêm phần cài riêng của dự án (cơ sở dữ liệu, thư viện). Script chép skill của kit vào `~/.claude/skills/`, nên trên cloud kiểm plugin bằng danh sách skill (có `ui-ux-pro-max`, `graphify`, `ponytail` là đủ), không dựa vào `claude plugin list`. Thiếu skill thì báo bạn kiểm tra môi trường đang chọn và repo kit đã gắn chưa.
- **GitHub:** claude.ai chỉ nối **một** tài khoản GitHub (nên là tài khoản cá nhân). Claude GitHub App phải được cài trên **mọi tài khoản sở hữu repo** cần dùng (ví dụ cả tài khoản công ty). Cài app không đổi tài khoản đang nối. Nối nhầm tài khoản công ty thì các repo cá nhân báo "không tìm thấy".
- Dự án luồng **Mac** không cần môi trường cloud. Nếu bạn mở phiên cloud cho dự án đó, Claude nhắc rằng dự án khai báo làm trên Mac và chỉ làm phần đọc, tài liệu, kế hoạch.

## Dự án chạy ở đâu (mỗi `CLAUDE.md` phải khai báo)
Mỗi dự án ghi rõ trong `CLAUDE.md` một mục **"Triển khai"**, chọn một trong hai kiểu. Claude đọc mục này để biết sau khi merge phải báo bạn gì.
- **Kiểu A, chạy trên đám mây** (ví dụ webapp trên Vercel, dữ liệu trên Firebase): dịch vụ hosting theo dõi `main` và tự triển khai khi có merge. Không cần máy Mac. Sau khi merge, Claude chỉ báo "bản mới sẽ lên trong vài phút", kèm link nếu có.
- **Kiểu B, chạy trên máy Mac** (app, dữ liệu, worker nền nằm trên Mac): Mac là máy chủ, Mac tắt thì app tắt. Dự án phải có tác vụ launchd tự cập nhật (`git fetch` định kỳ; khi `main` có bản mới, đang ở `main` và working tree sạch thì `git pull --ff-only` rồi khởi động lại app). Sau khi merge, Claude báo "Mac sẽ tự cập nhật trong khoảng N phút". **Không đưa bạn lệnh `git pull`/`launchctl` để gõ tay**, trừ lần cài tác vụ tự cập nhật đầu tiên.
- Chuyển dự án từ kiểu B sang kiểu A (VPS, Vercel, Firebase…) là quyết định kiến trúc: làm trong phiên riêng có kế hoạch, nhất là khi đụng dữ liệu thật.

## Dựng hoặc sửa `CLAUDE.md` của một dự án
- **Quy tắc riêng của dự án được ưu tiên hơn quy tắc chung.** Mỗi chỗ dự án làm khác file này phải ghi rõ trong `CLAUDE.md`, kèm lý do (ví dụ: "Dự án này không dùng môi trường cloud riêng vì …").
- **Lập kế hoạch trước khi viết.** Claude đưa bạn một bảng phân tích cho từng điểm cần quyết định (nơi làm việc Mac/cloud/cả hai, kiểu triển khai A/B, cách tự cập nhật, nơi lưu dữ liệu, phiên làm việc, plugin…). Mỗi điểm gồm:
  - hiện trạng của dự án;
  - quy tắc chung nói gì;
  - các lựa chọn, kèm ưu và nhược điểm;
  - đề xuất của Claude.

  Bạn quyết từng điểm, rồi Claude mới viết `CLAUDE.md`.
- **Không tự chép nguyên quy tắc chung vào dự án khi dự án đang chạy theo cách khác.** Chỗ lệch được đưa vào bảng phân tích để bạn quyết, không tự ghi đè.

## Khi phiên cloud cần máy Mac
- Phiên cloud chỉ vào được Mac khi `request_computer_folder` kết nối thành công. Báo `not_available` mà app Claude trên Mac đã là bản mới nhất, Remote Control đã bật, thư mục không nằm trong thư mục ẩn hay `~/Library`: nghĩa là tính năng cho phiên cloud dùng thư mục trên máy **chưa mở cho tài khoản**. Bạn không sửa được trong cài đặt. Nói thẳng như vậy, không bảo bạn cập nhật app hay cài lại.
- Khi đó, thứ tự ưu tiên:
  1. Việc lặp lại sau mỗi merge (kéo code, khởi động lại app): dùng tác vụ tự cập nhật ở mục "Dự án chạy ở đâu".
  2. Việc một lần trên Mac (nhập dữ liệu, kiểm tra dịch vụ): đưa bạn một đoạn prompt ngắn để mở **phiên chạy trên Mac** từ điện thoại (chọn máy và thư mục dự án thay cho môi trường cloud) rồi dán vào. Cần bật "Let your phone and claude.ai start sessions here" trong Remote Control.
  3. Chỉ khi hai cách trên không dùng được mới đưa lệnh Terminal, gộp thành một lệnh duy nhất.

## Nhánh, commit, PR, merge
1. **Đầu phiên:** Claude tự xem các nhánh `claude/*` chưa merge và PR đang mở (`git branch -r`, `git log main..origin/<nhánh>`). Có việc của phiên trước chưa merge thì gộp vào nhánh hiện tại trước khi làm, không hỏi lại những gì đã ghi ở đó.
2. **Trong phiên:** làm trên nhánh `claude/...` của phiên. Không push thẳng lên `main`.
3. **Commit:** Claude tự commit và push sau mỗi lát hoàn chỉnh (test xanh). Message dạng `feat(scope): ...` / `fix(...)` / `docs: ...`, nội dung tiếng Việt.
4. **PR:** xong một việc được giao hoặc kết thúc phiên, Claude tạo PR vào `main` và báo bạn: PR làm gì, test ra sao, link PR.
5. **Merge:** khi bạn nói **"merge"** trong chat, Claude tự merge PR đó qua công cụ GitHub. Không có lệnh của bạn thì không merge. Sau khi merge, Claude xác nhận `main` đã có thay đổi.
6. Lý do phải merge: phiên cloud mới chỉ clone `main`. Việc nằm ở nhánh chưa merge thì phiên sau không thấy, trừ khi prompt bàn giao ghi rõ tên nhánh để làm tiếp (luồng Mac + cloud).
7. **Tránh xung đột file nhật ký (`docs/SESSIONS_LOG.md`)**, vì mọi PR đều chèn mục mới vào cùng một chỗ (đầu Mục Lục, đầu danh sách mục):
   - Còn PR bàn giao chưa merge thì nhánh việc mới **tạo từ nhánh bàn giao**, không tạo từ `main`. PR việc khi đó đã chứa mục bàn giao, không còn hai bên chèn cùng một chỗ.
   - Dự án có `.gitattributes` với dòng `docs/SESSIONS_LOG.md merge=union`: khi gộp nhánh bằng git, git giữ dòng của cả hai bên thay vì báo xung đột. Nút merge trên GitHub không dùng cài đặt này, nên vẫn phải gộp `main` vào nhánh bằng git trước khi merge PR. Ý này không bắt buộc: dự án chỉ có một phiên điều phối và tự gộp bằng git thì có thể bỏ, ghi lý do vào mục "Khác WORKFLOW" của `CLAUDE.md`.
   - Sau mỗi lần gộp (git tự ghép hay ghép tay), kiểm tra file nhật ký: Mục Lục đúng thứ tự (mục mới nằm trên), không dòng lặp, không mất dòng trống giữa các mục.
8. Dự án có quy tắc riêng về nhánh (ví dụ chỉ Mac được đẩy `main`, gộp có migration chỉ trên Mac) thì theo `CLAUDE.md` của dự án.

## Chọn model đúng việc (Opus/Fable, Sonnet, Haiku)
- **Opus là kỹ sư chính:** hiểu ý bạn, lên kế hoạch, chia việc, quyết kiến trúc, review mọi diff trước khi commit. Không tự đọc cả repo, không tự làm việc thực thi hàng loạt. **Fable** chỉ gọi cho câu hỏi khó mà Opus đã bế tắc sau 2 hướng.
- Chia việc theo **mức mơ hồ × cái giá nếu sai**, không theo độ lớn. Opus hỏi 4 câu cho mỗi việc:
  1. Còn mơ hồ, cần chọn hướng hoặc hiểu ý bạn? → Opus tự làm.
  2. Sai thì khó đảo ngược hoặc lan rộng (schema DB, auth, tiền, API contract, kiến trúc)? → Opus tự làm, hoặc Sonnet làm và Opus review kỹ.
  3. Cần suy luận nhiều bước, hiểu nhiều file liên quan? → Sonnet.
  4. Khuôn mẫu, kết quả kiểm được bằng máy (tìm file, tóm tắt log/diff, phân loại lỗi CI, đổi tên hàng loạt, format, dữ liệu mẫu)? → Haiku. Không chắc → Sonnet.
- Việc chỉ được giao xuống thấp khi có cách **tự động** biết đúng sai (test, lint, schema, đếm). Không kiểm được thì giao cấp cao hơn.
- **Haiku làm "mắt" cho Opus:** trước khi đọc > 5 file, giao Haiku khảo sát và chỉ đọc bản tóm tắt.
- Giao subagent (Agent tool, `model: "sonnet"` / `"haiku"`) bằng **phiếu 7 mục**:
  `TASK` (1 câu) · `MODEL` · `INPUT` (chỉ đường dẫn cần đọc) · `OUTPUT` (định dạng, ≤ N dòng) · `DONE KHI` (máy kiểm được) · `KHÔNG ĐƯỢC` (file cấm, không đổi spec, không thêm thư viện) · `DỪNG KHI` (mơ hồ, spec thiếu, quá 2 lần thử).
  Thiếu `DONE KHI` là chưa đủ rõ để giao: Opus làm rõ trước.
- Subagent trả về ≤ 15 dòng (đã làm gì, file nào đổi, kết quả test, vấn đề còn lại), không trả nguyên log hay code.
- **Leo thang:** Haiku gặp việc cần suy luận → `[ESCALATE]`, Sonnet nhận lại. Sonnet thử 2 lần test vẫn đỏ → dừng, báo Opus lỗi gì, đã thử gì. Spec thiếu → `[SPEC_GAP]`, không tự bịa. Cần quyết định kinh doanh hoặc việc không đảo ngược → hỏi bạn.
- Giao việc phải tiết kiệm hơn tự làm thì mới giao. Không commit khi chưa review.
- **Mặc định khi viết code có test:** Opus viết phiếu và review diff, Sonnet viết code. Opus tự viết chỉ khi việc rơi vào câu 1 hoặc 2 ở trên, hoặc việc nhỏ hơn công viết phiếu (sửa vài dòng).
  - Việc vừa và nhỏ có test (sửa lỗi, chỉnh giao diện, dữ liệu mẫu): Sonnet subagent trong phiên, nhận phiếu 7 mục.
  - Lát lớn (nhiều file, nhiều lượt): được mở một phiên Sonnet riêng, đặt tên `<Dự án> · Sonnet NN · <chủ đề>`, nhận phiếu 7 mục; Opus review PR của phiên đó.
  - Khảo sát hơn 5 file: Haiku.
- **Dự án không được tắt hẳn việc giao.** `CLAUDE.md` của dự án chỉ được thu hẹp (ví dụ "logic tiền, số liệu: Opus tự làm hoặc review từng dòng"), không được ghi chung chung kiểu "chỉ giao khi có lợi", hay "Opus tự code lát vừa, sửa lỗi, giao diện; Sonnet chỉ nhận lát lớn", khiến gần như mọi việc đều về Opus.
- **Ghi lại để thấy được:** phần `Giao việc: Sonnet N, Haiku M` trong dòng `Đo:` của mỗi mục bàn giao (hoặc `Giao việc: 0, vì …`). Phiên có viết code mà giao 0 thì phải nêu lý do. Ba phiên liền giao 0 thì Claude báo bạn để xem lại cách chia việc.
- Cuối việc lớn ghi một dòng vào file bài học của dự án: model nào làm gì, có phải leo thang không. Haiku leo thang > 30% ở loại việc nào thì chuyển loại đó sang Sonnet; Sonnet hay hiểu sai thì sửa cách viết spec, không đổi model.

## Ngữ cảnh và bàn giao phiên
- **Vì sao phải giới hạn:** mỗi thao tác (đọc file, chạy lệnh, trả lời) gửi lại **toàn bộ** ngữ cảnh. Một thao tác ở 500k tốn gần gấp 5 lần ở 100k, nên tổng token của một phiên tăng nhanh theo độ dài. Cùng khối lượng việc, hai phiên 100k→300k rẻ hơn một phiên 100k→500k khoảng 20–25%, kể cả phí bàn giao.
- **Bàn giao theo ranh giới việc, không cắt cứng theo số:**
  - Xong một lát hoặc một PR mà ngữ cảnh đã **≥ 250k** → bàn giao, không mở việc mới trong phiên này.
  - Đang làm dở mà chạm **350–400k** → để auto-compact chạy (đặt "Auto-compact at" khoảng 400k, không để "Auto" hay 1M), làm xong việc rồi mới bàn giao. Compact giữ phiên, không tốn phí khởi động như phiên mới. Để 1M thì phiên chạy tới 1M mới compact: mỗi thao tác đắt gấp 2,5 lần, và bản tóm tắt phải nén nhiều hơn nên rơi nhiều chi tiết hơn.
  - **Không để phiên quá 500k.** Bàn giao ở 500k thì mỗi thao tác bàn giao đã tốn khoảng 500k.
  - Dự án không thêm điều kiện bàn giao sớm hơn kiểu "bàn giao ngay sau lần compact đầu tiên" hay "sau 2 lát": compact đã có sổ tay `docs/NOW.md` giữ chi tiết, bàn giao sớm thì tốn thêm phí khởi động phiên mới.
- **Ghi chép chống quên khi compact (`docs/NOW.md`):** compact thay cả hội thoại bằng một bản tóm tắt, nên chi tiết chỉ nằm trong chat (quyết định vừa chốt, lý do bỏ một hướng, bẫy đã gặp) có thể mất. Mọi điều phiên cần nhớ phải nằm trong file:
  - `docs/NOW.md` là sổ tay của việc đang làm, ≤ 40 dòng, gồm: mục tiêu việc, quyết định đã chốt (kèm lý do một dòng), hướng đã thử và bỏ, file đang sửa, bước tiếp theo, bẫy cần nhớ. Ghi gạch đầu dòng ngắn, không chép code hay log.
  - Cập nhật bằng một lần sửa, ngay khi: chốt một quyết định với bạn; xong một lát (test xanh), gộp vào commit của lát; ngữ cảnh **≥ 300k** (trước mốc auto-compact 400k). Muốn compact chủ động thì cập nhật `docs/NOW.md` trước, rồi `/compact`.
  - Sau compact, hook `SessionStart` (matcher `compact`) in lại `docs/NOW.md` vào ngữ cảnh. Dự án khai báo hook này trong `.claude/settings.json` (nằm trong repo nên chạy cả Mac lẫn cloud):
    `{"hooks":{"SessionStart":[{"matcher":"compact","hooks":[{"type":"command","command":"cat \"$CLAUDE_PROJECT_DIR/docs/NOW.md\" 2>/dev/null || true"}]}]}}`
  - Khi bàn giao: chuyển phần còn giá trị của `docs/NOW.md` vào mục bàn giao trong `docs/SESSIONS_LOG.md`, rồi xóa trắng `docs/NOW.md`. Phiên mới bắt đầu với sổ tay trống.
- **Không để output dài vào ngữ cảnh:** output của lệnh nằm lại trong ngữ cảnh và bị gửi lại ở mọi thao tác sau.
  - Test, build, lint: dùng reporter gọn (`--reporter=dot`, `-q`, `--silent`), lọc qua `tail -n 40` hoặc `grep -E "FAIL|Error|✗"`. Chỉ xem log đầy đủ của đúng test đỏ.
  - `gh api` và JSON: lọc bằng `jq` hoặc `--jq`, chỉ lấy trường cần. Không in nguyên JSON.
  - Log, file lớn, `git log`: `grep -n` hoặc `head`/`tail`, đọc file theo khoảng dòng. Không `cat` nguyên file lớn.
  - Output dài mà cần đọc kỹ (log CI, trang docs): giao Haiku đọc và trả tóm tắt ≤ 15 dòng.
- Đang làm dở thì làm nốt lát hiện tại đến điểm ổn định (test xanh) rồi mới bàn giao.
- **Bàn giao gọn (phiên cũ):** ít thao tác nhất có thể. Viết mục bàn giao một lần, gộp `git add`, commit, push vào một lệnh, tạo PR, tạo phiên mới. Không đọc lại file dài, không chạy lại cả bộ test nếu vừa chạy xanh.
- **Nhận gọn (phiên mới):** chỉ đọc mục bàn giao mới nhất (dùng `grep -n` tìm mục rồi đọc đúng đoạn đó), không đọc cả file nhật ký, không đọc lại code chưa cần. Kiểm tra nhanh một lệnh (test của phần sắp sửa), rồi làm tiếp.
- **File bàn giao phải nhỏ:** `docs/SESSIONS_LOG.md` (hoặc tên dự án đang dùng) quá khoảng 100KB thì chuyển các mục cũ sang `docs/archive/SESSIONS_LOG_<năm>.md`, chỉ giữ Mục Lục và khoảng 10 mục gần nhất. Mục Lục cũng chỉ giữ dòng của các mục còn trong file.
  - Một thứ tự duy nhất trong cả file: **mục mới nhất ở trên**. File đang lộn thứ tự thì xếp lại trong lần tách.
  - Tách bằng script theo tiêu đề mục (`## `), chép **nguyên văn** sang file lưu trữ, không viết lại. Máy kiểm: số mục giữ lại + số mục lưu trữ = số mục ban đầu, tổng byte nội dung mục không đổi. Việc khuôn mẫu nên giao Haiku chạy script, Opus chỉ đọc kết quả kiểm.
- **Phần nạp sẵn mọi phiên (khoảng 90k trước khi làm gì) là chỗ giảm token có lợi nhất**, vì nó bị trả ở mọi thao tác của mọi phiên:
  - Ngắt connector/MCP không dùng cho dự án trong môi trường của dự án (xem `/context`, mục MCP tools).
  - `CLAUDE.md` của dự án ≤ 120 dòng (xem ý dưới). Mỗi 1k token bớt ở đây là bớt 1k ở mọi thao tác.
  - Giới hạn tính cả **file mà mọi phiên đều đọc kèm** (dòng `@`, hoặc `CLAUDE.md` dặn "luôn đọc", ví dụ `AGENTS.md`), trừ `.claude/WORKFLOW.md`. `CLAUDE.md` ngắn mà mỗi phiên vẫn đọc kèm một `AGENTS.md` 20KB thì chưa đạt: chuyển phần chỉ cần lúc làm việc cụ thể (luồng điều phối, quy ước đặt tên…) sang `docs/` và nhắc đường dẫn.
- **Giữ prompt cache trúng (giảm token):**
  - `CLAUDE.md` của dự án ngắn (mục tiêu ≤ 120 dòng), chỉ chứa điều cần ở mọi phiên. Không ghi ngày, trạng thái, việc dở vào đó (để vào `docs/SESSIONS_LOG.md`). Hướng dẫn dài nhiều bước để ở file riêng và nhắc đường dẫn **không có `@`** (chỉ đọc khi cần); dòng `@` thì luôn nạp. Ghi chú cho người đọc bọc `<!-- -->` không tốn token.
  - Sửa `CLAUDE.md` giữa phiên không có hiệu lực đến khi `/compact` hoặc mở phiên mới: gom thay đổi quy tắc lại, ghi một lần.
  - Chọn model và effort ngay đầu phiên, không đổi giữa task (đổi model là đọc lại toàn bộ hội thoại không cache). Không bật/tắt MCP hay plugin giữa task.
  - `/compact` ở điểm dừng tự nhiên; đi sai hướng thì `/rewind` thay vì giải thích lại. Kiểm tra bằng `/context` (cái gì chiếm chỗ) và `/usage` (tỉ lệ cache trúng).
- **Bàn giao gồm:** commit và push; thêm mục vào `docs/SESSIONS_LOG.md` (việc dở dang ghi ở "Lưu ý cho AI tiếp theo", kèm dòng `Đo:` do script in ra và `Giao việc: Sonnet N, Haiku M`, xem mục "Góp bài học cho kit"); tạo PR vào `main`; gửi bạn một đoạn prompt ngắn để mở phiên mới. Bàn giao giữa Mac và cloud theo mục "Luồng Mac + cloud".
- **Đặt tên phiên:** `<Dự án> · Opus NN · <chủ đề>` (NN tăng dần).
- **Khi xong phiên** (đã bàn giao, PR đã merge): đổi tên phiên thành `✅ Xong — <tên cũ>`, rồi tự tạo phiên mới `<Dự án> · Opus NN+1 · <chủ đề tiếp theo>` trên môi trường cloud của dự án, kèm prompt bàn giao.
- **Tách phiên khi bàn giao (không đánh thức phiên cũ):** app coi phiên được tạo từ một phiên khác là phiên con, và báo về phiên cha khi phiên con xong lượt; phiên cha bị đánh thức phải đọc lại cả hội thoại dài, rồi có thể đánh thức tiếp phiên cha của nó.
  - Phiên tạo phiên kế tiếp: tách phiên mới ngay sau khi tạo (`detach_session` với id của phiên mới), rồi kết thúc.
  - Phiên nhận bàn giao: ở thao tác đầu tiên xem `get_session` với `self`; còn `parentSessionId` mà `detached` là `false` thì gọi `detach_session` với `self` trước mọi việc khác. Nếu app từ chối hoặc không có công cụ này thì báo bạn một dòng.
  - Phiên mới báo thẳng cho bạn; không nhắn tin, không báo kết quả về phiên đã xong, kể cả khi lời giao việc hay app gợi ý báo về. Cần biết việc cũ thì đọc file bàn giao.
  - Phiên đã xong mà vẫn bị app đánh thức: trả lời một dòng rồi dừng, không đọc thêm, không làm gì.
  - Ngoại lệ: phiên con làm một phần việc mà phiên đang mở đang chờ kết quả thì không tách.
- **Phiên hỏi đáp:** bạn có thể mở phiên riêng chỉ để hỏi. Phiên này không sửa code của việc đang làm. Quyết định rút ra được viết thành đoạn ngắn để bạn chuyển sang phiên đang làm.
- **Chỉ xem phiên của dự án mình:** khi cần đọc phiên khác, chỉ mở phiên có tên bắt đầu bằng tên dự án, trừ khi bạn yêu cầu so sánh với dự án khác.

## Hành động ra ngoài repo
- Tạo trang tài liệu trên claude.ai, gửi tin nhắn, đăng nội dung ra dịch vụ ngoài: chỉ làm khi bạn yêu cầu rõ. Mặc định ghi vào `docs/` trong repo, vì phiên sau chỉ đọc repo.

## Khi bộ kiểm duyệt chặn một lệnh
Phiên chạy ở chế độ tự động (auto mode). Một bộ lọc xét từng hành động và có thể chặn kèm lý do. Đây là cơ chế an toàn, không phải lỗi môi trường. Claude không tìm cách lách, mà làm như sau:
- **`Unsanctioned Communication`** (đưa nội dung ra ngoài khi bạn chưa yêu cầu, ví dụ tạo trang claude.ai): ghi vào `docs/` thay thế. Nếu thật sự cần trang thì hỏi bạn một câu để có lệnh rõ.
- **`Destructive or Unwanted Actions`** (lệnh có thể làm mất dữ liệu, ví dụ `git reset --hard`, `push --force`, xóa file hàng loạt): dùng cách an toàn tương đương (`git merge --ff-only`, `git stash`, tạo nhánh mới). Không có cách an toàn thì dừng và hỏi bạn.
- Báo bạn một dòng: lệnh nào bị chặn, vì sao, đã làm cách nào thay thế.

## Việc Claude không làm được trên GitHub
- Công cụ GitHub của Claude làm được: đọc/ghi code, nhánh, PR, merge, comment. Không làm được: phần **Settings** của repo (Environments, Pages, Secrets, quyền truy cập), xóa repo, đổi cấu hình Vercel/Firebase.
- Khi cần bạn bấm trên giao diện: ghi đúng đường dẫn menu và tên nút theo giao diện hiện tại. Không đoán lựa chọn không có thật; nếu không chắc, nhờ bạn gửi ảnh chụp màn hình trước khi hướng dẫn.
- Dấu ✗ đỏ từ lần chạy cũ (ví dụ GitHub Pages đã bỏ) không ảnh hưởng app nếu các lần chạy CI gần nhất đều xanh. Nói rõ điều này trước, rồi mới hướng dẫn dọn nếu bạn muốn.
- Không lưu khóa API, mật khẩu, thông tin tài khoản vào file hoặc output.

## Dự án kế thừa từ AI khác
- Code và tài liệu có thể do ChatGPT, Gemini, Codex… viết, phong cách không đồng nhất.
- Không tin tài liệu hơn code. Tài liệu mâu thuẫn với code hoặc test thì code và kết quả test là sự thật; báo bạn chỗ lệch và sửa tài liệu nếu liên quan việc đang làm.
- Không refactor diện rộng chỉ để code "giống phong cách Claude". Chỉ đề xuất đổi cấu trúc khi có lợi ích rõ và được bạn đồng ý.

## Plugin dùng chung
- Cả ba plugin dưới đây lấy từ kit `duylequoc1710/my-claude-kit-duyle` (marketplace `my-claude-kit-duyle`, ví dụ `claude plugin install ponytail@my-claude-kit-duyle`). Không clone repo gốc của plugin vào dự án. Với ponytail và ui-ux-pro-max, kit tự mở PR khi repo gốc có bản mới; bạn merge PR đó thì các phiên sau dùng bản mới.
- **ponytail:** chọn lời giải nhỏ nhất chạy đúng, luôn kèm test cho logic có rẽ nhánh, tiền, bảo mật. Dùng `/ponytail-review` khi review diff.
- **graphify:** dùng khi cần hiểu luồng xuyên nhiều module. Kết quả `graphify-out/` được commit để phiên sau dùng lại.
- **ui-ux-pro-max:** dùng cho mọi việc giao diện.
- Trên Mac cài bằng `/plugin install`; trên cloud, setup script chép skill từ repo kit (mục "Chuẩn bị cloud cho một dự án").
- Dự án nào không cần plugin nào thì ghi rõ trong `CLAUDE.md` của dự án.
- **Không cài `context-mode` và `claude-mem`** (đánh giá 2026-12-07). claude-mem chạy thêm một agent ghi chép bằng gói của bạn, lưu trí nhớ trên một máy (không theo sang cloud, trái quy tắc bàn giao qua Git) và bật telemetry sẵn. context-mode chặn đọc file từ 16 KB, làm Opus tốn thêm lượt; nó cần Node 24.15 trở lên mà cloud không có; phần lợi chính đã có ở ý "Không để output dài vào ngữ cảnh". Muốn thử lại thì thử trên Mac một dự án và so `/usage` trước và sau.

## Kiểm tra dự án theo kit (đầu mỗi phiên, tự làm)
- Thao tác rẻ, chỉ đọc một dòng: so dòng "Phiên bản" ở đầu `.claude/WORKFLOW.md` của dự án với `workflow/WORKFLOW.md` trên `main` của kit. Trên cloud, repo kit đã gắn vào môi trường (`git -C <thư mục kit> fetch` rồi `git show origin/main:workflow/WORKFLOW.md | sed -n 3p`); trên Mac dùng `gh api` đọc file trên `main` của kit.
- Dự án cũ hơn kit: báo bạn một dòng ("WORKFLOW dự án đang 1.x, kit đã 1.y: <thay đổi chính>, nói 'đồng bộ quy tắc từ kit' để cập nhật"). Không tự đồng bộ giữa việc đang làm.
- Dự án chưa có `.claude/WORKFLOW.md` (dự án mới hoặc dự án cũ chưa áp dụng): đề xuất áp dụng kit ngay đầu phiên, theo mục "Dựng hoặc sửa `CLAUDE.md`".
- **File kit cần có trong repo dự án:** `.claude/WORKFLOW.md`, `.claude/settings.json` (hook in lại sổ tay sau compact), `.claude/kit_metrics.py` (chép từ `scripts/` của kit), `docs/NOW.md`, `docs/metrics/sessions.csv`. Dự án có quy tắc hoặc test giới hạn file ở thư mục gốc hay `.claude/` thì cho phép đúng các file này, không nới rộng hơn. `.claude/settings.json` đã có thì gộp thêm hook, không ghi đè.
- Khi đồng bộ hoặc áp dụng, rà luôn mục "Khác WORKFLOW" của `CLAUDE.md` dự án: chỗ lệch nào làm mất tác dụng một quy tắc mới của kit (ví dụ dòng chọn model khiến không giao việc) thì đưa vào bảng phân tích để bạn quyết.

## MCP theo dự án
Mỗi MCP server đang kết nối đều có mặt trong mọi phiên nhìn thấy nó. Claude Code tự hoãn nạp chi tiết công cụ khi có nhiều (chỉ nạp tên, xem dòng "deferred" trong `/context`), nên chi phí nhỏ, nhưng không bằng 0 và làm danh sách công cụ rối hơn. Mục tiêu: mỗi nơi chỉ thấy đúng MCP nó cần, không phải bật tắt mỗi lần.
- **`CLAUDE.md` của dự án có dòng "MCP cần dùng"** (ví dụ `tradingview-mcp`), hoặc ghi "không dùng MCP riêng".
- **MCP riêng của một dự án không bật cho cả máy.** Trên Mac đăng ký ở phạm vi `local` bằng `claude mcp add --scope local …`, chạy trong thư mục dự án; cấu hình nằm trong `~/.claude.json` của máy, gắn với đúng thư mục đó, không vào repo. Chỉ dùng file `.mcp.json` trong repo khi cấu hình không chứa đường dẫn máy, khóa hay thông tin riêng.
- **Claude chat (app) giữ cài đặt riêng** (Desktop extension, connector). Không cần tắt ở đó vì lý do của Claude Code.
- **Đầu phiên:** thấy MCP không có trong danh sách của dự án (trong `/mcp` hay danh sách công cụ), Claude báo một dòng để bạn tắt cho dự án đó trong `/mcp` (app nhớ theo từng dự án). Không tự sửa cấu hình MCP ngoài thư mục dự án khi bạn chưa đồng ý.
- **Phiên cloud** chỉ thấy connector của claude.ai và MCP khai báo trong repo; MCP chạy trên Mac (ví dụ cần cổng trên máy) không dùng được ở cloud. Connector claude.ai không dùng cho dự án thì ngắt trong môi trường cloud của dự án.

## Góp bài học cho kit
Kit tự học từ các dự án: mục tiêu là giảm token và tăng hiệu quả cho PO không chuyên kỹ thuật, và sau này dựng thành case study (xem `learning/` trong kit).
- **Đo bằng máy, không tự khai.** Lúc bàn giao, chạy `python3 .claude/kit_metrics.py session --project <Dự án> --out docs/metrics/sessions.csv`. Script đọc transcript của phiên, ghi một dòng số (token, ngữ cảnh khởi động và đỉnh, compact, cache, phút làm, nhánh), rồi in dòng `Đo:` để chép vào mục bàn giao. Không chạy được thì ghi `Đo: ?` kèm lý do, không ước lượng.
- **Tiêu đề PR hoặc commit gộp bắt đầu bằng `feat:` hoặc `fix:`** (tiếng Việt sau dấu hai chấm), để máy đếm được việc mới, việc sửa và việc làm lại.
- **Gặp điều đáng học về cách làm** (không phải nghiệp vụ dự án): tốn token bất thường, quy tắc kit vướng hay không hợp, mẹo làm nhanh hơn, bạn hiểu nhầm một báo cáo. Khi đó ghi một mục vào `docs/KIT_FEEDBACK.md` của dự án (không nạp bằng `@`): ngày · hiện tượng (có số) · nguyên nhân đoán · đề xuất cho kit. Mỗi mục 2–4 dòng, ghi ngay lúc gặp, không chờ cuối phiên.
- Khi đồng bộ quy tắc từ kit, mục chưa chuyển trong `KIT_FEEDBACK.md` được đưa vào bảng phân tích để bạn quyết có đưa vào kit không. Đưa xong thì đánh dấu `→ kit L..`.
- **"Rút kinh nghiệm cho kit"** (nói trong phiên của kit): Claude đọc `KIT_FEEDBACK.md` và dòng `Đo:` của các dự án (`add_repo` quyền đọc), cập nhật `learning/`, rồi đề xuất sửa WORKFLOW.

## Đồng bộ và so sánh quy tắc (khi bạn yêu cầu)
- **"Đồng bộ quy tắc từ kit":** Claude mở `duylequoc1710/my-claude-kit-duyle` bằng `add_repo` (quyền đọc), **luôn lấy bản trên nhánh `main` của kit trên GitHub** (bản kit có sẵn trong máy cloud hay trên Mac có thể đã cũ: `git fetch` rồi đọc `origin/main`), so `.claude/WORKFLOW.md` của dự án với `workflow/WORKFLOW.md` trong kit, báo bạn chỗ khác bằng ngôn ngữ nghiệp vụ, chép bản mới vào dự án, rồi tạo PR.
- **"So sánh quy tắc với dự án X":** Claude mở repo dự án X bằng `add_repo` (quyền đọc), đối chiếu `CLAUDE.md` và `.claude/WORKFLOW.md` hai bên, trả về bảng: giống nhau / khác nhau / đề xuất thống nhất theo bên nào. Chỉ báo cáo, không sửa gì khi bạn chưa đồng ý.
- **"Đổi quy tắc chung":** Claude sửa `workflow/WORKFLOW.md` trong kit trước (tăng số phiên bản ở đầu file, ghi vào `workflow/CHANGELOG.md`), tạo PR cho kit, rồi mới đồng bộ sang từng dự án.
- Repo không mở được bằng `add_repo` thì báo bạn cấp quyền GitHub cho repo đó, không đoán nội dung.
