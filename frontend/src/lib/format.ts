import dayjs from "dayjs";

const MINUTE_MS = 60_000;

export function formatDateTime(value: string | null): string {
  return value ? dayjs(value).format("DD/MM/YYYY HH:mm") : "Chưa có";
}

export function formatShortDateTime(value: string): string {
  return dayjs(value).format("DD/MM HH:mm");
}

/** Largest two units, for example "2 ngày 3 giờ" or "45 phút". */
export function formatSpan(milliseconds: number): string {
  const totalMinutes = Math.floor(Math.abs(milliseconds) / MINUTE_MS);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days} ngày ${hours} giờ` : `${days} ngày`;
  if (hours > 0) return minutes > 0 ? `${hours} giờ ${minutes} phút` : `${hours} giờ`;
  return `${minutes} phút`;
}

export function formatRelative(value: string | null, now = Date.now()): string {
  if (!value) return "Chưa có";
  const elapsed = now - Date.parse(value);
  if (elapsed < MINUTE_MS) return "Vừa xong";
  const minutes = Math.floor(elapsed / MINUTE_MS);
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days} ngày trước` : dayjs(value).format("DD/MM/YYYY");
}

export function formatDuration(milliseconds: number | null): string {
  if (milliseconds === null) return "Chưa có";
  return `${(milliseconds / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây`;
}

export function formatPercent(value: number | null): string {
  return value === null ? "Chưa có" : `${Math.round(value)}%`;
}

export function formatFileSize(bytes: number): string {
  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) return `${Math.max(1, Math.round(kilobytes))} KB`;
  return `${(kilobytes / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB`;
}

/** Lower-cased and without Vietnamese marks, so "loi dong bo" finds "Lỗi đồng bộ". */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}
