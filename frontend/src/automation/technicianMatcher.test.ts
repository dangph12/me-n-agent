import { describe, expect, it } from "vitest";

import { DEFAULT_AUTOMATION_SETTINGS } from "@/lib/automationRules";
import type { TechnicianWithLoad } from "@/types/common";

import { exclusionReason, type MatchRequest, matchTechnician } from "./technicianMatcher";

const person = (id: string, changes: Partial<TechnicianWithLoad> = {}): TechnicianWithLoad => ({
  id,
  name: `Kỹ thuật viên ${id}`,
  email: `${id}@example.com`,
  groupId: "GR-DMS",
  level: "L2",
  onShift: true,
  maxOpenTickets: 10,
  openTickets: 0,
  department: "Ứng dụng đại lý",
  workingHours: "08:00 đến 17:00",
  availability: "available",
  isDoNotDisturb: false,
  skills: { NewDMS: 4 },
  permissionScope: ["CAT-DMS"],
  ...changes,
});

const request = (changes: Partial<MatchRequest> = {}): MatchRequest => ({
  requiredSkills: ["NewDMS"],
  categoryId: "CAT-DMS",
  priority: "P2",
  weights: DEFAULT_AUTOMATION_SETTINGS.weights,
  ...changes,
});

const onlyWeight = (key: keyof MatchRequest["weights"]) => ({
  skill: 0,
  workload: 0,
  availability: 0,
  experience: 0,
  sla: 0,
  [key]: 1,
});

describe("exclusionReason", () => {
  it.each<[string, Partial<TechnicianWithLoad>]>([
    ["Ngoài phạm vi quyền", { permissionScope: ["CAT-SAP"] }],
    ["Thiếu kỹ năng bắt buộc", { skills: { OTP: 5 } }],
    ["Đang nghỉ phép", { availability: "on_leave" }],
    ["Đang ngoại tuyến", { availability: "offline" }],
    ["Ngoài ca làm việc", { onShift: false }],
    ["Đã đủ tải công việc", { openTickets: 10 }],
  ])("gives the reason %s", (reason, changes) => {
    expect(exclusionReason(person("A", changes), request())).toBe(reason);
  });

  it("accepts a busy person who still has room", () => {
    const busy = person("A", { availability: "busy", openTickets: 9 });
    expect(exclusionReason(busy, request())).toBeNull();
  });
});

describe("matchTechnician", () => {
  it("ranks by the weighted score and lists the others", () => {
    const people = [
      person("junior", { level: "L1", skills: { NewDMS: 2 } }),
      person("loaded", { openTickets: 8 }),
      person("expert", { level: "L3", skills: { NewDMS: 5 } }),
    ];
    const match = matchTechnician(people, request());
    expect(match.best).toMatchObject({ id: "expert", score: 100 });
    expect(match.others.map(({ id }) => id)).toEqual(["loaded", "junior"]);
  });

  it("picks someone else when the weights change", () => {
    const people = [
      person("skilled", { skills: { NewDMS: 5 }, openTickets: 9 }),
      person("free", { skills: { NewDMS: 2 } }),
    ];
    const bySkill = matchTechnician(people, request({ weights: onlyWeight("skill") }));
    const byLoad = matchTechnician(people, request({ weights: onlyWeight("workload") }));
    expect(bySkill.best?.id).toBe("skilled");
    expect(byLoad.best?.id).toBe("free");
  });

  it("keeps routine work away from senior people", () => {
    const people = [person("senior", { level: "L3" }), person("junior", { level: "L1" })];
    const weights = onlyWeight("sla");
    expect(matchTechnician(people, request({ weights, priority: "P1" })).best?.id).toBe("senior");
    expect(matchTechnician(people, request({ weights, priority: "P4" })).best?.id).toBe("junior");
  });

  it("keeps the preferred person while they are eligible", () => {
    const people = [
      person("expert", { level: "L3", skills: { NewDMS: 5 } }),
      person("owner", { openTickets: 8 }),
    ];
    const preferred = request({ preferredId: "owner" });
    expect(matchTechnician(people, preferred).best?.id).toBe("owner");

    const [expert, owner] = people;
    const away = matchTechnician([expert, { ...owner, availability: "on_leave" }], preferred);
    expect(away.best?.id).toBe("expert");
  });

  it("explains why nobody can take the work", () => {
    const match = matchTechnician([person("A", { onShift: false })], request());
    expect(match.best).toBeNull();
    expect(match.explanation).toContain("NewDMS");
    expect(match.excluded).toEqual([{ name: "Kỹ thuật viên A", reason: "Ngoài ca làm việc" }]);
  });

  it("leaves people from other fields out of the explanation", () => {
    const outsider = person("A", { skills: { OTP: 5 }, permissionScope: ["CAT-ACC"] });
    expect(matchTechnician([outsider], request()).excluded).toEqual([]);
  });
});
