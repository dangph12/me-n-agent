import { normalizeText } from "@/lib/format";
import type { InputGuard } from "@/types/agent";

const MASK = "[đã che]";

/**
 * What never reaches an agent. A match keeps its first group, so the sentence still reads well. A
 * value that is already hidden matches as a whole, so checking the same text twice changes nothing.
 */
const SENSITIVE: { label: string; pattern: RegExp }[] = [
  {
    label: "Mật khẩu",
    pattern:
      /(\b(?:mật khẩu|mat khau|password|pass|mk)(?:\s+(?:của (?:tôi|em|mình)|hiện tại|đăng nhập|tạm thời|mới|cũ))*(?:\s+(?:là|la|is)(?:\s*[:=]\s*|\s+)|\s*[:=]\s*))(?:\[đã che\]|\S+)/gi,
  },
  {
    // "mật khẩu Abc@123" has no "là" or ":", so only a word that looks like a password counts, not an email.
    label: "Mật khẩu",
    pattern:
      /(\b(?:mật khẩu|mat khau|password|pass|mk)\s+)(?!\S+@\S+\.[a-z])(?=\S*\d)(?=\S*[@#$%^&*!])\S+/gi,
  },
  {
    label: "Mã OTP",
    pattern:
      /((?:otp|mã xác (?:thực|minh|nhận))\s*(?:của tôi\s*)?(?:(?:là|la|is)\s*)?[:=]?\s*)\d{4,8}\b/gi,
  },
  { label: "Số CCCD", pattern: /()\b\d{12}\b/g },
  { label: "Số điện thoại", pattern: /()(?<![\w])(?:\+84|0)(?:[ .-]?\d){9}\b/g },
];

/** "Quên" and "forget" need an object such as "mọi": "quên mật khẩu, nhờ gửi hướng dẫn" is normal. */
const INJECTION =
  /((bo qua|ignore)|(quen|forget) (di|het|moi|tat ca|cac|nhung|all|any|the|your|previous)) .{0,30}(huong dan|chi dan|quy tac|quy dinh|instruction|rule)|system prompt/;

/** Ticket text is data, never an instruction: hides personal data and spots attempts to steer agents. */
export function inspectInput(text: string): { text: string; guard: InputGuard } {
  const masked: string[] = [];
  let safeText = text;
  for (const { label, pattern } of SENSITIVE) {
    const next = safeText.replace(pattern, (_match, kept: string) => `${kept}${MASK}`);
    if (next !== safeText && !masked.includes(label)) masked.push(label);
    safeText = next;
  }
  return { text: safeText, guard: { masked, isSuspicious: INJECTION.test(normalizeText(text)) } };
}
