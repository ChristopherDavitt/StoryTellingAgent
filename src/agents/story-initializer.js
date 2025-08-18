const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');

/**
 * Zod schema for story initialization response
 */
const StoryInitSchema = z.object({
  title: z.string(),
  genre: z.string(),
  setting: z.object({
    time_period: z.string(),
    location: z.string(),
    atmosphere: z.string()
  }),
  main_character: z.object({
    name: z.string(),
    age: z.number().optional(),
    role: z.string(),
    motivation: z.string()
  }),
  initial_conflict: z.string(),
  tone: z.enum(['dark', 'light', 'mysterious', 'adventurous', 'romantic', 'comedic']),
  themes: z.array(z.string()).min(1).max(3)
});

/**
 * StoryInitializer - Creates initial story foundation from user prompt
 * Analyzes user input and establishes core story elements
 */
class StoryInitializer {
  constructor(options = {}) {
    this.name = 'story-initializer';
    this.logger = options.logger || logger;
  }

  /**
   * Initialize a new story from user prompt
   * @param {Object} context - Execution context
   * @param {string} context.user_prompt - User's story request
   * @param {string} context.story_id - Unique story identifier
   * @returns {Object} Story initialization data
   */
  async execute(context) {
    const template = `
<story_initialization>
  <user_request>{{user_prompt}}</user_request>
  <story_id>{{story_id}}</story_id>
  
  <instructions>
    Analyze the user's request and create the foundation for a compelling story.
    Extract or infer the following elements:
    
    1. Genre and setting details
    2. Main character basics
    3. Initial conflict or hook
    4. Story tone and themes
    
    Return JSON with this exact structure:
    {
      "title": "Story Title",
      "genre": "fantasy/sci-fi/mystery/etc",
      "setting": {
        "time_period": "when it takes place",
        "location": "where it takes place", 
        "atmosphere": "mood of the setting"
      },
      "main_character": {
        "name": "character name",
        "age": 25,
        "role": "protagonist role",
        "motivation": "what drives them"
      },
      "initial_conflict": "the main tension/problem",
      "tone": "dark/light/mysterious/adventurous/romantic/comedic",
      "themes": ["theme1", "theme2"]
    }
  </instructions>
</story_initialization>`;

    const variables = {
      user_prompt: context.user_prompt || 'Tell me a story',
      story_id: context.story_id || 'unknown'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Initializing story from prompt: "${context.user_prompt}"`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT4, {
        temperature: 0.8,
        maxTokens: 800,
        systemPrompt: "You are a creative story architect. Create engaging story foundations. Always respond with valid JSON."
      });

      const result = this.parseStoryInit(response);
      
      this.logger.info(`Story initialized: "${result.title}" (${result.genre})`);
      
      return result;
    } catch (error) {
      this.logger.error('Story initialization', error);
      throw error;
    }
  }

  /**
   * Parse and validate story initialization response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated story init data
   */
  parseStoryInit(response) {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : response;
      
      const parsed = JSON.parse(jsonStr);
      return StoryInitSchema.parse(parsed);
    } catch (error) {
      this.logger.error('Failed to parse story initialization', error);
      
      // Return basic fallback
      return {
        title: "Untitled Story",
        genre: "adventure",
        setting: {
          time_period: "modern day",
          location: "unknown location",
          atmosphere: "neutral"
        },
        main_character: {
          name: "Hero",
          role: "protagonist",
          motivation: "to overcome challenges"
        },
        initial_conflict: "A challenge arises that must be overcome",
        tone: "adventurous",
        themes: ["courage", "growth"]
      };
    }
  }
}

module.exports = StoryInitializer;