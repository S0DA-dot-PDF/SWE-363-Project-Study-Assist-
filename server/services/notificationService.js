import Notification from "../models/Notification.js";
import User from "../models/User.js";

export function createNotification({ recipient, type, message, eventKey }) {
  return Notification.updateOne(
    { recipient, eventKey },
    { $setOnInsert: { recipient, type, message, eventKey } },
    { upsert: true, runValidators: true }
  );
}
export async function notifyLibraryStudentsOfQuiz({
  quizId,
  library,
  educatorName,
}) {
  const students = await User.find({
    _id: { $in: library.memberIds },
    role: "student",
  }).select("_id").lean();

  await Promise.all(
    students.map((student) =>
      createNotification({
        recipient: student._id,
        type: "quiz-published",
        message: `${educatorName} has posted a quiz.`,
        eventKey: `quiz-published:${quizId}`,
      })
    )
  );
}
