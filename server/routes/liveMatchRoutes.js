import express from "express";
import LiveMatch from "../models/LiveMatch.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { randomInt } from "node:crypto";
import Quiz from "../models/Quiz.js";
import { scoreLiveAnswer } from "../utils/scoreLiveAnswer.js";

const router = express.Router();
const joinableStatuses = ["waiting", "in-progress"];

function questionDeadline(question) {
  return new Date(Date.now() + (question.timeLimitSeconds ?? 30) * 1000);
}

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

router.get("/hostable-quizzes", protect, authorizeRoles("educator"), async (req, res) => {
  try {
    const quizzes = await Quiz.find({
      ownerId: req.user._id,
      status: "published",
    }).select("title").sort({ title: 1 }).lean();

    return res.json({ ok: true, quizzes });
  } catch (error) {
    console.error("Could not list hostable quizzes:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

router.post("/", protect, authorizeRoles("educator"), async (req, res) => {
  const { quizId } = req.body ?? {};
  if (typeof quizId !== "string" || !/^[a-f0-9]{24}$/i.test(quizId)) {
    return res.status(400).json({ ok: false, error: "invalid-quiz" });
  }

  try {
    const quiz = await Quiz.findOne({
      _id: quizId,
      ownerId: req.user._id,
      status: "published",
    }).select("title").lean();

    if (!quiz) {
      return res.status(404).json({ ok: false, error: "quiz-not-found" });
    }

    const match = await LiveMatch.create({
      code: String(randomInt(100000, 1000000)),
      title: quiz.title,
      quizId: quiz._id,
      hostId: String(req.user._id),
      hostName: req.user.fullName,
      status: "waiting",
      players: [],
    });

    return res.status(201).json({
      ok: true,
      match: { id: String(match._id), code: match.code },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ ok: false, error: "retry" });
    }

    console.error("Could not create live match:", error.message);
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

router.post("/:id/start", protect, authorizeRoles("educator"), async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  try {
    const hostId = String(req.user._id);
    const match = await LiveMatch.findOne({ _id: id, hostId })
      .select("quizId")
      .lean();

    if (!match) {
      return res.status(404).json({ ok: false, error: "not-found" });
    }

    const quiz = match.quizId && await Quiz.findOne({
      _id: match.quizId,
      ownerId: req.user._id,
      status: "published",
      "questions.0": { $exists: true },
    }).select("questions.timeLimitSeconds").lean();

    if (!quiz) {
      return res.status(409).json({ ok: false, error: "quiz-unavailable" });
    }

    const result = await LiveMatch.updateOne(
      { _id: id, hostId, status: "waiting", "players.0": { $exists: true } },
      { $set: {status: "in-progress",
                     questionIndex: 0,
                     questionEndsAt: questionDeadline(quiz.questions[0]),} }
    );

    if (!result.matchedCount) {
      return res.status(409).json({ ok: false, error: "not-ready" });
    }

    return res.json({ ok: true });
  } catch (error) {
    console.error("Could not start live match:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

router.get("/:id/current-question", protect, async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  try {
    const userId = String(req.user._id);
    const match = await LiveMatch.findOne({
      _id: id,
      $or: [{ hostId: userId }, { "players.id": userId }],
    }).select("quizId status answers questionIndex questionEndsAt").lean();

    if (!match) {
      return res.status(404).json({ ok: false, error: "not-found" });
    }

    if (match.status === "finished") {
      return res.json({ ok: true, status: "finished" });
    }

    if (match.status !== "in-progress" || !match.quizId) {
      return res.status(409).json({ ok: false, error: "not-started" });
    }

    const quiz = await Quiz.findById(match.quizId).select("questions").lean();
    const questionIndex = match.questionIndex ?? 0;
    const question = quiz?.questions?.[questionIndex];

    if (!question) {
      return res.status(404).json({ ok: false, error: "question-not-found" });
    }

    return res.json({
      ok: true,
      status: match.status,
      questionIndex,
      totalQuestions: quiz.questions.length,
      questionEndsAt: match.questionEndsAt ?? null,
      serverNow: Date.now(),
      question: {
        id: String(question._id),
        text: question.question,
        options: question.options,
        timeLimitSeconds: question.timeLimitSeconds,
        points: question.points,
      },
      myAnswer: match.answers?.find(
        (answer) => answer.playerId === userId &&
          answer.questionId === String(question._id)
      )?.optionIndex ?? null,
    });
  } catch (error) {
    console.error("Could not load live question:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});
router.post("/:id/answers", protect, authorizeRoles("student"), async (req, res) => {
  const { id } = req.params;
  const { questionId, optionIndex } = req.body ?? {};

  if (!/^[a-f0-9]{24}$/i.test(id) || typeof questionId !== "string") {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  const playerId = String(req.user._id);

  try {
    const match = await LiveMatch.findOne({
      _id: id,
      status: "in-progress",
      "players.id": playerId,
    }).select("quizId questionIndex").lean();

    if (!match?.quizId) {
      return res.status(404).json({ ok: false, error: "match-not-found" });
    }

    const quiz = await Quiz.findById(match.quizId).select("questions").lean();
    const questionIndex = match.questionIndex ?? 0;
    const question = quiz?.questions?.[questionIndex];

    if (!question || String(question._id) !== questionId) {
      return res.status(409).json({ ok: false, error: "question-changed" });
    }

    const answer = scoreLiveAnswer(question, optionIndex);
    if (!answer.ok) {
      return res.status(400).json(answer);
    }

    const result = await LiveMatch.updateOne(
      {
          _id: id,
          status: "in-progress",
          "players.id": playerId,
          questionIndex,
          questionEndsAt: { $gt: new Date() },
          answers: { $not: { $elemMatch: { playerId, questionId } } },
        },
        { $push: { answers: { playerId, questionId, optionIndex, points: answer.points } } }
      );

    if (!result.modifiedCount) {
      return res.status(409).json({ ok: false, error: "answer-not-accepted" });
    }

    return res.status(201).json({ ok: true });
  } catch (error) {
    console.error("Could not save live answer:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

router.post("/:id/progress", protect, authorizeRoles("educator"), async (req, res) => {
  const { id } = req.params;
  const { action, questionIndex } = req.body ?? {};

  if (
    !/^[a-f0-9]{24}$/i.test(id) ||
    !["next", "finish"].includes(action) ||
    !Number.isInteger(questionIndex) ||
    questionIndex < 0
  ) {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  const filter = {
    _id: id,
    hostId: String(req.user._id),
    status: "in-progress",
    questionIndex,
  };

  try {
    let changes = { status: "finished", questionEndsAt: null };

    if (action === "next") {
      const match = await LiveMatch.findOne(filter).select("quizId").lean();
      if (!match) {
        return res.status(409).json({ ok: false, error: "match-changed" });
      }

      const quiz = await Quiz.findById(match.quizId)
        .select("questions.timeLimitSeconds")
        .lean();
      const next = quiz?.questions?.[questionIndex + 1];

      if (!next) {
        return res.status(409).json({ ok: false, error: "no-next-question" });
      }

      changes = {
        questionIndex: questionIndex + 1,
        questionEndsAt: questionDeadline(next),
      };
    }

    const result = await LiveMatch.updateOne(filter, { $set: changes });
    if (!result.modifiedCount) {
      return res.status(409).json({ ok: false, error: "match-changed" });
    }

    return res.json({ ok: true });
  } catch (error) {
    console.error("Could not update live match:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

router.get("/:id/results", protect, async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ ok: false, error: "invalid" });
  }

  const userId = String(req.user._id);

  try {
    const match = await LiveMatch.findOne({
      _id: id,
      $or: [{ hostId: userId }, { "players.id": userId }],
   }).select("title hostId status players answers quizId").lean();

    if (!match) {
      return res.status(404).json({ ok: false, error: "not-found" });
    }

    if (match.status !== "finished") {
      return res.status(409).json({ ok: false, error: "not-finished" });
    }

    const totals = new Map();
    for (const answer of match.answers ?? []) {
      const total = totals.get(answer.playerId) ?? { points: 0, answered: 0 };
      total.points += answer.points;
      total.answered += 1;
      totals.set(answer.playerId, total);
    }

    const standings = match.players
      .map((player) => ({
        id: player.id,
        name: player.name,
        ...(totals.get(player.id) ?? { points: 0, answered: 0 }),
      }))
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));

    let rank = 0;
    standings.forEach((player, index) => {
      if (index === 0 || player.points !== standings[index - 1].points) {
        rank = index + 1;
      }
      player.rank = rank;
    });

    if (String(match.hostId) === userId) {
      const quiz = match.quizId
        ? await Quiz.findById(match.quizId)
            .select("questions")
            .lean()
        : null;

      const votesByQuestion = new Map();

      for (const { questionId, optionIndex } of match.answers ?? []) {
        const key = String(questionId);
        if (!votesByQuestion.has(key)) votesByQuestion.set(key, new Map());

        const votes = votesByQuestion.get(key);
        votes.set(optionIndex, (votes.get(optionIndex) ?? 0) + 1);
      }

      const questionStats = (quiz?.questions ?? []).map((question) => {
        const id = String(question._id);
        const votes = votesByQuestion.get(id);

        return {
          id,
          text: question.question,
          options: question.options,
          correctIndex: question.correctAnswer,
          counts: question.options.map((_, index) => votes?.get(index) ?? 0),
        };
      });

      return res.json({ ok: true, title: match.title, standings, questionStats });
    }

    const { points, answered, rank: studentRank } =
      standings.find((player) => player.id === userId);

    return res.json({
      ok: true,
      title: match.title,
      result: { points, answered, rank: studentRank },
    });
  } catch (error) {
    console.error("Could not load live match results:", error.message);
    return res.status(500).json({ ok: false, error: "server" });
  }
});

export default router;