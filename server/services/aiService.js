/**
 * services/aiService.js
 * Pure JavaScript AI prediction engine for the PDS system.
 *
 * All functions are synchronous or async-safe and return plain objects
 * that controllers can pass directly to the API response.
 *
 * Modules:
 *  1. Sentiment analysis      – classify citizen feedback comments
 *  2. Crowd prediction        – predict congestion per slot
 *  3. Slot recommendation     – recommend least-crowded slot
 *  4. Demand prediction       – forecast when stock will run out
 *  5. Vendor ranking          – score vendors for recommendation
 */

const Token = require('../models/Token');
const Vendor = require('../models/Vendor');

// ──────────────────────────────────────────────────────────────────────────────
// 1. SENTIMENT ANALYSIS
// ──────────────────────────────────────────────────────────────────────────────

/** Weighted keyword sets for simple lexicon-based sentiment */
const POSITIVE_WORDS = [
  'good', 'great', 'excellent', 'amazing', 'wonderful', 'happy',
  'satisfied', 'helpful', 'clean', 'fast', 'fresh', 'best',
  'perfect', 'awesome', 'thanks', 'appreciate',
];
const NEGATIVE_WORDS = [
  'bad', 'worst', 'terrible', 'horrible', 'poor', 'slow',
  'dirty', 'rude', 'unhappy', 'late', 'fraud', 'corrupt',
  'shortage', 'missing', 'cheat', 'unfair', 'waste',
];

/**
 * Analyses a comment string and returns sentiment + score.
 *
 * @param {string} comment   - Raw text from user feedback
 * @param {number} rating    - Numeric rating 1–5 (boosts accuracy)
 * @returns {{ sentiment: 'positive'|'neutral'|'negative', score: number }}
 */
function analyzeSentiment(comment = '', rating = null) {
  const lower = comment.toLowerCase();
  const words = lower.split(/\W+/);

  let positiveHits = 0;
  let negativeHits = 0;

  words.forEach((w) => {
    if (POSITIVE_WORDS.includes(w)) positiveHits++;
    if (NEGATIVE_WORDS.includes(w)) negativeHits++;
  });

  // Incorporate rating bias
  let ratingBias = 0;
  if (rating !== null) {
    if (rating >= 4) ratingBias = 1;
    else if (rating <= 2) ratingBias = -1;
  }

  const netScore = positiveHits - negativeHits + ratingBias;
  const totalHits = positiveHits + negativeHits + Math.abs(ratingBias) || 1;
  const confidence = Math.min(Math.abs(netScore) / totalHits, 1);

  let sentiment;
  if (netScore > 0) sentiment = 'positive';
  else if (netScore < 0) sentiment = 'negative';
  else sentiment = 'neutral';

  return { sentiment, score: parseFloat(confidence.toFixed(2)) };
}

// ──────────────────────────────────────────────────────────────────────────────
// 2. CROWD PREDICTION
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Predicts crowd level for a given vendor and slot based on today's bookings.
 *
 * @param {string} vendorId
 * @param {string} slot       - e.g. "09:00-10:00"
 * @returns {Promise<{ level: 'High'|'Medium'|'Low', count: number }>}
 */
async function predictCrowd(vendorId, slot) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const count = await Token.countDocuments({
    vendorId,
    slot,
    status: { $in: ['pending', 'serving'] },
    createdAt: { $gte: today, $lt: tomorrow },
  });

  let level;
  if (count > 50) level = 'High';
  else if (count > 20) level = 'Medium';
  else level = 'Low';

  return { level, count };
}

// ──────────────────────────────────────────────────────────────────────────────
// 3. SLOT RECOMMENDATION
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Returns the recommended (least crowded) slot for a vendor.
 *
 * @param {string} vendorId
 * @returns {Promise<{ bestSlot: string, predictions: Array }>}
 */
async function recommendSlot(vendorId) {
  const vendor = await Vendor.findOne({ vendorId }).lean();
  if (!vendor) throw new Error(`Vendor ${vendorId} not found`);

  const predictions = await Promise.all(
    vendor.slots.map(async (slot) => {
      const crowd = await predictCrowd(vendorId, slot);
      return { slot, ...crowd };
    })
  );

  // Sort by count ascending — least crowded first
  predictions.sort((a, b) => a.count - b.count);
  const bestSlot = predictions[0].slot;

  return { bestSlot, predictions };
}

// ──────────────────────────────────────────────────────────────────────────────
// 4. DEMAND PREDICTION
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Average daily consumption per item (kg) per completed token.
 * Adjust these constants based on real data.
 */
const AVG_DAILY_CONSUMPTION = {
  rice: 5,
  wheat: 4,
  sugar: 1,
  kerosene: 2,
  dal: 1.5,
};

/**
 * Predicts how many days each stock item will last for a vendor.
 *
 * @param {string} vendorId
 * @returns {Promise<Array<{ item, currentStock, dailyUsage, daysLeft, alert }>>}
 */
async function predictDemand(vendorId) {
  const vendor = await Vendor.findOne({ vendorId }).lean();
  if (!vendor) throw new Error(`Vendor ${vendorId} not found`);

  // Count average daily tokens in the past 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const completedCount = await Token.countDocuments({
    vendorId,
    status: 'completed',
    createdAt: { $gte: sevenDaysAgo },
  });

  const avgDailyTokens = Math.max(completedCount / 7, 1);

  const predictions = Object.keys(AVG_DAILY_CONSUMPTION).map((item) => {
    const currentStock = vendor.stock[item] || 0;
    const dailyUsage = parseFloat(
      (AVG_DAILY_CONSUMPTION[item] * avgDailyTokens).toFixed(2)
    );
    const daysLeft = dailyUsage > 0 ? Math.floor(currentStock / dailyUsage) : Infinity;

    let alert = null;
    if (daysLeft === 0) alert = `⚠️ ${item} is OUT OF STOCK`;
    else if (daysLeft <= 2) alert = `⚠️ ${item} will run out in ${daysLeft} day(s)`;
    else if (daysLeft <= 5) alert = `ℹ️ ${item} will run out in ~${daysLeft} days`;

    return {
      item,
      currentStock,
      dailyUsage,
      daysLeft: daysLeft === Infinity ? 'N/A' : daysLeft,
      alert,
    };
  });

  return predictions;
}

// ──────────────────────────────────────────────────────────────────────────────
// 5. VENDOR RECOMMENDATION (AI RANKING)
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Scores and ranks all active vendors for a citizen.
 * Scoring factors:
 *   - Rating (40%)
 *   - Available stock depth (40%)
 *   - Current crowd level (20% — lower is better)
 *
 * @returns {Promise<Array<Vendor & { aiScore: number }>>}
 */
async function getRecommendedVendors() {
  const vendors = await Vendor.find({ isActive: true }).lean();

  const scored = await Promise.all(
    vendors.map(async (v) => {
      // Rating score (0–10)
      const ratingScore = ((v.rating || 0) / 5) * 10;

      // Stock score: average fill % across items (0–10)
      const stockItems = ['rice', 'wheat', 'sugar'];
      const MAX_STOCK = 500; // baseline reference
      const stockScore =
        (stockItems.reduce((sum, item) => sum + Math.min((v.stock[item] || 0) / MAX_STOCK, 1), 0) /
          stockItems.length) *
        10;

      // Crowd score: use the first slot as representative
      const firstSlot = (v.slots || [])[0] || '09:00-10:00';
      const crowd = await predictCrowd(v.vendorId, firstSlot);
      const crowdPenalty = crowd.level === 'High' ? 4 : crowd.level === 'Medium' ? 2 : 0;

      const aiScore = parseFloat(
        (ratingScore * 0.4 + stockScore * 0.4 - crowdPenalty * 0.2).toFixed(2)
      );

      return { ...v, aiScore, crowdLevel: crowd.level };
    })
  );

  // Sort by aiScore descending
  scored.sort((a, b) => b.aiScore - a.aiScore);
  return scored;
}

module.exports = {
  analyzeSentiment,
  predictCrowd,
  recommendSlot,
  predictDemand,
  getRecommendedVendors,
};
