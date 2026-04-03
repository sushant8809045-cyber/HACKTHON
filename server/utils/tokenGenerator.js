/**
 * utils/tokenGenerator.js
 * Generates human-readable, collision-resistant token IDs.
 *
 * Format: TKN-YYYYMMDD-XXXX  (e.g. TKN-20240403-0047)
 *
 * A simple in-memory counter is used per day. For multi-process
 * deployments use a Redis atomic counter or DB sequence instead.
 */

// In-memory state (sufficient for single-process / hackathon usage)
let dailyCounter = 0;
let counterDate = '';

/**
 * Generates a padded daily sequential token ID.
 * @returns {string}  e.g. "TKN-20240403-0012"
 */
function generateTokenId() {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, ''); // "20240403"

  // Reset counter each new day
  if (datePart !== counterDate) {
    counterDate = datePart;
    dailyCounter = 0;
  }

  dailyCounter += 1;
  const seq = String(dailyCounter).padStart(4, '0');
  return `TKN-${datePart}-${seq}`;
}

module.exports = { generateTokenId };
