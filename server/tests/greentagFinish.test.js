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

  it("assigns a unit and opens a greentag work order when equipment is returned", async () => {
    const { response: firstAsset } = await createAsset(app, token, siteId, { name: "SUPPLY" });
    const { response: returnedAsset } = await createAsset(app, token, siteId, { name: "EMTA013" });
    const created = await request(app)
      .post("/api/greentagging")
      .set(authHeader(token))
      .send({
        title: "DEFAULT",
        assetId: firstAsset.body.id,
        cases: [{ title: "Case B" }],
      });

    expect(created.status).toBe(201);
    expect(created.body.workOrder).toBeNull();

    const returned = await request(app)
      .post(`/api/greentagging/${created.body.id}/return`)
      .set(authHeader(token))
      .send({ assetId: returnedAsset.body.id });

    expect(returned.status).toBe(200);
    expect(returned.body.asset.id).toBe(returnedAsset.body.id);
    expect(returned.body.workOrder.status).toBe("OPEN");
    expect(returned.body.workOrder.code).toMatch(/^WO-/);

    const order = await request(app)
      .get(`/api/workorders/${returned.body.workOrder.id}`)
      .set(authHeader(token));
    expect(order.status).toBe(200);
    expect(order.body.asset.id).toBe(returnedAsset.body.id);

    const again = await request(app)
      .post(`/api/greentagging/${created.body.id}/return`)
      .set(authHeader(token))
      .send({ assetId: returnedAsset.body.id });
    expect(again.body.workOrder.id).toBe(returned.body.workOrder.id);
  });

  it("opens a greentag work order for every unit on a job", async () => {
    const { response: siteResponse } = await createSite(app, token, { name: "USS Gridley" });
    const gridleyId = siteResponse.body.id;
    await createAsset(app, token, gridleyId, { name: "EMTA013" });
    await createAsset(app, token, gridleyId, { name: "EMTA021" });

    const returned = await request(app)
      .post("/api/greentagging/return-site")
      .set(authHeader(token))
      .send({ siteId: gridleyId });

    expect(returned.status).toBe(201);
    expect(returned.body.opened).toBe(2);
    expect(returned.body.alreadyOpen).toBe(0);
    expect(returned.body.jobs.map((job) => job.assetName).sort()).toEqual(["EMTA013", "EMTA021"]);
    expect(returned.body.jobs.every((job) => /^WO-/.test(job.workOrderCode))).toBe(true);

    const again = await request(app)
      .post("/api/greentagging/return-site")
      .set(authHeader(token))
      .send({ siteId: gridleyId });
    expect(again.status).toBe(201);
    expect(again.body.opened).toBe(0);
    expect(again.body.alreadyOpen).toBe(2);

    const board = await request(app)
      .get(`/api/greentagging?siteId=${gridleyId}`)
      .set(authHeader(token));
    expect(board.status).toBe(200);
    expect(board.body).toHaveLength(2);
  });
});
