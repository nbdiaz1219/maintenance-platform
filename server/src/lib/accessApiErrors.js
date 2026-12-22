/**
 * Structured API errors for access-request flows.
 * Clients should branch on `code`, not brittle message strings.
 */
function accessError(status, code, message, details) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  if (details !== undefined) error.details = details;
  return error;
}

function sendAccessError(res, error) {
  if (!error?.status) return false;
  const body = { error: error.message, code: error.code || "ACCESS_REQUEST_ERROR" };
  if (error.details !== undefined) body.details = error.details;
  res.status(error.status).json(body);
  return true;
}

module.exports = {
  accessError,
  sendAccessError,
};
