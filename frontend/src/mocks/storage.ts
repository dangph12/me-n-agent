import type { Database } from "./database";
import { MockApiError } from "./errors";
import { createSeedDatabase } from "./seed";

const STORAGE_KEY = "me-n-agent:mock-db";
const SCHEMA_VERSION = 6;

let current: Database | null = null;

function readStored(): Database | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw) as Database;
    return stored.schemaVersion === SCHEMA_VERSION ? stored : null;
  } catch (error) {
    // A truncated write leaves unreadable demo data; seeding again is the only recovery.
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export function getDatabase(): Database {
  if (!current) {
    current = readStored() ?? createSeedDatabase(SCHEMA_VERSION, Date.now());
  }
  return current;
}

export function saveDatabase(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(getDatabase()));
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    throw new MockApiError(
      507,
      "STORAGE_FULL",
      "Trình duyệt hết chỗ lưu dữ liệu demo. Hãy đặt lại dữ liệu trong Cài đặt.",
    );
  }
}

export function resetDatabase(): void {
  current = createSeedDatabase(SCHEMA_VERSION, Date.now());
  saveDatabase();
}

/** Another tab wrote newer data: drop the in-memory copy so the next request reads it. */
export function followOtherTabs(): void {
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) current = null;
  });
}
