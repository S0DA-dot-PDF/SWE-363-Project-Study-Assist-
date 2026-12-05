// server/services/ai/ai-samples/runSamples.js
// Runs the AI features with your real Gemini key, so you can check quality before any
// routes exist. Each run uses Gemini requests from your daily quota.
//
// From the project root (uses the root .env):
//   node server/services/ai/ai-samples/runSamples.js                    -> MCQ on the English sample (2 requests)
//   node server/services/ai/ai-samples/runSamples.js flashcards ar      -> flashcards on the Arabic sample (2 requests)
//   node server/services/ai/ai-samples/runSamples.js mcq en procedural  -> MCQ focused on procedural knowledge
//   node server/services/ai/ai-samples/runSamples.js tutor              -> tutor chat: explanation + 3 follow-ups (4 requests)

// dotenv/config must be the first import, so the AI settings see the .env values
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as ai from '../index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const [type = 'mcq', lang = 'en', focusArg] = process.argv.slice(2);
const samples = { en: 'photosynthesis-en.txt', ar: 'photosynthesis-ar.txt' };

const tutorContext = {
  question: 'Why does the Calvin cycle stop shortly after a plant is moved into darkness?',
  options: [
    'It runs out of ATP and NADPH from the light-dependent reactions',
    'Its enzymes need light to work',
    'Carbon dioxide cannot enter the leaf in the dark',
    'Chlorophyll stops absorbing green light',
  ],
  correctAnswer: 0,
  studentAnswer: 1,
  sourceQuote:
    'The Calvin cycle does not need light directly, but it stops when the light-dependent reactions stop because it runs out of ATP and NADPH.',
};

function print(title, value) {
  console.log(`\n===== ${title} =====`);
  console.log(JSON.stringify(value, null, 2));
}

async function runTutor() {
  const start = await ai.startExplainChat(tutorContext);
  print('First explanation', start.explanation);

  let session = start.session;
  for (const input of [
    { mode: 'example' },
    { mode: 'question', message: 'So does the Calvin cycle happen at night?' },
    { mode: 'quiz-me' },
  ]) {
    const result = await ai.continueChat(session, input);
    session = result.session;
    print(`Follow-up: ${input.mode} (remaining ${result.remaining})`, result.reply || result.practice);
  }
}

async function main() {
  if (type === 'tutor') return runTutor();

  if (!samples[lang]) throw new Error(`Unknown sample "${lang}". Use: ${Object.keys(samples).join(', ')}`);
  const material = fs.readFileSync(path.join(__dirname, samples[lang]), 'utf8');
  const options = { count: 3, focus: focusArg ? focusArg.split(',') : undefined };

  const result =
    type === 'flashcards'
      ? await ai.generateFlashcards(material, options)
      : await ai.generateMcqQuestions(material, { ...options, difficulty: 'medium' });

  print(type, result);
}

main().catch((err) => {
  console.error(`Failed: ${err.code || ''} ${err.message}`);
  process.exit(1);
});
