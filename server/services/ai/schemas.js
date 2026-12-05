// server/aiLogic/services/ai/schemas.js
// The JSON formats Gemini must return (structured output).

const KNOWLEDGE_TYPES = ['factual', 'conceptual', 'procedural', 'metacognitive'];
const BLOOM_LEVELS = ['remember', 'understand', 'apply', 'analyze'];
const CARD_TYPES = ['definition', 'reverse', 'why', 'example', 'compare', 'cloze'];

const MCQ_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4 },
          correctAnswer: { type: 'integer', minimum: 0, maximum: 3 },
          explanation: { type: 'string' },
          knowledgeType: { type: 'string', enum: KNOWLEDGE_TYPES },
          bloomLevel: { type: 'string', enum: BLOOM_LEVELS },
          sourceQuote: { type: 'string' },
        },
        required: ['question', 'options', 'correctAnswer', 'explanation', 'knowledgeType', 'bloomLevel', 'sourceQuote'],
      },
    },
    coverageNote: { type: 'string' },
  },
  required: ['questions', 'coverageNote'],
};

const FLASHCARD_SCHEMA = {
  type: 'object',
  properties: {
    cards: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: CARD_TYPES },
          front: { type: 'string' },
          back: { type: 'string' },
          knowledgeType: { type: 'string', enum: KNOWLEDGE_TYPES },
          sourceQuote: { type: 'string' },
        },
        required: ['type', 'front', 'back', 'knowledgeType', 'sourceQuote'],
      },
    },
    coverageNote: { type: 'string' },
  },
  required: ['cards', 'coverageNote'],
};

const JUDGE_SCHEMA = {
  type: 'object',
  properties: {
    reviews: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          index: { type: 'integer' },
          keep: { type: 'boolean' },
          reason: { type: 'string' },
        },
        required: ['index', 'keep', 'reason'],
      },
    },
  },
  required: ['reviews'],
};

const FOLLOW_UPS = { type: 'array', items: { type: 'string' }, maxItems: 3 };

const TUTOR_EXPLAIN_SCHEMA = {
  type: 'object',
  properties: {
    correctReason: { type: 'string' },
    yourAnswer: { type: 'string' },
    otherOptions: {
      type: 'array',
      items: {
        type: 'object',
        properties: { option: { type: 'string' }, why: { type: 'string' } },
        required: ['option', 'why'],
      },
    },
    example: { type: 'string' },
    takeaway: { type: 'string' },
    followUps: FOLLOW_UPS,
  },
  required: ['correctReason', 'yourAnswer', 'otherOptions', 'example', 'takeaway', 'followUps'],
};

const TUTOR_REPLY_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    offTopic: { type: 'boolean' },
    followUps: FOLLOW_UPS,
  },
  required: ['reply', 'offTopic', 'followUps'],
};

const TUTOR_PRACTICE_SCHEMA = {
  type: 'object',
  properties: {
    question: { type: 'string' },
    options: { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4 },
    correctAnswer: { type: 'integer', minimum: 0, maximum: 3 },
    explanation: { type: 'string' },
    followUps: FOLLOW_UPS,
  },
  required: ['question', 'options', 'correctAnswer', 'explanation', 'followUps'],
};

module.exports = {
  TUTOR_EXPLAIN_SCHEMA,
  TUTOR_REPLY_SCHEMA,
  TUTOR_PRACTICE_SCHEMA,
  KNOWLEDGE_TYPES,
  BLOOM_LEVELS,
  CARD_TYPES,
  MCQ_SCHEMA,
  FLASHCARD_SCHEMA,
  JUDGE_SCHEMA,
};
