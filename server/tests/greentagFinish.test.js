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

describeIfDb("greentag finish", () => {
  let app;
  let token;
  let userId;
  let siteId;

  beforeAll(() => {
    app = getApp();
  });

  setupDbHooks();

  beforeEach(async () => {
    const { response } = await registerUser(app);
    token = response.body.token;
    userId = response.body.user.id;

    const { response: siteResponse } = await createSite(app, token);
    siteId = siteResponse.body.id;
  });

  it("finishes the job and its work order together, then reopen undoes both", async () => {
    const { response: assetResponse } = await createAsset(app, token, siteId, { name: "EMTA013" });
    const created = await request(app)
      .post("/api/greentagging")
      .set(authHeader(token))
      .send({
        title: "Gridley return",
        assetId: assetResponse.body.id,
        cases: [{ title: "Case A" }],
      });

    expect(created.status).toBe(201);
    expect(created.body.workOrder.status).toBe("OPEN");

    const finished = await request(app)
      .post(`/api/greentagging/${created.body.id}/finish`)
      .set(authHeader(token));

    expect(finished.status).toBe(200);
    expect(finished.body.status).toBe("COMPLETED");
    expect(finished.body.completedAt).toBeTruthy();
    expect(finished.body.workOrder.status).toBe("COMPLETED");
    expect(finished.body.workOrder.completedBy.id).toBe(userId);
    expect(finished.body.cases.find((item) => item.title === "Case A").status).not.toBe("COMPLETED");

    const reopened = await request(app)
      .post(`/api/greentagging/${created.body.id}/reopen`)
      .set(authHeader(token));

    expect(reopened.status).toBe(200);
    expect(reopened.body.status).toBe("IN_PROGRESS");
    expect(reopened.body.completedAt).toBeNull();
    expect(reopened.body.workOrder.status).toBe("OPEN");
    expect(reopened.body.workOrder.completedAt).toBeNull();
    expect(reopened.body.workOrder.completedBy).toBeNull();

    const repair = await request(app)
      .post("/api/workorders")
      .set(authHeader(token))
      .send({ title: "Replace seal", siteId });
    expect(repair.status).toBe(201);

    const report = await request(app).get("/api/reports/work-orders").set(authHeader(token));
    expect(report.status).toBe(200);
    const ids = report.body.workOrders.map((order) => order.id);
    expect(ids).toContain(repair.body.id);
    expect(ids).not.toContain(created.body.workOrder.id);
  });
});
