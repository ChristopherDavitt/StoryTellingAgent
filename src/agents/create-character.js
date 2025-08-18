const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');

/**
 * CreateCharacter - Generates new characters for the story
 * Creates detailed character profiles with personality and background
 */
class CreateCharacter {
  constructor(options = {}) {
    this.name = 'create-character';
    this.logger = options.logger || logger;
  }

  /**
   * Create new character based on story needs
   * @param {Object} context - Story context
   * @returns {Object} New character data
   */
  async execute(context) {
    const template = `
<character_creation>
  <story_context>
    <genre>{{genre}}</genre>
    <setting>{{setting}}</setting>
    <existing_characters>{{existing_characters}}</existing_characters>
    <story_needs>{{story_needs}}</story_needs>
  </story_context>
  
  <instructions>
    Create a compelling character that fits the story context.
    
    Return JSON:
    {
      "name": "character name",
      "age": 25,
      "role": "their role in story",
      "personality": "key personality traits",
      "background": "brief background",
      "motivation": "what drives them",
      "appearance": "physical description",
      "skills": ["skill1", "skill2"],
      "relationships": {
        "other_character": "relationship type"
      }
    }
  </instructions>
</character_creation>`;

    const variables = {
      genre: context.genre || 'adventure',
      setting: JSON.stringify(context.setting || {}),
      existing_characters: this.formatExistingCharacters(context.characters || []),
      story_needs: context.character_needs || 'supporting character'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Creating new character for ${variables.genre} story`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT4, {
        temperature: 0.8,
        maxTokens: 600,
        systemPrompt: "You are a character designer creating memorable story characters. Always respond with valid JSON."
      });

      const character = this.parseCharacter(response);
      
      this.logger.info(`Created character: ${character.name} (${character.role})`);
      
      return character;
    } catch (error) {
      this.logger.error('Character creation', error);
      throw error;
    }
  }

  parseCharacter(response) {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : response;
      return JSON.parse(jsonStr);
    } catch (error) {
      return {
        name: "Character",
        age: 25,
        role: "supporting character",
        personality: "helpful and loyal",
        background: "has lived in this world their whole life",
        motivation: "to help the protagonist",
        appearance: "average height with kind eyes",
        skills: ["local knowledge"],
        relationships: {}
      };
    }
  }

  formatExistingCharacters(characters) {
    if (!characters || characters.length === 0) {
      return 'No existing characters';
    }
    return characters.map(char => `${char.name} (${char.role})`).join(', ');
  }
}

module.exports = CreateCharacter;