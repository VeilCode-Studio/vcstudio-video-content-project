import { describe, expect, it } from "vitest";
import { researchErrorFeedback } from "./error-feedback";
describe("research error presentation", () => {
  it("separates support references and gives permission guidance without claiming the ID is wrong", () => {
    const f = researchErrorFeedback(
      "Meta restricted access. Support reference: safe-123",
      "permissions",
    );
    expect(f.reference).toBe("safe-123");
    expect(f.message).toBe("Meta restricted access.");
    expect(f.nextStep).toContain("reconnecting alone");
  });
  it.each([
    ["Meta App Review access is required", "permissions"],
    ["Meta authorization has expired", "expired"],
    ["Meta has limited research requests", "rate_limit"],
    ["Meta could not find or expose this Page/account", "not_found"],
  ])("supports stored legacy error %s", (message, code) => {
    expect(researchErrorFeedback(message).code).toBe(code);
  });
});
