import type { ToolCall, ToolGateway } from "@/automation/brain";
import type { ActionId } from "@/types/automation";

import type { Database } from "../database";

interface ActionEffect {
  /** What a read shows, and its value while the problem lasts and once it is fixed. */
  field: string;
  faulty: string;
  healthy: string;
  latencySeconds: number;
}

const EFFECTS: Record<ActionId, ActionEffect> = {
  unlock_account: {
    field: "Active Directory, trạng thái tài khoản",
    faulty: "Đang bị khóa",
    healthy: "Hoạt động",
    latencySeconds: 6,
  },
  reset_password: {
    field: "Active Directory, liên kết đặt lại mật khẩu",
    faulty: "Chưa gửi",
    healthy: "Đã gửi, dùng một lần",
    latencySeconds: 7,
  },
  resync_otp: {
    field: "Máy chủ OTP, thiết bị nhận mã",
    faulty: "Lệch thời gian",
    healthy: "Đã đồng bộ",
    latencySeconds: 8,
  },
  reset_teams_session: {
    field: "Teams, phiên đăng nhập",
    faulty: "Hỏng",
    healthy: "Hợp lệ",
    latencySeconds: 6,
  },
  relink_onedrive: {
    field: "OneDrive, liên kết thư mục",
    faulty: "Mất liên kết",
    healthy: "Đã liên kết",
    latencySeconds: 9,
  },
  raise_mailbox_quota: {
    field: "Exchange, dung lượng hộp thư",
    faulty: "Đã đầy 50 GB",
    healthy: "Đang dùng 50 trên 100 GB",
    latencySeconds: 7,
  },
  assign_license: {
    field: "Kho bản quyền, license của tài khoản",
    faulty: "Chưa cấp",
    healthy: "Đã cấp",
    latencySeconds: 6,
  },
  reset_dms_session: {
    field: "NewDMS, phiên đăng nhập",
    faulty: "Phiên cũ còn treo",
    healthy: "Sẵn sàng đăng nhập",
    latencySeconds: 7,
  },
  rerun_dms_sync: {
    field: "NewDMS, tác vụ đồng bộ",
    faulty: "Dừng giữa chừng",
    healthy: "Hoàn tất",
    latencySeconds: 12,
  },
  refresh_vehicle: {
    field: "NewDMS, hồ sơ xe",
    faulty: "Không có dữ liệu",
    healthy: "Đã cập nhật",
    latencySeconds: 8,
  },
  grant_sap_role: {
    field: "SAP, vai trò báo cáo",
    faulty: "Chưa gán",
    healthy: "Đã gán",
    latencySeconds: 9,
  },
  renew_vpn_certificate: {
    field: "VPN, chứng chỉ trên máy",
    faulty: "Hết hạn",
    healthy: "Còn hạn 12 tháng",
    latencySeconds: 8,
  },
  restart_access_point: {
    field: "Bộ phát Wi-Fi của khu vực",
    faulty: "Quá tải",
    healthy: "Ổn định",
    latencySeconds: 10,
  },
};

/** The warranty sync service is down in the simulated world, so calls to it always time out. */
export const WARRANTY_SYNC = "bao-hanh";

function keyOf({ action, subject }: ToolCall): string {
  return `${action}:${subject}`;
}

/** Makes the problem a requester reports exist in the simulated systems. */
export function reportFault(db: Database, call: ToolCall, at: string): void {
  db.systems[keyOf(call)] = {
    isHealthy: false,
    value: EFFECTS[call.action].faulty,
    updatedAt: at,
  };
}

export const simulatedTools: ToolGateway<Database> = {
  latency: (_db, { action, subject }) =>
    action === "rerun_dms_sync" && subject === WARRANTY_SYNC
      ? Infinity
      : EFFECTS[action].latencySeconds,
  execute: (db, call, at) => {
    const { field, healthy } = EFFECTS[call.action];
    db.systems[keyOf(call)] = { isHealthy: true, value: healthy, updatedAt: at };
    return `${field}: ${healthy}`;
  },
  read: (db, call) => {
    const effect = EFFECTS[call.action];
    const state = db.systems[keyOf(call)];
    return {
      isHealthy: state?.isHealthy ?? false,
      detail: `${effect.field}: ${state?.value ?? effect.faulty}`,
    };
  },
};
