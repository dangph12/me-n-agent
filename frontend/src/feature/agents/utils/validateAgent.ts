import type { AgentConfig, AgentDefinition } from "@/types/agent";

/** Allowed range of each number in the config, shared by the inputs and the check on submit. */
export const CONFIG_LIMITS = {
  temperature: { min: 0, max: 2 },
  maxTokens: { min: 256, max: 32_000 },
  confidenceThreshold: { min: 0, max: 100 },
  reviewThreshold: { min: 0, max: 100 },
  maxConcurrentRuns: { min: 1, max: 20 },
  retryCount: { min: 0, max: 5 },
  timeoutSeconds: { min: 5, max: 300 },
} satisfies Partial<Record<keyof AgentConfig, { min: number; max: number }>>;

const LIMITED_FIELDS = Object.keys(CONFIG_LIMITS) as (keyof typeof CONFIG_LIMITS)[];

function isJson(value: string): boolean {
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

/** Errors by form path, in the shape `@mantine/form` expects. */
export function validateAgentDefinition(
  definition: Pick<AgentDefinition, "name" | "description" | "config">,
): Record<string, string> {
  const { name, description, config } = definition;
  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = "Nhập tên Agent.";
  if (!description.trim()) errors.description = "Nhập mô tả Agent.";
  // Written first so that a missing or out-of-range threshold replaces it below.
  if (config.reviewThreshold > config.confidenceThreshold) {
    errors["config.reviewThreshold"] = "Không được cao hơn ngưỡng tự thực hiện.";
  }
  for (const field of LIMITED_FIELDS) {
    const { min, max } = CONFIG_LIMITS[field];
    const value = config[field];
    // A cleared number input holds an empty string, which passes plain comparisons as 0.
    if (!Number.isFinite(value) || value < min || value > max) {
      errors[`config.${field}`] = `Nhập số từ ${min} đến ${max.toLocaleString("vi-VN")}.`;
    }
  }
  for (const field of ["inputSchema", "outputSchema"] as const) {
    if (!isJson(config[field])) errors[`config.${field}`] = "Chưa phải JSON hợp lệ.";
  }
  return errors;
}
