function googleConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN,
  );
}

async function getAccessToken() {
  if (!googleConfigured()) {
    const error = new Error("Google Drive is not connected, so the document cannot be created yet.");
    error.status = 503;
    throw error;
  }

  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    const error = new Error("Google Drive refused the connection.");
    error.status = 502;
    throw error;
  }
  return data.access_token;
}

async function createGoogleDoc({ title, html, shareWith }) {
  const token = await getAccessToken();
  const boundary = "ematprejob";
  const metadata = {
    name: title,
    mimeType: "application/vnd.google-apps.document",
  };
  const folderId = String(process.env.GOOGLE_DRIVE_FOLDER_ID || "").trim();
  if (folderId) metadata.parents = [folderId];

  const payload = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "",
    html,
    `--${boundary}--`,
    "",
  ].join("\r\n");

  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: payload,
    },
  );
  const created = await response.json().catch(() => ({}));
  if (!response.ok || !created.id) {
    const error = new Error("Google Drive did not create the document.");
    error.status = 502;
    throw error;
  }

  const email = String(shareWith || "").trim();
  if (email) {
    await fetch(`https://www.googleapis.com/drive/v3/files/${created.id}/permissions?sendNotificationEmail=false`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role: "writer", type: "user", emailAddress: email }),
    }).catch(() => null);
  }

  return {
    id: created.id,
    name: created.name || title,
    url: created.webViewLink || `https://docs.google.com/document/d/${created.id}/edit`,
  };
}

module.exports = { createGoogleDoc, googleConfigured };
