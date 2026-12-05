// Checks one quiz question from the request body (manual or AI-generated).
// Returns { error } with a message for the user, or { value } with the cleaned question.
// The Quiz model checks the same rules again when saving.

const KNOWLEDGE_TYPES = ["factual", "conceptual", "procedural", "metacognitive"];
const BLOOM_LEVELS = ["remember", "understand", "apply", "analyze"];

const isText = (value) => typeof value === "string" && value.trim() !== "";

function validateQuizQuestion(body, { source = "manual" } = {}) {
  if (body == null || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Please provide a question object." };
  }

  const { question, options, correctAnswer } = body;

  if (!isText(question)) {
    return { error: "Question text is required." };
  }
  if (question.trim().length > 500) {
    return { error: "Question text cannot exceed 500 characters." };
  }

  if (!Array.isArray(options) || (options.length !== 2 && options.length !== 4)) {
    return { error: "A question needs either 2 or 4 options." };
  }
  if (!options.every(isText)) {
    return { error: "Options cannot be empty." };
  }
  const cleanOptions = options.map((option) => option.trim());
  if (cleanOptions.some((option) => option.length > 200)) {
    return { error: "Options cannot exceed 200 characters." };
  }
  if (new Set(cleanOptions.map((option) => option.toLowerCase())).size !== cleanOptions.length) {
    return { error: "Options must be different from each other." };
  }

  // Exactly one correct answer: the index of one option
  if (!Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer >= cleanOptions.length) {
    return { error: "Choose the correct answer." };
  }

  const value = {
    question: question.trim(),
    options: cleanOptions,
    correctAnswer,
    source,
  };

  if (body.explanation !== undefined && body.explanation !== null) {
    if (typeof body.explanation !== "string") return { error: "Explanation must be text." };
    if (body.explanation.trim().length > 1000) {
      return { error: "Explanation cannot exceed 1000 characters." };
    }
    value.explanation = body.explanation.trim();
  }

  if (body.timeLimitSeconds !== undefined && body.timeLimitSeconds !== null) {
    const time = body.timeLimitSeconds;
    if (!Number.isInteger(time) || time < 5 || time > 300) {
      return { error: "Time limit must be between 5 and 300 seconds." };
    }
    value.timeLimitSeconds = time;
  }

  if (body.points !== undefined && body.points !== null) {
    const points = body.points;
    if (!Number.isInteger(points) || points < 1 || points > 100) {
      return { error: "Points must be a whole number between 1 and 100." };
    }
    value.points = points;
  }

  // AI details: kept only for AI questions, ignored if invalid
  if (source === "ai") {
    if (KNOWLEDGE_TYPES.includes(body.knowledgeType)) value.knowledgeType = body.knowledgeType;
    if (BLOOM_LEVELS.includes(body.bloomLevel)) value.bloomLevel = body.bloomLevel;
    if (typeof body.sourceQuote === "string") value.sourceQuote = body.sourceQuote.trim().slice(0, 1000);
  }

  return { value };
}

export default validateQuizQuestion;
