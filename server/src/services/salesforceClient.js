function createSalesforceClient(config, fetchImpl = fetch) {
  let auth;

  async function authorize() {
    const body = new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });
    if (config.refreshToken) {
      body.set("grant_type", "refresh_token");
      body.set("refresh_token", config.refreshToken);
    } else {
      body.set("grant_type", "client_credentials");
    }

    const response = await fetchImpl(`${config.loginUrl}/services/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error_description || payload.error || "Salesforce login failed");
    }
    auth = payload;
    return auth;
  }

  async function queryUrl(url) {
    if (!auth) await authorize();
    const response = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${auth.access_token}` },
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 401) {
      auth = null;
      await authorize();
      const retry = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${auth.access_token}` },
      });
      const retryPayload = await retry.json().catch(() => ({}));
      if (!retry.ok) throw new Error("Salesforce query failed");
      return retryPayload;
    }
    if (!response.ok) {
      const message = Array.isArray(payload) ? payload[0]?.message : payload.message;
      throw new Error(message || "Salesforce query failed");
    }
    return payload;
  }

  async function query(soql) {
    if (!auth) await authorize();
    const url = `${auth.instance_url}/services/data/${config.apiVersion}/query?q=${encodeURIComponent(soql)}`;
    return queryUrl(url);
  }

  return { authorize, query, queryUrl };
}

module.exports = { createSalesforceClient };
