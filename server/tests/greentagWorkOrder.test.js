const {
  greentagWorkOrderTitle,
  greentagWorkOrderDescription,
} = require("../src/services/greentagWorkOrder");

describe("greentag work order copy", () => {
  it("names the work order for the field return", () => {
    expect(greentagWorkOrderTitle("Pump skid returned from vessel")).toBe(
      "Greentagging: Pump skid returned from vessel",
    );
  });

  it("keeps a title that already says greentag", () => {
    expect(greentagWorkOrderTitle("Greentag pump")).toBe("Greentag pump");
  });

  it("describes why the work order was opened", () => {
    const description = greentagWorkOrderDescription({
      assetName: "Pump skid",
      summary: "Returned from the vessel",
      instructions: "Check seals",
    });

    expect(description).toContain("returned from the field");
    expect(description).toContain("Asset: Pump skid");
    expect(description).toContain("Notes from field: Returned from the vessel");
    expect(description).toContain("Extra notes: Check seals");
  });
});
