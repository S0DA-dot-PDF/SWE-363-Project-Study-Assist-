// server/aiLogic/services/ai/tutor.js
// Tutor chat for a quiz question the student answered wrongly.
//
// Flow:
//   startExplainChat(context)          -> rich first explanation (1 request)
//   continueChat(session, { mode })    -> button reply, practice question, or typed answer (1 request each)
//   After `maxFollowUps` follow-ups the chat is closed; the student can start a new one.
//
// This file does not save anything. It receives the chat `session` and returns the updated
// one; the controller saves it (ChatSession model) between requests.

const aiConfig = require('../../../config/ai');
const { callGemini } = require('./geminiClient');
const { loadPrompt, fill } = require('./promptLoader');
const { TUTOR_EXPLAIN_SCHEMA, TUTOR_REPLY_SCHEMA, TUTOR_PRACTICE_SCHEMA } = require('./schemas');
const { isText, arrangeOptions } = require('./checks');
const { estimateTimeLimit } = require('./timing');
const { AiServiceError, badOutput } = require('./errors');

const BUTTONS = [
  { mode: 'simpler', label: 'Simpler please' },
  { mode: 'example', label: 'Give an example' },
  { mode: 'why-wrong', label: 'Why is my answer wrong?' },
  { mode: 'quiz-me', label: 'Quiz me on this' },
];
const MODES = [...BUTTONS.map((b) => b.mode), 'question']; // 'question' = typed message
const LETTERS = ['A', 'B', 'C', 'D'];

// ---------- Input checks ----------

function invalid(message, code) {
    return new AiServiceError(message, 400, code);
}

function isIndex(value) {
  return Number.isInteger(value) && value >= 0 && value <= 3;
}

/**
 * The quiz question the chat is about.
 * sourceQuote and explanation are optional (manually written questions may not have them).
 */
function checkContext(context) {
  if (!context || typeof context !== 'object') throw invalid('Question details are required.', 'CONTEXT_MISSING');
  const { question, options, correctAnswer, studentAnswer, sourceQuote, explanation } = context;

  if (!isText(question)) throw invalid('Question text is required.', 'QUESTION_MISSING');
  if (!Array.isArray(options) || (options.length !== 2 && options.length !== 4) || !options.every(isText)) {
    throw invalid('The question must have 2 or 4 options.', 'INVALID_OPTIONS');
  }
  const isOption = (value) => Number.isInteger(value) && value >= 0 && value < options.length;
  if (!isOption(correctAnswer) || !isOption(studentAnswer)) {
    throw invalid('correctAnswer and studentAnswer must be one of the options.', 'INVALID_ANSWER_INDEX');
  }
  if (correctAnswer === studentAnswer) {
    throw invalid('This answer was correct, so there is nothing to explain.', 'ANSWER_WAS_CORRECT');
  }

  return {
    question: question.trim(),
    options: options.map((o) => o.trim()),
    correctAnswer,
    studentAnswer,
    sourceQuote: isText(sourceQuote) ? sourceQuote.trim() : '',
    explanation: isText(explanation) ? explanation.trim() : '',
  };
}

function checkMessage(message) {
  if (!isText(message)) throw invalid('Please type a question.', 'MESSAGE_MISSING');
  const clean = message.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  const max = aiConfig.chat.messageMaxChars;
  if (clean.length > max) throw invalid(`Message is too long (maximum ${max} characters).`, 'MESSAGE_TOO_LONG');
  return clean;
}

function checkSession(session) {
  if (!session || !session.context || !Array.isArray(session.messages) || session.messages.length === 0) {
    throw invalid('Chat not found or not started.', 'CHAT_INVALID');
  }
}

// ---------- Text helpers ----------

function option(ctx, index) {
  return `${LETTERS[index]}) ${ctx.options[index]}`;
}

function contextText(ctx) {
  return [
    `Question: ${ctx.question}`,
    `Options:\n${ctx.options.map((_, i) => option(ctx, i)).join('\n')}`,
    `Correct answer: ${option(ctx, ctx.correctAnswer)}`,
    `Student's answer: ${option(ctx, ctx.studentAnswer)}`,
    `Source quote: ${ctx.sourceQuote || 'none'}`,
  ].join('\n');
}

function historyText(messages) {
  return messages
    .slice(-aiConfig.chat.historyWindow)
    .map((m) => `${m.role === 'student' ? 'Student' : 'Tutor'}: ${m.text}`)
    .join('\n');
}

function explanationText(e) {
  return [
    e.correctReason,
    e.yourAnswer,
    ...e.otherOptions.map((o) => `${o.option}: ${o.why}`),
    `Example: ${e.example}`,
    `Remember: ${e.takeaway}`,
  ].join('\n');
}

function cleanFollowUps(list) {
  return Array.isArray(list) ? list.filter(isText).map((f) => f.trim()).slice(0, 3) : [];
}

// ---------- Output cleaning ----------

function cleanExplanation(data) {
  if (
    !data ||
    !isText(data.correctReason) ||
    !isText(data.yourAnswer) ||
    !isText(data.example) ||
    !isText(data.takeaway) ||
    !Array.isArray(data.otherOptions)
  ) {
    throw badOutput();
  }
  return {
    correctReason: data.correctReason.trim(),
    yourAnswer: data.yourAnswer.trim(),
    otherOptions: data.otherOptions
      .filter((o) => o && isText(o.option) && isText(o.why))
      .map((o) => ({ option: o.option.trim(), why: o.why.trim() })),
    example: data.example.trim(),
    takeaway: data.takeaway.trim(),
    followUps: cleanFollowUps(data.followUps),
  };
}

function cleanReply(data) {
  if (!data || !isText(data.reply)) throw badOutput();
  return { text: data.reply.trim(), offTopic: data.offTopic === true, followUps: cleanFollowUps(data.followUps) };
}

function cleanPractice(data) {
  const ok =
    data &&
    isText(data.question) &&
    Array.isArray(data.options) &&
    data.options.length === 4 &&
    data.options.every(isText) &&
    new Set(data.options.map((o) => o.trim().toLowerCase())).size === 4 &&
    isIndex(data.correctAnswer);
  if (!ok) throw badOutput();

  const arranged = arrangeOptions(
    data.options.map((o) => o.trim()),
    data.correctAnswer
  );
  const practice = {
    question: data.question.trim(),
    options: arranged.options,
    correctAnswer: arranged.correctAnswer,
    explanation: isText(data.explanation) ? data.explanation.trim() : '',
    followUps: cleanFollowUps(data.followUps),
  };
    return { ...practice, timeLimitSeconds: estimateTimeLimit(practice) };
}

// ---------- Gemini call with one retry ----------

async function ask(promptName, taskValues, schema, clean, taskOverride) {
  const prompt = loadPrompt(promptName);
  const request = {
    label: promptName,
    modelKey: prompt.meta.model || 'tutor',
    system: prompt.system,
    prompt: fill(taskOverride || prompt.task, taskValues),
    schema,
    thinkingLevel: prompt.meta.thinkingLevel,
  };

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return clean(await callGemini(request));
    } catch (err) {
      if (err.code !== 'AI_BAD_OUTPUT' || attempt === 2) throw err;
    }
  }
}

function now() {
  return new Date();
}

// ---------- Public functions ----------

/**
 * Starts a tutor chat with a rich explanation of the wrongly answered question.
 * @param {{ question: string, options: string[], correctAnswer: number, studentAnswer: number,
 *           sourceQuote?: string, explanation?: string }} context
 * @returns {Promise<{ session: object, explanation: object, followUps: string[], buttons: object[], remaining: number }>}
 */
async function startExplainChat(context) {
  const ctx = checkContext(context);

  const explanation = await ask(
    'tutor-explain',
    {
      question: ctx.question,
      options: ctx.options.map((_, i) => option(ctx, i)).join('\n'),
      correct: option(ctx, ctx.correctAnswer),
      studentAnswer: option(ctx, ctx.studentAnswer),
      sourceQuote: ctx.sourceQuote || 'none',
    },
    TUTOR_EXPLAIN_SCHEMA,
    cleanExplanation
  );

  const session = {
    type: 'explain',
    context: ctx,
    messages: [{ role: 'tutor', mode: 'explain', text: explanationText(explanation), data: explanation, createdAt: now() }],
    followUpCount: 0,
  };

  return {
    session,
    explanation,
    followUps: explanation.followUps,
    buttons: BUTTONS,
    remaining: aiConfig.chat.maxFollowUps,
  };
}

/**
 * Continues a tutor chat.
 * @param {object} session the saved chat (from startExplainChat or a previous continueChat)
 * @param {{ mode: 'simpler'|'example'|'why-wrong'|'quiz-me'|'question', message?: string }} input
 *        mode 'question' needs `message` (the student's typed question)
 * @returns {Promise<{ session: object, reply: object|null, practice: object|null,
 *                     followUps: string[], buttons: object[], remaining: number }>}
 */
async function continueChat(session, input = {}) {
  checkSession(session);
  const max = aiConfig.chat.maxFollowUps;
  if (session.followUpCount >= max) {
    throw new AiServiceError(
      'This chat has reached its limit. Start a new chat to keep going.',
      403,
      'CHAT_LIMIT_REACHED'
    );
  }

  const mode = input.mode;
  if (!MODES.includes(mode)) throw invalid(`Mode must be one of: ${MODES.join(', ')}.`, 'INVALID_MODE');
  const message = mode === 'question' ? checkMessage(input.message) : '';

  const values = { context: contextText(session.context), history: historyText(session.messages) };
  const studentText = message || BUTTONS.find((b) => b.mode === mode).label;

  let reply = null;
  let practice = null;
  let tutorText;
  let data;

  if (mode === 'quiz-me') {
    practice = await ask('tutor-quiz-me', values, TUTOR_PRACTICE_SCHEMA, cleanPractice);
    tutorText = `Practice question: ${practice.question}`;
    data = practice;
  } else {
    const prompt = loadPrompt('tutor-followup');
    const instruction = fill(prompt.sections[`Mode: ${mode}`], { message });
    reply = await ask(
      'tutor-followup',
      { ...values, instruction },
      TUTOR_REPLY_SCHEMA,
      cleanReply
    );
    tutorText = reply.text;
    data = reply;
  }

  const followUpCount = session.followUpCount + 1;
  const remaining = max - followUpCount;
  const updated = {
    ...session,
    messages: [
      ...session.messages,
      { role: 'student', mode, text: studentText, createdAt: now() },
      { role: 'tutor', mode, text: tutorText, data, createdAt: now() },
    ],
    followUpCount,
  };

  return {
    session: updated,
    reply,
    practice,
    followUps: remaining > 0 ? (reply || practice).followUps : [],
    buttons: remaining > 0 ? BUTTONS : [],
    remaining,
  };
}

module.exports = { startExplainChat, continueChat, TUTOR_BUTTONS: BUTTONS };
