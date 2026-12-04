// server/aiLogic/middleware/aiRateLimit.js
// Limits how many AI requests each user can make per day, so one person cannot use up
// the whole project's Gemini quota. Must run AFTER the auth middleware (needs req.user).
//
// Counts are kept in memory, so they reset when the server restarts.
// That is fine for development; later the count can be stored in MongoDB.

const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT_PER_USER) || 30;
const usage = new Map(); // userId -> { day, count }

export const aiRateLimit = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }


  
  const userId = String(req.user._id);
  const today = new Date().toISOString().slice(0, 10);
  const entry = usage.get(req.user.id);
  const record = entry && entry.day === today ? entry : { day: today, count: 0 };

  if (record.count >= DAILY_LIMIT) {
    return res.status(429).json({
      success: false,
      code: 'USER_AI_LIMIT',
      message: "You have reached today's AI limit. Please try again tomorrow.",
    });
  }

  record.count++;
  usage.set(req.user.id, record);
  next();
};
