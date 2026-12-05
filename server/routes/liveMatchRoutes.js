import express from "express";
import LiveMatch from "../models/LiveMatch.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";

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

/*This lets the host or a student who already joined reopen the lobby after refreshing. A signed-in user who never joined can’t read the player list just by knowing the lobby ID.*/
router.get("/:id", protect, async (req, res) => {
  const { id } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  const userId = String(req.user._id);

  try {
    const match = await LiveMatch.findOne({
      _id: id,
      $or: [{ hostId: userId }, { "players.id": userId }],
    }).select("code title hostId hostName status players").lean();

    if (!match) {
      return res.status(404).json({ ok: false, error: "not-found" });
    }

    return res.json({
      ok: true,
      viewerId: userId,
      match: {
        id: String(match._id),
        code: match.code,
        title: match.title,
        hostId: match.hostId,
        hostName: match.hostName,
        status: match.status,
        players: match.players,
      },
    });
  } catch (error) {
    console.error("Could not load live match:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

router.delete("/:id/players/me", protect, async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  try {
    await LiveMatch.updateOne(
      { _id: id, status: { $in: joinableStatuses } },
      { $pull: { players: { id: String(req.user._id) } } }
    );

    return res.json({ ok: true });
  } catch (error) {
    console.error("Could not leave live match:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

router.post("/:id/cancel", protect, authorizeRoles("educator"), async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  try {
    const result = await LiveMatch.updateOne(
      { _id: id, hostId: String(req.user._id), status: "waiting" },
      { $set: { status: "cancelled" } }
    );

    if (!result.matchedCount) {
      return res.status(404).json({ ok: false, error: "not-found" });
    }

    return res.json({ ok: true });
  } catch (error) {
    console.error("Could not cancel live match:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

export default router;