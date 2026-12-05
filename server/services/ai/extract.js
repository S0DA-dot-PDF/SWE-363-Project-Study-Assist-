// server/aiLogic/services/ai/extract.js
// Turns uploaded study files into one plain text for the AI generators.
//   .docx           -> read locally (mammoth), free
//   .pdf with text  -> read locally (pdf-parse), free, with [Page N] markers
//   .pdf scanned    -> read by Gemini (1 request per file), see prompts/transcribe.prompt.md
// Each file's text starts with "[File: name]" so questions can come from every file.

const path = require('path');
const mammoth = require('mammoth');
const { PDFParse } = require('pdf-parse');
const aiConfig = require('../../../config/ai');
const { callGemini } = require('./geminiClient');
const { loadPrompt } = require('./promptLoader');
const { AiServiceError } = require('./errors');

const SUPPORTED = ['.pdf', '.docx'];

function fileError(name, message, code) {
  return new AiServiceError(`${name}: ${message}`, 400, code);
}

async function readDocx(file) {
  try {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value;
  } catch {
    throw fileError(file.originalname, 'this Word file could not be read.', 'FILE_UNREADABLE');
  }
}

// Returns { pages: [{ num, text }], total }
async function readPdfText(file) {
  const parser = new PDFParse({ data: file.buffer });
  try {
    const result = await parser.getText();
    return { pages: result.pages, total: result.total };
  } catch (err) {
    if (err.name === 'PasswordException') {
      throw fileError(file.originalname, 'this PDF is password-protected.', 'FILE_PROTECTED');
    }
    throw fileError(file.originalname, 'this PDF could not be read.', 'FILE_UNREADABLE');
  } finally {
    await parser.destroy().catch(() => {});
  }
}

function isScanned(pages) {
  if (pages.length === 0) return true;
  const chars = pages.reduce((sum, page) => sum + page.text.trim().length, 0);
  return chars / pages.length < aiConfig.extraction.scannedCharsPerPage;
}

async function transcribePdf(file) {
  const prompt = loadPrompt('transcribe');
  return callGemini({
    label: `transcribe ${file.originalname}`,
    modelKey: prompt.meta.model || 'transcribe',
    system: prompt.system,
    prompt: [
      { inlineData: { mimeType: 'application/pdf', data: file.buffer.toString('base64') } },
      { text: prompt.task },
    ],
    thinkingLevel: prompt.meta.thinkingLevel,
  });
}

async function readPdf(file) {
  const { pages } = await readPdfText(file);

  if (isScanned(pages)) {
    return { text: await transcribePdf(file), method: 'ai-transcribed' };
  }

  const text = pages
    .filter((page) => page.text.trim() !== '')
    .map((page) => `[Page ${page.num}]\n${page.text.trim()}`)
    .join('\n\n');
  return { text, method: 'local' };
}

/**
 * Reads uploaded files and joins their text.
 * @param {{ originalname: string, buffer: Buffer }[]} files  (multer memory-storage files)
 * @returns {Promise<{ text: string, files: { name: string, method: string, characters: number }[] }>}
 */
async function extractMaterialText(files) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new AiServiceError('Upload at least one file.', 400, 'FILE_MISSING');
  }

  const parts = [];
  const summary = [];

  // One file at a time, so scanned PDFs don't send several Gemini requests at once
  for (const file of files) {
    const name = file.originalname;
    const ext = path.extname(name).toLowerCase();
    if (!SUPPORTED.includes(ext)) {
      throw fileError(name, 'only PDF and DOCX files are supported.', 'FILE_TYPE');
    }

    const { text, method } = ext === '.docx' ? { text: await readDocx(file), method: 'local' } : await readPdf(file);
    const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

    if (clean.length === 0) {
      throw fileError(name, 'no readable text was found in this file.', 'FILE_EMPTY');
    }

    parts.push(`[File: ${name}]\n${clean}`);
    summary.push({ name, method, characters: clean.length });
  }

  return { text: parts.join('\n\n'), files: summary };
}

module.exports = { extractMaterialText };
