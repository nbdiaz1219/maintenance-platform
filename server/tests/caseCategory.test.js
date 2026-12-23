const { designatedCategory, inferCaseCategory } = require("../src/services/caseCategory");

describe("caseCategory", () => {
  it("puts each case code in its own family", () => {
    expect(inferCaseCategory("EMTA013")).toBe("A Cases");
    expect(inferCaseCategory("EMTB2001")).toBe("B Cases");
    expect(inferCaseCategory("EMTC030")).toBe("C Cases");
    expect(inferCaseCategory("EMTD011")).toBe("D Cases");
    expect(inferCaseCategory("EMTJ001")).toBe("J Cases");
    expect(inferCaseCategory("APIA 007")).toBe("API Cases");
    expect(inferCaseCategory("APIB009")).toBe("API Cases");
    expect(inferCaseCategory("WPH-12")).toBe("WPH Cases");
    expect(inferCaseCategory("EMAT-LINK-01")).toBe("Link Cases");
    expect(inferCaseCategory("LINK-05")).toBe("Link Cases");
    expect(inferCaseCategory("EML001")).toBe("EML Cases");
    expect(inferCaseCategory("193557912")).toBe("Other Cases");
  });

  it("keeps a chosen type and fills in uncategorized case codes", () => {
    expect(designatedCategory("Robots", "EMTA001")).toBe("Robots");
    expect(designatedCategory("Uncategorized", "EMTA001")).toBe("A Cases");
    expect(designatedCategory("", "Spot")).toBe("SPOT Cases");
    expect(designatedCategory("", "193557912")).toBe("Other Cases");
  });
});