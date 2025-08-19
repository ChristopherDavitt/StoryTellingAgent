const { OpenAI } = require('openai');
require('dotenv').config();

const AI_MODELS = {
  OPENAI_GPT5: 'openai-gpt5',
  OPENAI_GPT3_5: 'openai-gpt5-mini',
};

async function callOpenAI(message, model, options) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY environment variable is required');
  }

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });

  const modelName = model === AI_MODELS.OPENAI_GPT5 ? 'gpt-5' : 'gpt-5-mini';
  
  const messages = [];
  if (options.systemPrompt) {
    messages.push({ role: 'system', content: options.systemPrompt });
  }
  messages.push({ role: 'user', content: message });

  const response = await openai.chat.completions.create({
    model: modelName,
    messages,
  });

  return response.choices[0].message.content;
}

async function messageLLM(message, model = AI_MODELS.OPENAI_GPT5, options = {}) {
  if (!message || typeof message !== 'string') {
    throw new Error('Message must be a non-empty string');
  }

  const {
    systemPrompt = null
  } = options;

  try {
    switch (model) {
      case AI_MODELS.OPENAI_GPT5:
      case AI_MODELS.OPENAI_GPT3_5:
        return await callOpenAI(message, model, { systemPrompt });
      
      default:
        throw new Error(`Unsupported AI model: ${model}`);
    }
  } catch (error) {
    console.error(`LLM API Error (${model}):`, error.message);
    throw new Error(`Failed to get response from ${model}: ${error.message}`);
  }
}


module.exports = {
  messageLLM,
  AI_MODELS
};