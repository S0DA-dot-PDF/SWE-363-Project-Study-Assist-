import validateQuizQuestion from "./validateQuizQuestion.js";

// Checks that a quiz is complete enough to publish.
// Returns an error message for the user, or null when the quiz can be published.
function validateQuizForPublish(quiz) {
  if (!quiz.title || quiz.title.trim() === "") {
    return "Add a title before publishing.";
  }

  if (quiz.questions.length === 0) {
    return "Add at least one question before publishing.";
  }

  // Every question must be complete (text, 2 or 4 options, one correct answer)
  for (let index = 0; index < quiz.questions.length; index++) {
    const question = quiz.questions[index];
    const { error } = validateQuizQuestion({
      question: question.question,
      options: question.options,
      correctAnswer: question.correctAnswer,
    });
    if (error) {
      return `Question ${index + 1}: ${error}`;
    }
  }

  // A quiz whose end date has already passed could never be played
  if (quiz.availableUntil && quiz.availableUntil <= new Date()) {
    return "The end date has already passed. Change it before publishing.";
  }

  if (quiz.availableFrom && quiz.availableUntil && quiz.availableUntil <= quiz.availableFrom) {
    return "The end date must be after the start date.";
  }

  return null;
}

export default validateQuizForPublish;
