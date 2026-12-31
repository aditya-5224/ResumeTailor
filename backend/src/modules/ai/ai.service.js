const geminiProvider = require('../../infra/providers/gemini.provider');

const defaultGenerationConfig = {
  temperature: 0.2,
  topP: 0.95,
  topK: 40,
  maxOutputTokens: 8192,
  responseMimeType: 'application/json',
};

async function generateStructuredText(prompt, generationConfig = defaultGenerationConfig) {
  return geminiProvider.generateJsonText(prompt, generationConfig);
}

module.exports = {
  generateStructuredText,
  defaultGenerationConfig,
};
