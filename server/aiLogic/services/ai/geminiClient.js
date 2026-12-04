// server/aiLogic/services/ai/geminiClient.js
// The only file that talks to Gemini.

const { GoogleGenAI, ApiError } = require('@google/genai');
const aiConfig = require('../../config/ai');
const { AiServiceError, badOutput } = require('./errors');

let client = null;

function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new AiServiceError('AI service is not configured.', 500, 'AI_NOT_CONFIGURED');
  }
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

function logUsage(label, model, usage) {
  if (!aiConfig.logUsage || !usage) return;
  console.log(
    `[AI] ${label} | ${model} | in: ${usage.promptTokenCount || 0}` +
      ` | out: ${usage.candidatesTokenCount || 0} | thinking: ${usage.thoughtsTokenCount || 0}`
  );
}

/**
 * Sends one request to Gemini and returns the parsed JSON.
 * Temperature is not set: Google recommends the default (1.0) for Gemini 3 models.
 * @param {{ label: string, modelKey: 'generation'|'judge', system: string, prompt: string,
 *           schema: object, thinkingLevel?: string }} options
 */
async function callGemini({ label, modelKey, system, prompt, schema, thinkingLevel }) {
  const model = aiConfig.models[modelKey];
  if (!model) throw new Error(`Unknown model setting: ${modelKey}`);

  const config = {
    systemInstruction: system,
    responseMimeType: 'application/json',
    responseJsonSchema: schema,
  };
  if (thinkingLevel) config.thinkingConfig = { thinkingLevel };

  let response;
  try {
    response = await getClient().models.generateContent({ model, contents: prompt, config });
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    if (err instanceof ApiError && err.status === 429) {
      throw new AiServiceError('AI usage limit reached. Please try again later.', 429, 'AI_RATE_LIMITED');
    }
    console.error(`[AI] ${label} failed:`, err.message);
    throw new AiServiceError('The AI service is unavailable. Please try again.', 502, 'AI_UNAVAILABLE');
  }

  logUsage(label, model, response.usageMetadata);

  try {
    return JSON.parse(response.text);
  } catch {
    throw badOutput();
  }
}

module.exports = { callGemini };
