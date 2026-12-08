const MINUTE_MS = 60_000;

const RATE_RESPONSE = {
  success: false,
  code: 'VOICE_RATE',
  message: 'Too many voice searches too quickly. Please wait a minute.',
};

const LIMIT_RESPONSE = {
  success: false,
  code: 'VOICE_LIMIT',
  message: 'Voice limit reached for today. Please type your search.',
};

let currentUtcDay = new Date().toISOString().slice(0, 10);
let globalDailyCount = 0;
const userDailyCounts = new Map();
const userMinuteTimestamps = new Map();

function parseCap(envValue, fallback) {
  const n = Number.parseInt(envValue, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function resetDailyIfNeeded(nowMs) {
  const today = new Date(nowMs).toISOString().slice(0, 10);
  if (today !== currentUtcDay) {
    currentUtcDay = today;
    globalDailyCount = 0;
    userDailyCounts.clear();
  }
}

function pruneMinuteMap(nowMs) {
  const cutoff = nowMs - MINUTE_MS;
  for (const [uid, timestamps] of userMinuteTimestamps.entries()) {
    const fresh = timestamps.filter((t) => t > cutoff);
    if (fresh.length === 0) {
      userMinuteTimestamps.delete(uid);
    } else if (fresh.length !== timestamps.length) {
      userMinuteTimestamps.set(uid, fresh);
    }
  }
}

function getFreshUserTimestamps(userId, nowMs) {
  const cutoff = nowMs - MINUTE_MS;
  const existing = userMinuteTimestamps.get(userId);
  if (!existing) return [];
  const fresh = existing.filter((t) => t > cutoff);
  if (fresh.length === 0) {
    userMinuteTimestamps.delete(userId);
  } else if (fresh.length !== existing.length) {
    userMinuteTimestamps.set(userId, fresh);
  }
  return fresh;
}

function voiceLimiter(req, res, next) {
  const nowMs = Date.now();
  resetDailyIfNeeded(nowMs);

  if (userMinuteTimestamps.size > 500) {
    pruneMinuteMap(nowMs);
  }

  const userId = String(req.user && req.user.userId ? req.user.userId : '');
  const maxPerMinute = parseCap(process.env.VOICE_PER_MIN, 10);
  const userDailyCap = parseCap(process.env.VOICE_USER_DAILY_CAP, 30);
  const globalDailyCap = parseCap(process.env.VOICE_DAILY_CAP, 90);

  const recentTimestamps = getFreshUserTimestamps(userId, nowMs);
  const userDaily = userDailyCounts.get(userId) || 0;

  if (recentTimestamps.length >= maxPerMinute) {
    return res.status(429).json(RATE_RESPONSE);
  }

  if (userDaily >= userDailyCap || globalDailyCount >= globalDailyCap) {
    return res.status(429).json(LIMIT_RESPONSE);
  }

  return next();
}

voiceLimiter.record = function record(userId) {
  const nowMs = Date.now();
  resetDailyIfNeeded(nowMs);

  const key = String(userId || '');
  const fresh = getFreshUserTimestamps(key, nowMs);
  fresh.push(nowMs);
  userMinuteTimestamps.set(key, fresh);

  userDailyCounts.set(key, (userDailyCounts.get(key) || 0) + 1);
  globalDailyCount += 1;
};

module.exports = voiceLimiter;
