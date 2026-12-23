const request = require("supertest");
const { buildPrejobHtml, prejobTitle } = require("../src/services/prejobDocument");
const { describeIfDb, getApp, registerUser, setupDbHooks, authHeader } = require("./helpers");

describe("pre-job document", () => {
  test("uses the same section order as the pre-job document", () => {
    const html = buildPrejobHtml({
      projectName: "USS Example",
      objective: "Deck scan <frames>",
      timeline: [{ date: "12/7", actions: "Walkdown" }],
      equipmentList: "EMTA011\nFARO1",
      pierParking: "Pier F2",
    });

    expect(prejobTitle({ projectName: "USS Example" })).toBe("USS Example Pre-Job Internal Document");
    expect(html).toContain("<h1>USS Example Pre-Job Internal Document</h1>");
    const overview = html.indexOf("1. Overview");
    const attendees = html.indexOf("2. Attendees");
    const timeline = html.indexOf("3. Timeline");
    const logistics = html.indexOf("4. Logistics");
    const equipment = html.indexOf("5. Equipment");
    const safety = html.indexOf("6. Safety and PPE Requirements");
    const communication = html.indexOf("7. Communication");
    const actions = html.indexOf("8. Action Items");
    const notes = html.indexOf("9. Additional Notes");
    const scan = html.indexOf("10. Scan Plan");
    const questions = html.indexOf("Location, Pier, Parking?");
    expect(overview).toBeGreaterThan(0);
    expect(attendees).toBeGreaterThan(overview);
    expect(timeline).toBeGreaterThan(attendees);
    expect(logistics).toBeGreaterThan(timeline);
    expect(equipment).toBeGreaterThan(logistics);
    expect(safety).toBeGreaterThan(equipment);
    expect(communication).toBeGreaterThan(safety);
    expect(actions).toBeGreaterThan(communication);
    expect(notes).toBeGreaterThan(actions);
    expect(scan).toBeGreaterThan(notes);
    expect(questions).toBeGreaterThan(scan);
    expect(html).toContain("Walkdown");
    expect(html).toContain("EMTA011");
    expect(html).toContain("Deck scan &lt;frames&gt;");
    expect(html).not.toContain("Deck scan <frames>");
  });
});

describeIfDb("pre-job Google Doc route", () => {
  let app;

  beforeAll(() => {
    app = getApp();
  });

  setupDbHooks();

  beforeEach(() => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_REFRESH_TOKEN;
  });

  test("only an Ops Lead can generate the document", async () => {
    const operator = await registerUser(app, { role: "OPERATOR" });
    const denied = await request(app)
      .post("/api/ops-lead/prejob-document")
      .set(authHeader(operator.response.body.token))
      .send({ projectName: "USS Example" });
    expect(denied.status).toBe(403);

    const lead = await registerUser(app, { role: "OPS_LEAD" });
    const response = await request(app)
      .post("/api/ops-lead/prejob-document")
      .set(authHeader(lead.response.body.token))
      .send({ projectName: "USS Example" });
    expect(response.status).toBe(503);
    expect(response.body.error).toMatch(/Google Drive is not connected/);
  });
});
