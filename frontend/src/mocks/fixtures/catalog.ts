import type { Category } from "@/types/common";

export interface CategoryKnowledge extends Category {
  /** Words, without Vietnamese marks, that point the simulated classifier at this category. */
  keywords: string[];
  causes: string[];
  solution: string[];
}

export const categoryKnowledge: CategoryKnowledge[] = [
  {
    id: "CAT-DMS",
    name: "NewDMS",
    subcategories: ["Đăng nhập", "Đồng bộ dữ liệu", "Tra cứu xe", "Bảo hành"],
    defaultGroupId: "GR-DMS",
    keywords: ["newdms", "dms", "vin", "bao hanh", "dai ly", "tra cuu", "lenh sua chua"],
    causes: [
      "Tác vụ đồng bộ giữa NewDMS và kho dữ liệu trung tâm bị dừng giữa chừng.",
      "Mã đại lý của tài khoản chưa khớp với đơn vị trên hồ sơ xe.",
    ],
    solution: [
      "Kiểm tra trạng thái tác vụ đồng bộ gần nhất trên NewDMS.",
      "Đối chiếu mã đại lý và số VIN với hồ sơ xe.",
      "Chạy lại đồng bộ cho đúng mã đại lý, sau đó nhờ người yêu cầu tra cứu lại.",
    ],
  },
  {
    id: "CAT-SAP",
    name: "SAP",
    subcategories: ["Phân quyền", "Thanh toán", "Chứng từ"],
    defaultGroupId: "GR-SAP",
    keywords: ["sap", "chung tu", "thanh toan", "t-code", "tcode", "de nghi", "ke toan"],
    causes: [
      "Vai trò SAP của người dùng thiếu đối tượng phân quyền cho nghiệp vụ này.",
      "Kỳ kế toán đang khóa nên hệ thống chặn tạo chứng từ mới.",
    ],
    solution: [
      "Xem lỗi phân quyền gần nhất của người dùng bằng SU53.",
      "Đối chiếu vai trò hiện có với vai trò chuẩn của phòng ban.",
      "Bổ sung vai trò còn thiếu sau khi quản lý phê duyệt.",
    ],
  },
  {
    id: "CAT-ACC",
    name: "Tài khoản & truy cập",
    subcategories: ["Mật khẩu Active Directory", "Mã OTP", "Khóa tài khoản"],
    defaultGroupId: "GR-IAM",
    keywords: ["mat khau", "otp", "active directory", "khoa tai khoan", "reset", "xac thuc"],
    causes: [
      "Tài khoản bị khóa tạm do nhập sai mật khẩu nhiều lần.",
      "Số điện thoại nhận OTP trên hồ sơ đã cũ.",
    ],
    solution: [
      "Xác minh danh tính người yêu cầu theo quy trình.",
      "Mở khóa tài khoản và gửi liên kết đặt lại mật khẩu.",
      "Kiểm tra phương thức nhận OTP và cập nhật nếu đã thay đổi.",
    ],
  },
  {
    id: "CAT-M365",
    name: "Microsoft 365",
    subcategories: ["Mailbox", "Teams", "OneDrive"],
    defaultGroupId: "GR-M365",
    keywords: ["teams", "mailbox", "outlook", "onedrive", "email", "hop thu", "sharepoint"],
    causes: [
      "Hộp thư hoặc kho lưu trữ đã chạm giới hạn dung lượng.",
      "Bộ nhớ đệm của ứng dụng bị lỗi sau bản cập nhật.",
    ],
    solution: [
      "Kiểm tra dung lượng và giấy phép của tài khoản.",
      "Xóa bộ nhớ đệm ứng dụng rồi đăng nhập lại.",
      "Tăng hạn mức nếu người yêu cầu thuộc nhóm được duyệt.",
    ],
  },
  {
    id: "CAT-LIC",
    name: "Bản quyền phần mềm",
    subcategories: ["Power BI", "Office", "Phần mềm thiết kế"],
    defaultGroupId: "GR-M365",
    keywords: ["license", "ban quyen", "power bi", "kich hoat", "giay phep"],
    causes: [
      "Người yêu cầu chưa được cấp giấy phép cho phần mềm này.",
      "Giấy phép cũ đã thu hồi khi người yêu cầu chuyển phòng ban.",
    ],
    solution: [
      "Kiểm tra số giấy phép còn trống trong kho bản quyền.",
      "Xin phê duyệt chi phí từ quản lý đơn vị.",
      "Gán giấy phép và hướng dẫn người yêu cầu đăng nhập lại.",
    ],
  },
  {
    id: "CAT-NET",
    name: "Mạng & VPN",
    subcategories: ["VPN", "Wi-Fi", "Mất kết nối"],
    defaultGroupId: "GR-INF",
    keywords: ["vpn", "wifi", "wi-fi", "mat mang", "internet", "cham", "ket noi mang"],
    causes: [
      "Chứng chỉ VPN trên máy đã hết hạn.",
      "Bộ phát Wi-Fi tại khu vực quá tải vào giờ cao điểm.",
    ],
    solution: [
      "Kiểm tra trạng thái thiết bị mạng tại khu vực.",
      "Gia hạn chứng chỉ VPN và cài lại cấu hình.",
      "Đo lại tốc độ cùng người yêu cầu sau khi xử lý.",
    ],
  },
  {
    id: "CAT-DEV",
    name: "Thiết bị đầu cuối",
    subcategories: ["Laptop", "Máy in", "Màn hình"],
    defaultGroupId: "GR-HD",
    keywords: ["laptop", "may in", "man hinh", "may tinh", "ban phim", "khoi dong"],
    causes: [
      "Trình điều khiển thiết bị không tương thích sau khi cập nhật.",
      "Linh kiện đã hết vòng đời sử dụng.",
    ],
    solution: [
      "Kiểm tra trình điều khiển và khởi động lại dịch vụ liên quan.",
      "Thử thiết bị trên một máy khác để khoanh vùng lỗi.",
      "Cấp thiết bị thay thế tạm nếu cần sửa phần cứng.",
    ],
  },
  {
    id: "CAT-WEB",
    name: "Website & ứng dụng",
    subcategories: ["Website đại lý", "Ứng dụng di động"],
    defaultGroupId: "GR-APP",
    keywords: ["website", "ung dung", "trang web", "app", "trinh duyet", "bao gia"],
    causes: [
      "Phiên bản mới của website lỗi trên một số trình duyệt.",
      "Dịch vụ nền phản hồi chậm khiến trang hết thời gian chờ.",
    ],
    solution: [
      "Tái hiện lỗi trên trình duyệt mà người yêu cầu đang dùng.",
      "Xem nhật ký dịch vụ tại thời điểm lỗi.",
      "Chuyển đội phát triển nếu lỗi nằm ở mã nguồn.",
    ],
  },
];

const articleRows: [categoryId: string, title: string, audience: "end_user" | "internal"][] = [
  ["CAT-DMS", "Khắc phục lỗi không đăng nhập được NewDMS", "end_user"],
  ["CAT-DMS", "Chạy lại đồng bộ dữ liệu đại lý trên NewDMS", "internal"],
  ["CAT-DMS", "Tra cứu thông tin xe theo số VIN", "end_user"],
  ["CAT-DMS", "Xử lý hồ sơ bảo hành không đồng bộ", "internal"],
  ["CAT-SAP", "Quy trình cấp quyền truy cập SAP", "internal"],
  ["CAT-SAP", "Xử lý lỗi khi tạo yêu cầu thanh toán trên SAP", "internal"],
  ["CAT-SAP", "Đọc lỗi phân quyền bằng SU53", "internal"],
  ["CAT-ACC", "Đặt lại mật khẩu Active Directory", "end_user"],
  ["CAT-ACC", "Không nhận được mã OTP", "end_user"],
  ["CAT-ACC", "Mở khóa tài khoản bị khóa tạm", "internal"],
  ["CAT-M365", "Tăng dung lượng Mailbox", "internal"],
  ["CAT-M365", "Sửa lỗi kết nối Microsoft Teams", "end_user"],
  ["CAT-M365", "Chia sẻ thư mục OneDrive đúng cách", "end_user"],
  ["CAT-LIC", "Đăng ký giấy phép Power BI", "end_user"],
  ["CAT-LIC", "Thu hồi và cấp lại bản quyền phần mềm", "internal"],
  ["CAT-NET", "Cài đặt và kết nối VPN", "end_user"],
  ["CAT-NET", "Kiểm tra sự cố Wi-Fi tại chi nhánh", "internal"],
  ["CAT-DEV", "Cài đặt máy in dùng chung", "end_user"],
  ["CAT-DEV", "Quy trình đổi laptop hết vòng đời", "internal"],
  ["CAT-WEB", "Xử lý lỗi hiển thị trên website đại lý", "internal"],
];

export const articleSeeds = articleRows.map(([categoryId, title, audience], index) => {
  const knowledge = categoryKnowledge.find((category) => category.id === categoryId);
  const steps = knowledge?.solution.map((step, position) => `${position + 1}. ${step}`) ?? [];
  return {
    id: `KB-${String(index + 1).padStart(3, "0")}`,
    title,
    categoryId,
    audience,
    content: [`Áp dụng khi: ${title.toLowerCase()}.`, "", "Các bước thực hiện:", ...steps].join(
      "\n",
    ),
  };
});
