const { hasPermission } = require("../src/lib/permissions");

describe("Ops Lead Job 1-Stop", () => {
  test("an Admin or Ops Lead can open it", () => {
    expect(hasPermission("OPS_LEAD", "ops-lead-job:view")).toBe(true);
    expect(hasPermission("ADMIN", "ops-lead-job:view")).toBe(true);
    expect(hasPermission("OPERATOR", "ops-lead-job:view")).toBe(false);
    expect(hasPermission("REQUESTER", "ops-lead-job:view")).toBe(false);
  });
});
