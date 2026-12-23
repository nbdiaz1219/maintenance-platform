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

describeIfDb("asset routes", () => {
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

  it("creates and lists assets", async () => {
    const createResponse = await request(app)
      .post("/api/assets")
      .set(authHeader(token))
      .send({ siteId, name: "Pump 1", serialNumber: "SN-001" });

    expect(createResponse.status).toBe(201);
    expect(createResponse.body.name).toBe("Pump 1");

    const listResponse = await request(app).get("/api/assets").set(authHeader(token));
    expect(listResponse.status).toBe(200);
    expect(listResponse.body).toHaveLength(1);
  });

  it("searches assets by name, serial number, and site", async () => {
    await createAsset(app, token, siteId, { name: "Compressor A", serialNumber: "CMP-100" });
    await createAsset(app, token, siteId, { name: "Pump B", serialNumber: "PMP-200" });

    const bySerial = await request(app)
      .get("/api/assets?search=cmp-100")
      .set(authHeader(token));
    expect(bySerial.status).toBe(200);
    expect(bySerial.body).toHaveLength(1);
    expect(bySerial.body[0].name).toBe("Compressor A");

    const byName = await request(app).get("/api/assets?q=pump").set(authHeader(token));
    expect(byName.status).toBe(200);
    expect(byName.body).toHaveLength(1);
    expect(byName.body[0].name).toBe("Pump B");

    const noMatch = await request(app)
      .get("/api/assets?search=does-not-exist")
      .set(authHeader(token));
    expect(noMatch.status).toBe(200);
    expect(noMatch.body).toHaveLength(0);
  });

  it("filters assets by site and status, ordered by name", async () => {
    const { response: otherSite } = await createSite(app, token, { name: "Plant B" });
    await createAsset(app, token, siteId, { name: "Zebra fan", operationalStatus: "OFFLINE" });
    await createAsset(app, token, siteId, { name: "Alpha pump", operationalStatus: "OPERATIONAL" });
    await createAsset(app, token, otherSite.body.id, { name: "Beta crane", operationalStatus: "OPERATIONAL" });

    const bySite = await request(app)
      .get(`/api/assets?siteId=${siteId}&sort=name`)
      .set(authHeader(token));
    expect(bySite.status).toBe(200);
    expect(bySite.body.map((asset) => asset.name)).toEqual(["Alpha pump", "Zebra fan"]);

    const offline = await request(app)
      .get("/api/assets?status=OFFLINE")
      .set(authHeader(token));
    expect(offline.status).toBe(200);
    expect(offline.body).toHaveLength(1);
    expect(offline.body[0].name).toBe("Zebra fan");
    expect(offline.body[0]._count.workOrders).toBe(0);
  });

  it("groups a name-sorted list by asset type", async () => {
    await createAsset(app, token, siteId, { name: "Arm 2", assetType: "Raster arms" });
    await createAsset(app, token, siteId, { name: "Spot", assetType: "Robots" });
    await createAsset(app, token, siteId, { name: "Arm 1", assetType: "Raster arms" });

    const response = await request(app).get("/api/assets?sort=name").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.map((asset) => `${asset.assetType}:${asset.name}`)).toEqual([
      "Raster arms:Arm 1",
      "Raster arms:Arm 2",
      "Robots:Spot",
    ]);
  });

  it("returns an asset by id", async () => {
    const { response: createResponse } = await createAsset(app, token, siteId, {
      serialNumber: "SN-002",
    });

    const response = await request(app)
      .get(`/api/assets/${createResponse.body.id}`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.name).toBe("Pump 1");
  });

  it("returns 404 for a missing asset", async () => {
    const response = await request(app)
      .get("/api/assets/nonexistent-id")
      .set(authHeader(token));
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Asset not found");
  });

  it("updates an asset", async () => {
    const { response: createResponse } = await createAsset(app, token, siteId);

    const response = await request(app)
      .patch(`/api/assets/${createResponse.body.id}`)
      .set(authHeader(token))
      .send({ name: "Pump 1 Updated" });

    expect(response.status).toBe(200);
    expect(response.body.name).toBe("Pump 1 Updated");
  });

  it("deletes an asset with no linked work orders", async () => {
    const { response: createResponse } = await createAsset(app, token, siteId);

    const response = await request(app)
      .delete(`/api/assets/${createResponse.body.id}`)
      .set(authHeader(token));

    expect(response.status).toBe(204);
  });

  it("returns 400 for invalid asset payloads", async () => {
    const response = await request(app)
      .post("/api/assets")
      .set(authHeader(token))
      .send({ name: "Missing siteId" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Validation failed");
  });

  it("returns 409 for duplicate serial numbers", async () => {
    await createAsset(app, token, siteId, { serialNumber: "SN-DUP" });

    const response = await request(app)
      .post("/api/assets")
      .set(authHeader(token))
      .send({ siteId, name: "Pump 2", serialNumber: "SN-DUP" });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe("Duplicate value");
  });

  it("returns 400 for an invalid siteId", async () => {
    const response = await request(app)
      .post("/api/assets")
      .set(authHeader(token))
      .send({ siteId: "nonexistent-site", name: "Pump X" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Related record not found");
  });

  it("blocks deleting an asset with linked work orders", async () => {
    const { response: assetResponse } = await createAsset(app, token, siteId);

    await request(app)
      .post("/api/workorders")
      .set(authHeader(token))
      .send({ title: "Inspect pump", siteId, assetId: assetResponse.body.id });

    const deleteResponse = await request(app)
      .delete(`/api/assets/${assetResponse.body.id}`)
      .set(authHeader(token));

    expect(deleteResponse.status).toBe(409);
    expect(deleteResponse.body.error).toBe("Asset has linked work orders");
  });

  it("assigns equipment to a location and puts IDIQ work orders on each unit", async () => {
    const { response: destination } = await createSite(app, token, { name: "USS Gridley" });
    const { response: first } = await createAsset(app, token, siteId, { name: "EMTA013" });
    const { response: second } = await createAsset(app, token, siteId, { name: "EMTA021" });
    await request(app)
      .post("/api/workorders")
      .set(authHeader(token))
      .send({ title: "Inspect tether", siteId: destination.body.id, priority: "HIGH" });

    const assigned = await request(app)
      .post("/api/assets/assign-location")
      .set(authHeader(token))
      .send({
        assetIds: [first.body.id, second.body.id],
        siteId: destination.body.id,
        idiqExecution: true,
      });

    expect(assigned.status).toBe(200);
    expect(assigned.body.assets).toBe(2);
    expect(assigned.body.workOrdersAssigned).toBe(2);

    const orders = await request(app).get("/api/workorders").set(authHeader(token));
    const onEquipment = orders.body.filter(
      (order) => order.title === "Inspect tether" && order.assetId,
    );
    expect(onEquipment.map((order) => order.assetId).sort()).toEqual(
      [first.body.id, second.body.id].sort(),
    );
    expect(onEquipment.every((order) => order.siteId === destination.body.id)).toBe(true);

    const moved = await request(app).get(`/api/assets/${first.body.id}`).set(authHeader(token));
    expect(moved.body.siteId).toBe(destination.body.id);
    expect(moved.body.locations[0].site.id).toBe(destination.body.id);
    expect(moved.body.locations[0].leftAt).toBeNull();
    expect(moved.body.locations[0].idiqExecution).toBe(true);
    expect(moved.body.locations[1].siteId).toBe(siteId);
    expect(moved.body.locations[1].leftAt).toBeTruthy();
  });
});
