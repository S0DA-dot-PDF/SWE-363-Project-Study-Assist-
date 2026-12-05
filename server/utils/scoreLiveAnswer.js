export function scoreLiveAnswer(question, selectedOption) {
  if (
    !Number.isInteger(selectedOption) ||
    selectedOption < 0 ||
    selectedOption >= question.options.length
  ) {
    return { ok: false, error: "invalid-option" };
  }

  const correct = selectedOption === question.correctAnswer;
  return { ok: true, correct, points: correct ? question.points : 0 };
}
