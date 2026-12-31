import { describe, expect, it } from "vitest";

import { ticketScenarios } from "../fixtures/ticketScenarios";
import { mockBrain } from "./mockBrain";

const kindsIn = (text: string) =>
  mockBrain
    .decompose(text)
    .map(({ kind }) => kind)
    .toSorted();

describe("decompose", () => {
  it("splits a ticket into its problems and orders them by dependency", () => {
    const text = "Không đăng nhập được NewDMS, không nhận được OTP và SAP báo thiếu quyền.";
    expect(kindsIn(text)).toEqual(["newdms_login", "otp_missing", "sap_access"]);
    const login = mockBrain.decompose(text).find(({ kind }) => kind === "newdms_login");
    expect(login?.dependsOnKinds).toContain("otp_missing");
  });

  it.each([
    ["Teams không vào được và OneDrive không đồng bộ được tệp.", ["onedrive_sync", "teams_access"]],
    ["Toàn bộ đại lý không thể truy cập NewDMS.", ["dms_outage"]],
    ["Tài khoản AD của tôi đang bị khóa.", ["account_locked"]],
    ["Hệ thống bị lỗi, tôi không biết tại sao.", []],
  ])("reads %j", (text, kinds) => {
    expect(kindsIn(text)).toEqual(kinds);
  });

  it("reports a problem once however often the ticket mentions it", () => {
    expect(kindsIn("VPN không kết nối được. VPN báo lỗi VPN-691.")).toEqual(["vpn_failure"]);
  });

  it.each(ticketScenarios.map(({ title, description }) => [title, description]))(
    "finds a problem in the sample ticket %j",
    (title, description) => {
      expect(kindsIn(`${title}. ${description}`)).not.toEqual([]);
    },
  );
});

describe("diagnose", () => {
  const facts = { vin: "", dealerCode: "", errorCode: "" };
  const lookup = { kind: "dms_lookup" as const, text: "", facts, extraEvidence: 0 };

  it("asks for the VIN only while it is unknown", () => {
    const known = { ...facts, vin: "RLD12345678901234" };
    expect(mockBrain.diagnose({ ...lookup, hasKnowledge: true }).missingData).toHaveLength(1);
    const answered = mockBrain.diagnose({ ...lookup, facts: known, hasKnowledge: true });
    expect(answered.missingData).toEqual([]);
  });

  it("is less sure without a knowledge article", () => {
    const [withArticle, without] = [true, false].map(
      (hasKnowledge) => mockBrain.diagnose({ ...lookup, hasKnowledge }).confidence,
    );
    expect(without).toBeLessThan(withArticle);
  });
});

describe("wantsHuman", () => {
  it("notices a request to talk to a person", () => {
    expect(mockBrain.wantsHuman("Tôi muốn gặp kỹ thuật viên.")).toBe(true);
    expect(mockBrain.wantsHuman("Tôi đã thử lại hai lần.")).toBe(false);
  });
});
