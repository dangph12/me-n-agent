# Manage Engine + Agent

## Vai trò, phân quyền & kiểm toán

### **Quản trị các nhóm vai trò cốt lõi**
- Phân tách quyền thao tác cho Requester, Technician (L1/L2/L3), Team Lead & Approver
- Cấp quyền quản trị riêng cho Service Owner, Knowledge Manager & Admin
- Tự động ẩn tab, trường nội bộ & thao tác ngoài phạm vi vai trò

### **Tài khoản dịch vụ AI & phạm vi quyền**
- Chạy mỗi luồng AI bằng tài khoản dịch vụ & khóa xác thực riêng
- Cấm dùng chung tài khoản Admin hoặc Technician cho luồng AI
- Giới hạn quyền tối thiểu (cấm xóa ticket, cấm tự đóng nhóm nhạy cảm)
- Thu hồi token / khóa quyền AI có hiệu lực tức thì & ghi Audit Log

### **Phân vùng đa đơn vị & cô lập dữ liệu**
- Đồng bộ phòng ban, chức danh & cấp quản lý từ AD / Entra ID
- Cô lập hàng đợi, biểu mẫu, lịch SLA, báo cáo & KB theo từng đơn vị
- Phân vùng chỉ mục tìm kiếm & vector AI để chặn lẫn ngữ cảnh giữa các đơn vị

### Hồ sơ kỹ năng, ca trực & ủy quyền vắng mặt
- Gắn chi nhánh, subcategory, bậc L1/L2/L3, ca trực & trần tải cho Technician
- Bật chế độ vắng mặt (Out-of-Office) & chọn người nhận ủy quyền
- Tự động chuyển quyền duyệt lên quản lý trực tiếp nếu chưa cấu hình ủy quyền
- Tự động loại người đang vắng mặt khỏi danh sách gán ticket & chờ duyệt

### Nhật ký audit bất biến & ẩn danh dữ liệu
- Ghi Audit Log bất biến (append-only) kèm tác nhân, giá trị cũ/mới & thời điểm
- Ẩn danh thông tin cá nhân theo yêu cầu tuân thủ mà không làm vỡ Audit Log
- Giữ nguyên độ chính xác của thống kê SLA lịch sử sau khi ẩn danh

## Danh mục, form động & quy trình

### **Quản trị cây category & subcategory**
- Tổ chức danh mục 3 cấp (Category > Subcategory > Item) kèm triệu chứng mẫu
- Gắn mặc định loại quy trình, mức SLA, biểu mẫu & nhóm kỹ thuật cho từng subcategory
- Chỉ tắt hiệu lực thay vì xóa cứng để bảo toàn lịch sử ticket
- Tự động chặn chọn toàn bộ cấp con khi tắt hiệu lực cấp cha

### **Cấu hình form động theo loại yêu cầu**
- Cấu hình trường tùy biến (Custom Fields) tự hiện khi xác định được subcategory
- Kiểm tra định dạng dữ liệu & giá trị danh mục tham chiếu
- Phân quyền trường chỉ nội bộ IT mới được xem hoặc chỉnh sửa

### Thiết lập vòng đời trạng thái & pre-save check
- Tách riêng ma trận trạng thái của Incident & Service Request
- Chặn mọi bước nhảy trạng thái trái quy trình (kể cả Cancelled & đóng gộp)
- Kiểm tra điều kiện bắt buộc ở tầng backend (Pre-save Checks) cho UI, API & luồng tự động

### Cấu hình chuỗi phê duyệt động
- Hỗ trợ duyệt nối tiếp, song song, đồng thuận 100% hoặc duyệt theo người đầu tiên
- Chặn người gửi tự phê duyệt yêu cầu của chính mình
- Bắt buộc nhập lý do khi từ chối hoặc yêu cầu bổ sung thông tin

## Tiếp nhận đa kênh & điều phối thông báo

### **Self-service portal**
- Nhập mô tả tự nhiên để nhận gợi ý bài KB tức thì khi AI đang bật
- Tự động bật lại trường chọn danh mục bắt buộc khi tắt AI
- Hiển thị cảnh báo sự cố diện rộng đầu trang để hạn chế gửi trùng
- Xem ticket của mình / được chia sẻ & tự hủy trước khi tiếp nhận hoặc chạy công cụ

### **Tiếp nhận & ghép luồng email 2 chiều**
- Ghép luồng trả lời vào đúng ticket qua mã ticket, Message-ID & In-Reply-To
- Tự nhận diện email cảm ơn / xác nhận để không mở lại ticket đang Resolved
- Tự động mở lại ticket Resolved nếu báo lỗi tái diễn (hoặc khi AI đang tắt)
- Tạo ticket mới kèm liên kết gốc khi trả lời vào ticket Closed & gợi ý tách email gộp việc

### Lọc thư tự động & kiểm soát đính kèm
- Tự động bỏ qua thư auto-submitted, out-of-office & thư báo lỗi trả về
- Chặn tệp đính kèm vượt dung lượng hoặc thuộc định dạng thực thi nguy hiểm
- Lọc thư rác tự động trước khi khởi tạo ticket

### Tương tác qua chatops & cảnh báo giám sát
- Gửi yêu cầu, hỏi đáp & phê duyệt ngay trên MS Teams / Web Chat
- Chuyển khung chat sang biểu mẫu chọn danh mục khi tắt AI
- Gắn nguyên vẹn lịch sử chat & dữ liệu đã thu thập khi bàn giao Technician
- Nhận cảnh báo Monitoring qua webhook HMAC, tự gom trùng & cập nhật khi phục hồi

### Điều phối thông báo đa kênh & chống bão
- Quản lý mẫu thông báo thống nhất cho Email, Portal & ChatOps
- Tách bạch tuyệt đối ghi chú nội bộ (Internal Note) với phản hồi gửi người dùng
- Gom nhóm & hãm tốc độ gửi thông báo (Throttling) khi cập nhật hàng loạt / sự cố lớn

## Tự động phân loại & xử lý bằng Agent

### **Tự động đọc ticket, phát hiện trùng & gán subcategory**
- Đọc tiêu đề, mô tả, tệp đính kèm & lịch sử để phát hiện ticket trùng và gợi ý gộp
- Gán tạm nhóm khả dĩ nhất & hiện tối đa 5 gợi ý cho Technician chốt nếu dưới ngưỡng

### Hiệu chỉnh danh mục & khóa ghi đè thủ công
- Tự chuẩn hóa lại subcategory khi bật lại AI hoặc chọn sai catalog trước phê duyệt
- Chỉ hiển thị gợi ý cho Approver / Technician nếu ticket đã vào luồng phê duyệt
- Khóa chặn AI tự động ghi đè sau khi Technician hoặc Team Lead đã sửa tay

### **Cấu hình Agent (Agent Studio)**
- Cấu hình từng Agent theo đơn vị / phạm vi nghiệp vụ (Instructions, chế độ Copilot hoặc Auto & ngưỡng tin cậy theo subcategory)
- Gắn điểm kích hoạt (Triggers: ticket mới, đổi trạng thái, email, chat, webhook, lịch định kỳ) & nguồn tri thức (Knowledge / RAG) lọc quyền trước
- Quản lý danh sách công cụ (Tools / Actions) & tầng Connector tích hợp ngoài (AD/Entra ID, Jira, ERP/DMS, HR) được phép gọi
- Định nghĩa kịch bản có cấu trúc (Topics dạng JSON) cho quy trình bắt buộc & sẵn sàng gắn giao diện Visual Canvas ở giai đoạn mở rộng
- Chỉ kích hoạt tự xử lý khi đã gán chắc chắn subcategory & đạt ngưỡng tin cậy, còn lại chuyển gán Technician

### **Tự động thu thập thông tin & thực thi công cụ**
- Kết hợp điều phối linh hoạt (Generative Orchestration trên Knowledge + Tools) với kịch bản cứng (Topics) cho các quy trình bắt buộc
- Tự động nhắn hỏi người dùng bổ sung thông tin còn thiếu
- Tra cứu tri thức / dữ liệu xác minh & gọi công cụ khắc phục trong danh sách cho phép
- Kiểm tra điều kiện hợp lệ trước khi chạy lệnh & xác minh kết quả trước khi Resolved

### **Rào chắn hành động, bảo vệ PII & chống prompt injection**
- Cưỡng chế cứng ở tầng API 3 mức cho mọi Tool/Connector: Tự động chạy, Bắt buộc chờ phê duyệt và Cấm thực thi (kèm idempotency key chống chạy trùng)
- Tách biệt LLM (hiểu, phân loại, soạn nháp) với code luật cứng (quyền, SLA, đổi trạng thái)
- Đóng khung nội dung ticket/email/đính kèm làm dữ liệu không tin cậy để chống Prompt Injection
- Che thông tin nhạy cảm (PII, mật khẩu, khóa bí mật) & áp trần ngân sách token

### Chạy thử, theo dõi trace & xuất bản Agent
- Chạy mô phỏng (Test Pane) trên ticket mẫu để kiểm tra phân loại, tra cứu KB & gọi công cụ trước khi xuất bản
- Xem nhật ký thực thi từng bước (Activity Trace: nguồn KB đã trích, tool đã gọi, đầu vào/ra, trạng thái) & chạy lại lượt lỗi
- Quản lý phiên bản cấu hình Agent (Draft → Published), khôi phục phiên bản cũ & mở rộng phối hợp đa Agent

### Ngắt khẩn cấp kill switch & chế độ dự phòng
- Bật Kill Switch tức thì theo 3 cấp: Từng công cụ / Từng Agent hoặc luồng / Toàn bộ AI
- Tự động chuyển dự phòng (Fallback) giữa Cloud LLM và mô hình nội bộ khi lỗi kết nối
- Bật biểu mẫu bắt buộc trên Portal/Chat & đưa email về hàng đợi Team Lead khi tắt AI

## Tự động gán technician & bàn giao

### **Chuyển giao từ luồng AI kèm chẩn đoán & bản nháp**
- Tự dừng AI & kích hoạt gán Technician khi ngoài phạm vi, tin cậy thấp hoặc công cụ lỗi
- Đính kèm Internal Note gồm lý do chuyển, tóm tắt ngữ cảnh, bước đã kiểm tra & gợi ý KB
- Cung cấp bản nháp câu trả lời để Technician chỉnh sửa & tóm tắt hội thoại dài
- Tự động ẩn các tiện ích trợ giúp AI khi tầng AI đang tắt hoặc gặp sự cố

### **Chấm điểm & tự động gán đích danh technician**
- Gán thẳng tới cá nhân Technician phù hợp thay vì bỏ trống ở hàng đợi nhóm
- Chấm điểm theo kỹ năng, bậc L1/L2/L3, chi nhánh/vị trí, ca trực & tải thực tế
- Chạy tự động ngay khi phân loại xong hoặc khi nhận bàn giao từ luồng AI

### Dự phòng chống trôi ticket & trần tái phân công
- Gán về Team Lead hoặc người trực dự phòng kèm cảnh báo nếu không có ai phù hợp
- Tự chuyển người kế tiếp nếu Technician chưa tiếp nhận trước ngưỡng hoặc nghỉ đột xuất

### Nhận việc thủ công & chống đụng độ thao tác
- Cho phép Technician chủ động nhận ticket từ hàng đợi nhóm & khóa không cho gán lại
- Cảnh báo thời gian thực khi nhiều người hoặc tiến trình AI cùng thao tác một ticket
- Dùng khóa phiên bản (Optimistic Locking) tránh ghi đè & cho phép dừng phiên AI bất cứ lúc nào

## Xử lý sự cố & yêu cầu dịch vụ

### **Màn hình làm việc hằng ngày của technician**
- Danh sách hàng đợi kèm lọc nhanh theo trạng thái, hạn SLA, priority, nhóm & cá nhân
- Tách riêng tab phản hồi công khai & ghi chú nội bộ (Internal Note)
- Ghi nhận thời gian xử lý (Worklog), liên kết ticket & bắt buộc lý do khi chuyển giao
- Gộp ticket trùng về ticket gốc để tính SLA & tự gửi mã ticket gốc cho người gửi

### **Tiếp nhận & tính mức ưu tiên incident**
- Áp dụng vòng đời khôi phục nhanh & tự tính Priority theo ma trận Impact × Urgency
- Tự động cộng ưu tiên cho người dùng VIP hoặc dịch vụ trọng yếu
- Cho phép nâng Priority trực tiếp khi phạm vi ảnh hưởng lớn hơn
- Bắt buộc Team Lead / Service Manager duyệt & ghi Audit Log khi hạ Priority

### Gom nhóm & đồng bộ major incident
- Gom nhiều ticket báo lỗi cùng hiện tượng vào Major Incident gốc theo quan hệ Cha – Con
- Tự động đồng bộ cập nhật tiến độ công khai từ ticket cha xuống toàn bộ ticket con
- Tự kế thừa mã kết quả & nội dung giải quyết từ ticket cha khi chuyển sang Resolved

### Khởi tạo & phân rã task cho service request
- Phân quyền hiển thị Service Catalog theo phòng ban, vị trí & chi nhánh
- Kích hoạt quy trình phê duyệt trước khi thực thi cấp phát dịch vụ
- Tách Service Request thành nhiều task con chạy song song hoặc tuần tự
- Chặn chuyển ticket cha sang Resolved khi còn task con bắt buộc chưa hoàn thành

### Phản hồi kết quả & mở lại ticket 1 chạm
- Gửi thông báo giải quyết kèm hướng dẫn kiểm tra về đúng kênh ban đầu
- Đính kèm nút 1 chạm để người dùng xác nhận đã xong hoặc báo chưa khắc phục
- Ưu tiên gán lại Technician vừa xử lý khi mở lại (hoặc gán mới nếu trước đó AI xử lý)

## SLA, OLA & lịch vận hành

### Thiết lập lịch làm việc, ngày lễ & múi giờ
- Cấu hình giờ hành chính, ca trực 24×7 & danh mục ngày lễ riêng theo từng đơn vị
- Tự động quy đổi thống nhất thời hạn cam kết giữa các múi giờ khác nhau

### **Tính thời hạn response SLA, resolution SLA & OLA**
- Theo dõi tách biệt hạn phản hồi đầu tiên (First Response) & hạn khắc phục (Resolution)
- Đo riêng cam kết OLA nội bộ cho từng nhóm kỹ thuật hoặc từng task con

### **Tạm dừng & tính lại đồng hồ SLA**
- Tự tạm dừng SLA khi chờ thông tin người dùng, chờ phê duyệt hoặc chờ bên thứ ba

### Cảnh báo sớm, leo thang & quét lịch tự động
- Gửi cảnh báo tự động theo mốc tiêu thụ SLA (75%, 90%, 100%) tới Technician & Team Lead
- Leo thang đa cấp lên Service Manager khi ticket quá hạn
- Chạy bộ lập lịch ngầm bền vững để quét SLA, chống chạy trùng & tự chạy bù sau bảo trì

## Tri thức KB & truy xuất RAG

### **Soạn thảo, duyệt & quản lý phiên bản KB**
- Quản lý vòng đời bài viết (Draft > Review > Published > Retired) kèm lịch sử phiên bản
- Hỗ trợ tệp đính kèm, đa ngôn ngữ & ngày hết hạn rà soát định kỳ
- Khôi phục nhanh về phiên bản cũ khi phát hiện bản sửa mới có sai sót kỹ thuật

### **Phân quyền xem bài viết theo đối tượng**
- Phân tách cứng giữa bài hướng dẫn End-User & kịch bản kỹ thuật nội bộ IT
- Lọc quyền đọc theo vai trò, phòng ban & đơn vị trên cả giao diện tìm kiếm lẫn AI

### Tìm kiếm lai từ khóa & ngữ nghĩa
- Kết hợp tìm chính xác theo mã lỗi, tên máy chủ, mã ticket với tìm kiếm ngữ nghĩa
- Đồng bộ nhất quán chỉ mục từ khóa & chỉ mục vector ngay khi cập nhật bài viết

### **Truy xuất RAG lọc quyền trước & trích dẫn nguồn**
- Lọc trước theo đơn vị, vai trò & trạng thái Published trước khi đưa vào LLM
- Chỉ trích dẫn bài KB công khai cho End-User để tránh lộ tài liệu nội bộ / dữ liệu cá nhân
- Gỡ ngay khỏi nguồn truy xuất AI các bài viết vừa chuyển Retired, hết hạn hoặc thu hẹp quyền

### Đóng gói giải pháp từ ticket thành bài nháp KB
- Gợi ý trích xuất vấn đề & cách khắc phục từ ticket thành công thành bài KB nháp (Draft)
- Bắt buộc Knowledge Manager rà soát thông tin nhạy cảm & duyệt Published trước khi dùng

## Báo cáo, phân tích & CSAT

### **Theo dõi dashboard KPI vận hành dịch vụ**
- Theo dõi thời gian thực các chỉ số MTTR, FCR, tỷ lệ đạt SLA, tồn đọng & tải Technician
- Loại trừ ticket đóng do gộp trùng hoặc người dùng tự hủy khỏi mẫu số SLA & MTTR
- Lọc số liệu theo thời gian, đơn vị, nhóm, danh mục trong phạm vi quyền được cấp

### **Đo lường độ chính xác phân loại, gán người & hiệu quả AI**
- Lưu vết phiên chạy AI & đối chiếu chênh lệch giữa gợi ý AI với kết quả thực tế
- Thống kê tỷ lệ tự gán đúng subcategory & gán đúng Technician ngay lần đầu
- Đo tỷ lệ AI tự giải quyết không mở lại, chi phí token trung bình & số lần chạm rào chắn

### Khảo sát CSAT & lập lịch gửi báo cáo định kỳ
- Gửi khảo sát CSAT sau giải quyết có kiểm soát tần suất & cảnh báo Team Lead khi điểm thấp
- Lập lịch tự động xuất và gửi báo cáo định kỳ (CSV / PDF) qua email theo bộ lọc đã lưu
