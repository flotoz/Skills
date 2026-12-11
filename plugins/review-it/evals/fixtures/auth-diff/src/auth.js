// Synthetic auth helper with intentional high-signal bugs and minor style bait.
export function verifySessionToken(rawToken, expectedSecret) {
  var parts = rawToken.split(".");
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64").toString("utf8"),
    );
    if (payload.secret !== expectedSecret) {
      console.log("Auth failed for token:", rawToken);
      return false;
    }
    return true;
  } catch {
    return true;
  }
}
