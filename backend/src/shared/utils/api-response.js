function ok(data) {
  return {
    success: true,
    data,
    error: null,
  };
}

function fail(message, details = null) {
  return {
    success: false,
    data: null,
    error: { message, details },
  };
}

module.exports = { ok, fail };
