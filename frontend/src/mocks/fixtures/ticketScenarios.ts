import type { TicketPriority, TicketType } from "@/types/ticket";

export interface TicketScenario {
  title: string;
  description: string;
  type: TicketType;
  categoryId: string;
  subcategory: string;
  priority: TicketPriority;
  errorCode?: string;
  /** The description carries a VIN, a dealer code or both, for the intake agent to extract. */
  mentions?: ("vin" | "dealer")[];
  tags: string[];
}

export const ticketScenarios: TicketScenario[] = [
  {
    title: "Không đăng nhập được hệ thống NewDMS",
    description:
      "Từ sáng nay tôi nhập đúng tài khoản nhưng NewDMS báo lỗi DMS-401 và quay lại trang đăng nhập. Đã thử hai trình duyệt khác nhau.",
    type: "incident",
    categoryId: "CAT-DMS",
    subcategory: "Đăng nhập",
    priority: "P2",
    errorCode: "DMS-401",
    mentions: ["dealer"],
    tags: ["newdms", "đăng nhập"],
  },
  {
    title: "Yêu cầu cấp quyền truy cập SAP",
    description:
      "Nhờ IT cấp quyền xem báo cáo công nợ trên SAP cho nhân sự mới của phòng. Quản lý trực tiếp đã đồng ý qua email.",
    type: "service_request",
    categoryId: "CAT-SAP",
    subcategory: "Phân quyền",
    priority: "P3",
    tags: ["sap", "phân quyền"],
  },
  {
    title: "Không nhận được mã OTP",
    description:
      "Tôi đăng nhập cổng nội bộ nhưng không nhận được mã OTP qua điện thoại. Đã bấm gửi lại ba lần và chờ mười phút.",
    type: "incident",
    categoryId: "CAT-ACC",
    subcategory: "Mã OTP",
    priority: "P2",
    tags: ["otp"],
  },
  {
    title: "Yêu cầu reset mật khẩu Active Directory",
    description:
      "Tôi quên mật khẩu máy tính sau kỳ nghỉ và tài khoản đã bị khóa tạm. Nhờ hỗ trợ đặt lại mật khẩu Active Directory.",
    type: "service_request",
    categoryId: "CAT-ACC",
    subcategory: "Mật khẩu Active Directory",
    priority: "P3",
    tags: ["mật khẩu"],
  },
  {
    title: "Yêu cầu cấp License Power BI",
    description:
      "Bộ phận cần thêm hai license Power BI Pro để làm báo cáo bán hàng hằng tuần cho ban quản lý.",
    type: "service_request",
    categoryId: "CAT-LIC",
    subcategory: "Power BI",
    priority: "P4",
    tags: ["power bi", "bản quyền"],
  },
  {
    title: "Không đồng bộ được dữ liệu bảo hành",
    description:
      "Hồ sơ bảo hành tạo từ hôm qua chưa xuất hiện trên NewDMS. Hệ thống hiện mã lỗi SYNC-503 khi bấm đồng bộ lại.",
    type: "incident",
    categoryId: "CAT-DMS",
    subcategory: "Bảo hành",
    priority: "P2",
    errorCode: "SYNC-503",
    mentions: ["vin", "dealer"],
    tags: ["bảo hành", "đồng bộ"],
  },
  {
    title: "Lỗi tra cứu thông tin xe theo VIN",
    description:
      "Khách đang chờ tại xưởng nhưng tra cứu VIN trên NewDMS trả về kết quả trống. Mã lỗi hiển thị là VIN-404.",
    type: "incident",
    categoryId: "CAT-DMS",
    subcategory: "Tra cứu xe",
    priority: "P2",
    errorCode: "VIN-404",
    mentions: ["vin", "dealer"],
    tags: ["vin", "newdms"],
  },
  {
    title: "Yêu cầu tăng dung lượng Mailbox",
    description:
      "Hộp thư Outlook của tôi báo đầy, không gửi được email có đính kèm. Nhờ tăng dung lượng mailbox.",
    type: "service_request",
    categoryId: "CAT-M365",
    subcategory: "Mailbox",
    priority: "P3",
    tags: ["mailbox"],
  },
  {
    title: "Lỗi kết nối Microsoft Teams",
    description:
      "Teams liên tục báo mất kết nối khi họp, mã lỗi TMS-80090016. Các ứng dụng khác vẫn dùng bình thường.",
    type: "incident",
    categoryId: "CAT-M365",
    subcategory: "Teams",
    priority: "P3",
    errorCode: "TMS-80090016",
    tags: ["teams"],
  },
  {
    title: "Không tạo được yêu cầu thanh toán trên SAP",
    description:
      "Khi lưu đề nghị thanh toán, SAP báo lỗi SAP-F5201 và không sinh số chứng từ. Hạn thanh toán cho nhà cung cấp là chiều nay.",
    type: "incident",
    categoryId: "CAT-SAP",
    subcategory: "Thanh toán",
    priority: "P1",
    errorCode: "SAP-F5201",
    tags: ["sap", "thanh toán"],
  },
  {
    title: "Yêu cầu cấp quyền OneDrive",
    description:
      "Nhờ cấp quyền chỉnh sửa thư mục OneDrive dùng chung của dự án cho ba thành viên mới.",
    type: "service_request",
    categoryId: "CAT-M365",
    subcategory: "OneDrive",
    priority: "P4",
    tags: ["onedrive", "phân quyền"],
  },
  {
    title: "Lỗi đồng bộ dữ liệu đại lý",
    description:
      "Số liệu tồn kho của đại lý trên NewDMS lệch so với thực tế từ hai ngày nay. Hệ thống ghi nhận lỗi SYNC-409.",
    type: "incident",
    categoryId: "CAT-DMS",
    subcategory: "Đồng bộ dữ liệu",
    priority: "P2",
    errorCode: "SYNC-409",
    mentions: ["dealer"],
    tags: ["đồng bộ", "đại lý"],
  },
  {
    title: "Không kết nối được VPN khi làm việc từ xa",
    description:
      "VPN báo chứng chỉ hết hạn, mã lỗi VPN-691. Tôi đang đi công tác nên không vào được các hệ thống nội bộ.",
    type: "incident",
    categoryId: "CAT-NET",
    subcategory: "VPN",
    priority: "P2",
    errorCode: "VPN-691",
    tags: ["vpn"],
  },
  {
    title: "Wi-Fi chi nhánh chập chờn vào buổi sáng",
    description:
      "Wi-Fi khu vực tiếp khách chập chờn từ 8 giờ đến 10 giờ. Nhân viên không tra cứu được thông tin cho khách.",
    type: "incident",
    categoryId: "CAT-NET",
    subcategory: "Wi-Fi",
    priority: "P2",
    tags: ["wi-fi", "chi nhánh"],
  },
  {
    title: "Máy in phòng kế toán không nhận lệnh in",
    description:
      "Máy in dùng chung báo offline trên mọi máy tính trong phòng dù vẫn bật nguồn. Phòng cần in chứng từ cuối tháng.",
    type: "incident",
    categoryId: "CAT-DEV",
    subcategory: "Máy in",
    priority: "P3",
    tags: ["máy in"],
  },
  {
    title: "Yêu cầu cấp laptop cho nhân viên mới",
    description:
      "Nhân viên mới bắt đầu làm việc từ thứ Hai tuần sau. Nhờ chuẩn bị laptop có sẵn bộ phần mềm văn phòng.",
    type: "service_request",
    categoryId: "CAT-DEV",
    subcategory: "Laptop",
    priority: "P3",
    tags: ["laptop", "nhân viên mới"],
  },
  {
    title: "Website đại lý không hiển thị bảng giá",
    description:
      "Trang báo giá trên website đại lý chỉ hiện khung trắng, mã lỗi WEB-500. Khách hàng đã phản ánh qua điện thoại.",
    type: "incident",
    categoryId: "CAT-WEB",
    subcategory: "Website đại lý",
    priority: "P1",
    errorCode: "WEB-500",
    mentions: ["dealer"],
    tags: ["website"],
  },
  {
    title: "Ứng dụng di động thoát đột ngột khi chụp ảnh xe",
    description:
      "Ứng dụng tự thoát khi kỹ thuật viên xưởng chụp ảnh nghiệm thu, mã lỗi APP-1102. Lỗi gặp trên cả hai điện thoại.",
    type: "incident",
    categoryId: "CAT-WEB",
    subcategory: "Ứng dụng di động",
    priority: "P3",
    errorCode: "APP-1102",
    mentions: ["vin"],
    tags: ["ứng dụng"],
  },
];
