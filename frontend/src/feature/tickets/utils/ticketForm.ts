import type { TicketFields } from "@/types/ticket";

export const EMPTY_TICKET: TicketFields = {
  title: "",
  description: "",
  type: "incident",
  requesterId: "",
  businessUnitId: "",
  categoryId: "",
  subcategory: "",
  priority: "P3",
  groupId: null,
  technicianId: null,
  vin: "",
  dealerCode: "",
  errorCode: "",
  tags: [],
  attachments: [],
};

// A VIN has 17 characters and never uses I, O or Q, which look like 1 and 0.
const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/i;

const REQUIRED: Partial<Record<keyof TicketFields, string>> = {
  title: "Nhập tiêu đề ticket.",
  description: "Nhập mô tả ticket.",
  requesterId: "Chọn người yêu cầu.",
  businessUnitId: "Chọn P&L.",
  categoryId: "Chọn danh mục.",
};

export function validateTicket(fields: TicketFields): Partial<Record<keyof TicketFields, string>> {
  const errors = Object.fromEntries(
    Object.entries(REQUIRED).filter(([field]) => {
      const value = fields[field as keyof TicketFields];
      return typeof value !== "string" || !value.trim();
    }),
  ) as Partial<Record<keyof TicketFields, string>>;
  if (fields.vin && !VIN_PATTERN.test(fields.vin)) {
    errors.vin = "Số VIN gồm 17 chữ và số, không có I, O, Q.";
  }
  return errors;
}

export function pickTicketFields(ticket: TicketFields): TicketFields {
  return Object.fromEntries(
    (Object.keys(EMPTY_TICKET) as (keyof TicketFields)[]).map((key) => [key, ticket[key]]),
  ) as unknown as TicketFields;
}
