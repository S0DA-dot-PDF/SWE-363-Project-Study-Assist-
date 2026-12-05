// Scores an attempt against the quiz's current questions.
// - Questions removed from the quiz since the attempt started are ignored.
// - Questions added since then count as unanswered.
// Returns the answer snapshots (in quiz order) and the totals, ready to save on the attempt.
const scoreAttempt = (quizQuestions, savedAnswers) => {
  const selectedById = new Map(
    savedAnswers.map((answer) => [String(answer.questionId), answer])
  );

  let score = 0;
  let maxScore = 0;
  let correctCount = 0;

  const answers = quizQuestions.map((question) => {
    const saved = selectedById.get(String(question._id));
    const selected = saved ? saved.selected : null;
    const isCorrect = selected !== null && selected === question.correctAnswer;
    const pointsEarned = isCorrect ? question.points : 0;

    score += pointsEarned;
    maxScore += question.points;
    if (isCorrect) correctCount += 1;

    return {
      questionId: question._id,
      selected,
      answeredAt: saved ? saved.answeredAt : null,
      question: question.question,
      options: [...question.options],
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      isCorrect,
      pointsEarned,
      pointsPossible: question.points,
    };
  });

  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

  return { answers, score, maxScore, correctCount, percentage };
};

export default scoreAttempt;
