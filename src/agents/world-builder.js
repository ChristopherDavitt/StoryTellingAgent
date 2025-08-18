const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');

/**
 * WorldBuilder - Develops and expands story world details
 * Creates rich settings, locations, and environmental context
 */
class WorldBuilder {
  constructor(options = {}) {
    this.name = 'world-builder';
    this.logger = options.logger || logger;
  }

  /**
   * Build or expand world details
   * @param {Object} context - Story context
   * @returns {Object} World building data
   */
  async execute(context) {
    const template = `
<world_building>
  <current_world>
    <genre>{{genre}}</genre>
    <existing_setting>{{existing_setting}}</existing_setting>
    <current_location>{{current_location}}</current_location>
  </current_world>
  
  <story_needs>
    <focus_area>{{focus_area}}</focus_area>
    <atmosphere_needed>{{atmosphere}}</atmosphere_needed>
  </story_needs>
  
  <instructions>
    Expand the world details for this story location.
    
    Return JSON:
    {
      "location_details": {
        "name": "location name",
        "description": "detailed description",
        "atmosphere": "mood and feeling",
        "key_features": ["feature1", "feature2"]
      },
      "environmental_elements": {
        "weather": "current weather",
        "time_of_day": "time period",
        "sounds": "ambient sounds",
        "smells": "scents in the air",
        "lighting": "light conditions"
      },
      "cultural_context": {
        "inhabitants": "who lives here",
        "customs": "local customs",
        "history": "brief history"
      },
      "story_hooks": ["potential plot elements from this location"]
    }
  </instructions>
</world_building>`;

    const variables = {
      genre: context.genre || 'fantasy',
      existing_setting: JSON.stringify(context.setting || context.world_details || {}),
      current_location: context.current_location || 'unknown location',
      focus_area: context.world_focus || 'general expansion',
      atmosphere: context.atmosphere || 'immersive'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Building world details for: ${variables.current_location}`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT4, {
        temperature: 0.7,
        maxTokens: 800,
        systemPrompt: "You are a world-building expert creating rich, immersive story settings. Always respond with valid JSON."
      });

      const worldData = this.parseWorldData(response);
      
      this.logger.info(`World expanded: ${worldData.location_details?.name || 'location details'}`);
      
      return worldData;
    } catch (error) {
      this.logger.error('World building', error);
      throw error;
    }
  }

  parseWorldData(response) {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : response;
      return JSON.parse(jsonStr);
    } catch (error) {
      return {
        location_details: {
          name: "The Setting",
          description: "A place where stories unfold",
          atmosphere: "mysterious and inviting",
          key_features: ["ancient paths", "hidden secrets"]
        },
        environmental_elements: {
          weather: "clear",
          time_of_day: "afternoon",
          sounds: "gentle breeze",
          smells: "fresh air",
          lighting: "natural daylight"
        },
        cultural_context: {
          inhabitants: "travelers and locals",
          customs: "friendly greetings",
          history: "long-standing traditions"
        },
        story_hooks: ["mysterious paths lead to adventure"]
      };
    }
  }
}

module.exports = WorldBuilder;