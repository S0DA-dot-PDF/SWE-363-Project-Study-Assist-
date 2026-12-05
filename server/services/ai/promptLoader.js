// server/services/ai/promptLoader.js
// Reads prompt files from server/services/ai/prompts/ and fills in their {{variables}}.
//
// File format (<name>.prompt.md):
//   ---                    frontmatter: simple "key: value" settings
//   name: mcq
//   version: 1
//   ---
//   ## System              system instruction (rules, role, examples)
//   ...
//   ## Task                the request, with {{variables}}
//   ...
// "{{> knowledge-types}}" includes prompts/_knowledge-types.md.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const PROMPTS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'prompts');
const cache = new Map();

function readFile(fileName) {
  return fs.readFileSync(path.join(PROMPTS_DIR, fileName), 'utf8').replace(/\r\n/g, '\n');
}

function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return { meta: {}, body: text };

  const meta = {};
  for (const line of match[1].split('\n')) {
    const clean = line.split('#')[0].trim();
    const colon = clean.indexOf(':');
    if (colon === -1) continue;
    meta[clean.slice(0, colon).trim()] = clean.slice(colon + 1).trim();
  }
  return { meta, body: text.slice(match[0].length) };
}

function resolveIncludes(text) {
  return text.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => readFile(`_${name}.md`).trim());
}

// Splits the body into { 'System': '...', 'Task': '...', 'Mode: simpler': '...' } by "## " headings.
function getSections(body) {
  const sections = {};
  for (const part of body.split(/^## /m).slice(1)) {
    const newline = part.indexOf('\n');
    const heading = (newline === -1 ? part : part.slice(0, newline)).trim();
    sections[heading] = newline === -1 ? '' : part.slice(newline + 1).trim();
  }
  return sections;
}

/**
 * Loads a prompt file once and keeps it in memory.
 * @param {string} name e.g. 'mcq' for prompts/mcq.prompt.md
 * @returns {{ meta: object, system: string, task: string, sections: object }}
 */
function loadPrompt(name) {
  if (cache.has(name)) return cache.get(name);

  const fileName = `${name}.prompt.md`;
  const { meta, body } = parseFrontmatter(readFile(fileName));
  const sections = getSections(resolveIncludes(body));

  for (const required of ['System', 'Task']) {
    if (!(required in sections)) {
      throw new Error(`Prompt file ${fileName} is missing a "## ${required}" section.`);
    }
  }

  const prompt = { meta, system: sections.System, task: sections.Task, sections };
  cache.set(name, prompt);
  return prompt;
}

/**
 * Replaces {{name}} placeholders with values. Values are inserted as plain text
 * and are not scanned again, so material containing "{{" cannot inject variables.
 */
function fill(template, values) {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Missing prompt variable: ${key}`);
    return String(values[key]);
  });
}

export { loadPrompt, fill };
