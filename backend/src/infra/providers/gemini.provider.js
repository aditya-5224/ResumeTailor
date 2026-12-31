const { GoogleGenerativeAI } = require('@google/generative-ai');
const env = require('../../config/env');
const AppError = require('../../shared/errors/app-error');
const retryWithBackoff = require('../../shared/utils/retry');

const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

const retryableGeminiError = (error) => {
  const message = (error && error.message) || '';
  return (
    error?.status === 429 ||
    error?.status === 503 ||
    message.includes('Service Unavailable') ||
    message.includes('trying again later')
  );
};

const invalidApiKeyError = (error) => {
  const message = (error && error.message) || '';
  return /API_KEY_INVALID|API key not valid/i.test(message);
};

/**
 * Generates text from Gemini. Pass { responseMimeType: 'application/json' } in generationConfig
 * to force valid JSON output.
 */
async function generateJsonText(prompt, generationConfig, modelName = env.GEMINI_MODEL) {
  const model = genAI.getGenerativeModel({ model: modelName });

  try {
    const result = await retryWithBackoff(
      async () => model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig,
      }),
      {
        maxRetries: 3,
        initialDelayMs: 1000,
        maxDelayMs: 30000,
        isRetryable: retryableGeminiError,
      }
    );

    const response = await result.response;
    return response.text();
  } catch (error) {
    if (invalidApiKeyError(error)) {
      throw new AppError(
        'Google rejected the Gemini API key. Set an active Gemini API key in backend/.env and restart the backend.',
        500
      );
    }
    throw error;
  }
}

module.exports = {
  generateJsonText,
};
