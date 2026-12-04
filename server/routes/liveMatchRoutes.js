import express from "express";
import LiveMatch from "../models/LiveMatch.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
const joinableStatuses = ["waiting", "in-progress"];

router.post("/join", protect, async (req, res) => {
  const code = req.body?.code;

  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  const player = {
    id: String(req.user._id),
    name: req.user.fullName,
  };

  try {
    let match = await LiveMatch.findOneAndUpdate(
      {
        code,
        status: { $in: joinableStatuses },
        "players.id": { $ne: player.id },
      },
      { $push: { players: player } },
      { returnDocument: "after" }
    );

    if (!match) {
      match = await LiveMatch.findOne({ code });

      if (!match) {
        return res.status(404).json({ ok: false, error: "invalid" });
      }

      if (!joinableStatuses.includes(match.status)) {
        return res.status(409).json({ ok: false, error: "ended" });
      }

      if (!match.players.some((p) => p.id === player.id)) {
        return res.status(409).json({ ok: false, error: "retry" });
      }
    }

    return res.json({
      ok: true,
      match: {
        id: String(match._id),
        code: match.code,
        title: match.title,
        hostId: match.hostId,
        status: match.status,
        players: match.players,
      },
    });
  } catch (error) {
    console.error("Live match join failed:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

export default router;