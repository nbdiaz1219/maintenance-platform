const request = require("supertest");
const {
  describeIfDb,
  getApp,
  registerUser,
  createSite,
  createAsset,
  setupDbHooks,
  authHeader,
} = require("./helpers");

describeIfDb("greentagging field return", () => {
  let app;
  let token;
  let siteId;

  beforeAll(() => {
    app = getApp();
  });

  setupDbHooks();

  beforeEach(async () => {
    const { response } = await registerUser(app);
    token = response.body.token;

    const { response: siteResponse } = await createSite(app, token);
    siteId = siteResponse.body.id;
  });

  it("opens a greentagging work order when an arrival from the field is logged", async () => {
    const { response: assetResponse } = await createAsset(app, token, siteId, { name: "Pump skid" });

    const response = await request(app)
      .post("/api/greentagging")
      .set(authHeader(token))
      .send({
        title: "Pump skid returned from vessel",
        assetId: assetResponse.body.id,
        summary: "Returned from the vessel",
      });

    expect(response.status).toBe(201);
    expect(response.body.workOrder).toMatchObject({
      title: "Greentagging: Pump skid returned from vessel",
      status: "OPEN",
    });
    expect(response.body.workOrder.code).toMatch(/^WO-\d{4}-\d{5}$/);
    expect(response.body.workOrderId).toBe(response.body.workOrder.id);

    const listResponse = await request(app).get("/api/workorders").set(authHeader(token));
    expect(listResponse.status).toBe(200);
    expect(listResponse.body).toHaveLength(0);

    const traceResponse = await request(app)
      .get(`/api/workorders/${response.body.workOrder.id}`)
      .set(authHeader(token));
    expect(traceResponse.status).toBe(200);
    expect(traceResponse.body.assetId).toBe(assetResponse.body.id);
    expect(traceResponse.body.siteId).toBe(siteId);
    expect(traceResponse.body.description).toContain("returned from the field");
    expect(traceResponse.body.description).toContain("Returned from the vessel");
    expect(traceResponse.body.greenTagAssignment).toMatchObject({
      id: response.body.id,
      title: "Pump skid returned from vessel",
    });
  });
});
