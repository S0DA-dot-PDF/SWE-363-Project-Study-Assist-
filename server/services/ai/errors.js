// server/aiLogic/services/ai/errors.js

class AiServiceError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'AiServiceError';
    this.status = status; // HTTP status to send back
    this.code = code; // short code the front end can check, e.g. 'AI_RATE_LIMITED'
  }
}

function badOutput() {
  return new AiServiceError('The AI returned an invalid response.', 502, 'AI_BAD_OUTPUT');
}

module.exports = { AiServiceError, badOutput };
