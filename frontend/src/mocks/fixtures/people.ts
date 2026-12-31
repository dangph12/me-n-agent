import type { AssignmentGroup, BusinessUnit, Requester, Technician } from "@/types/common";

export const DEFAULT_TECHNICIAN_ID = "KTV-01";

export const businessUnits: BusinessUnit[] = [
  "Xe du lịch",
  "Xe tải",
  "Xe bus",
  "Xe máy",
  "Phụ tùng",
  "Dịch vụ sau bán hàng",
  "Logistics",
  "Nông nghiệp",
  "Cơ khí",
  "Xây dựng",
  "Thương mại",
  "Tài chính",
  "Khối văn phòng",
].map((name, index) => ({ id: `PL-${String(index + 1).padStart(2, "0")}`, name }));

export const groups: AssignmentGroup[] = [
  {
    id: "GR-HD",
    name: "IT Helpdesk",
    description: "Thiết bị đầu cuối và yêu cầu chung",
    leadId: "KTV-18",
  },
  {
    id: "GR-IAM",
    name: "Identity & Access",
    description: "Active Directory, OTP và truy cập",
    leadId: "KTV-08",
  },
  {
    id: "GR-M365",
    name: "Microsoft 365",
    description: "Mailbox, Teams, OneDrive và bản quyền",
    leadId: "KTV-10",
  },
  {
    id: "GR-SAP",
    name: "SAP AMS",
    description: "Phân quyền, thanh toán và chứng từ SAP",
    leadId: "KTV-04",
  },
  {
    id: "GR-DMS",
    name: "NewDMS Support",
    description: "Đăng nhập, đồng bộ và dữ liệu xe trên NewDMS",
    leadId: "KTV-01",
  },
  {
    id: "GR-INF",
    name: "Infrastructure",
    description: "Mạng, VPN, máy chủ và Wi-Fi",
    leadId: "KTV-13",
  },
  {
    id: "GR-APP",
    name: "Application Support",
    description: "Website và ứng dụng đại lý",
    leadId: "KTV-16",
  },
];

/** What each group works on, so people rows only list what differs between colleagues. */
const GROUP_PROFILES: Record<string, { department: string; skills: string[]; scope: string[] }> = {
  "GR-HD": {
    department: "Hỗ trợ người dùng",
    skills: ["Thiết bị đầu cuối"],
    scope: ["CAT-DEV", "CAT-ACC"],
  },
  "GR-IAM": {
    department: "Bảo mật thông tin",
    skills: ["Active Directory", "OTP"],
    scope: ["CAT-ACC", "CAT-SAP"],
  },
  "GR-M365": {
    department: "Nền tảng cộng tác",
    skills: ["Microsoft 365", "Quản lý license"],
    scope: ["CAT-M365", "CAT-LIC", "CAT-ACC"],
  },
  "GR-SAP": {
    department: "Ứng dụng doanh nghiệp",
    skills: ["SAP Authorization", "SAP FI"],
    scope: ["CAT-SAP"],
  },
  "GR-DMS": {
    department: "Ứng dụng đại lý",
    skills: ["NewDMS", "Đồng bộ dữ liệu"],
    scope: ["CAT-DMS", "CAT-WEB"],
  },
  "GR-INF": {
    department: "Hạ tầng",
    skills: ["Mạng & VPN"],
    scope: ["CAT-NET", "CAT-DEV"],
  },
  "GR-APP": {
    department: "Ứng dụng đại lý",
    skills: ["Ứng dụng web"],
    scope: ["CAT-WEB", "CAT-DMS"],
  },
};

const technicianRows: [
  name: string,
  groupId: string,
  level: Technician["level"],
  onShift: boolean,
  extraSkills?: Record<string, number>,
][] = [
  ["Trần Minh Khôi", "GR-DMS", "L3", true, { "Vận hành hệ thống": 5 }],
  ["Lê Thu Hà", "GR-DMS", "L2", true, { "Vận hành hệ thống": 3 }],
  ["Phạm Quốc Bảo", "GR-APP", "L1", true, { NewDMS: 2 }],
  ["Vũ Hoàng Long", "GR-SAP", "L3", true],
  ["Đỗ Lan Anh", "GR-SAP", "L2", true],
  ["Bùi Gia Huy", "GR-SAP", "L1", false],
  ["Hoàng Đức Mạnh", "GR-IAM", "L3", false, { "SAP Authorization": 3 }],
  ["Ngô Phương Thảo", "GR-IAM", "L2", true, { "SAP Authorization": 2 }],
  ["Đặng Tuấn Kiệt", "GR-IAM", "L1", true],
  ["Dương Hải Yến", "GR-M365", "L2", true],
  ["Lý Thanh Tùng", "GR-M365", "L2", true, { "Active Directory": 2 }],
  ["Mai Ngọc Diệp", "GR-M365", "L1", false],
  ["Tạ Văn Phúc", "GR-INF", "L3", true, { "Vận hành hệ thống": 5 }],
  ["Cao Nhật Minh", "GR-INF", "L2", true, { "Thiết bị đầu cuối": 3 }],
  ["Phan Bích Ngọc", "GR-INF", "L1", true, { "Thiết bị đầu cuối": 3 }],
  ["Nguyễn Khánh Toàn", "GR-APP", "L2", true, { NewDMS: 3 }],
  ["Đinh Thảo My", "GR-HD", "L1", true, { "Active Directory": 2 }],
  ["Lương Việt Anh", "GR-HD", "L2", true, { "Active Directory": 3 }],
];

const MAX_OPEN_TICKETS: Record<Technician["level"], number> = { L1: 12, L2: 10, L3: 8 };
const MAIN_SKILL_LEVEL: Record<Technician["level"], number> = { L1: 3, L2: 4, L3: 5 };

export const technicians: Technician[] = technicianRows.map(
  ([name, groupId, level, onShift, extraSkills], index) => {
    const number = String(index + 1).padStart(2, "0");
    const { department, skills, scope } = GROUP_PROFILES[groupId];
    return {
      id: `KTV-${number}`,
      name,
      email: `ktv${number}@example.com`,
      groupId,
      level,
      onShift,
      maxOpenTickets: MAX_OPEN_TICKETS[level],
      department,
      workingHours: onShift ? "08:00 đến 17:00" : "17:00 đến 01:00",
      availability: "available",
      isDoNotDisturb: false,
      skills: {
        ...Object.fromEntries(skills.map((skill) => [skill, MAIN_SKILL_LEVEL[level]])),
        ...extraSkills,
      },
      permissionScope: scope,
    };
  },
);

const requesterRows: [name: string, department: string][] = [
  ["Nguyễn Hải Đăng", "Bán hàng"],
  ["Trương Mỹ Linh", "Kế toán"],
  ["Lâm Quang Vinh", "Dịch vụ sửa chữa"],
  ["Hồ Khánh Vy", "Nhân sự"],
  ["Đinh Công Thành", "Kho phụ tùng"],
  ["Võ Ngọc Trâm", "Marketing"],
  ["Châu Minh Trí", "Bảo hành"],
  ["Tô Bảo Châu", "Kế toán"],
  ["Kiều Anh Dũng", "Bán hàng"],
  ["La Thị Mai", "Hành chính"],
  ["Quách Trung Hiếu", "Vận chuyển"],
  ["Tăng Mỹ Duyên", "Chăm sóc khách hàng"],
  ["Lưu Đình Phong", "Sản xuất"],
  ["Hà Tố Uyên", "Mua hàng"],
  ["Triệu Quốc Anh", "Dịch vụ sửa chữa"],
  ["Phùng Kim Ngân", "Kế toán"],
  ["Thái Bá Sơn", "Kho phụ tùng"],
  ["Nghiêm Thùy Dung", "Bán hàng"],
  ["Giang Hữu Lộc", "Kế hoạch"],
  ["Mạc Yến Nhi", "Pháp chế"],
];

export const requesters: Requester[] = requesterRows.map(([name, department], index) => {
  const number = String(index + 1).padStart(2, "0");
  return {
    id: `NYC-${number}`,
    name,
    email: `nguoidung${number}@example.com`,
    department,
    dealerCode: `DL${String(1001 + index * 7)}`,
    businessUnitId: businessUnits[index % businessUnits.length].id,
  };
});
