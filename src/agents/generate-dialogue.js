const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');

/**
 * Zod schema for dialogue generation response
 */
const DialogueSchema = z.object({
  dialogue_exchanges: z.array(z.object({
    character: z.string(),
    dialogue: z.string(),
    emotion: z.string(),
    subtext: z.string().optional()
  })),
  narrative_beats: z.array(z.string()),
  character_development: z.array(z.object({
    character: z.string(),
    development: z.string()
  })),
  relationship_changes: z.array(z.object({
    characters: z.string(),
    change: z.string()
  })).optional(),
  scene_impact: z.string()
});

/**
 * GenerateDialogue - Creates character conversations and interactions
 * Generates realistic dialogue that reveals character and advances plot
 */
class GenerateDialogue {
  constructor(options = {}) {
    this.name = 'generate-dialogue';
    this.logger = options.logger || logger;
  }

  /**
   * Generate dialogue for characters in the current scene
   * @param {Object} context - Execution context with scene and character data
   * @returns {Object} Generated dialogue and character interactions
   */
  async execute(context) {
    const template = `
<dialogue_generation>
  <scene_context>
    <current_scene>{{current_scene}}</current_scene>
    <characters_present>{{characters_present}}</characters_present>
    <relationships>{{relationships}}</relationships>
    <emotional_state>{{emotional_state}}</emotional_state>
  </scene_context>
  
  <dialogue_requirements>
    <purpose>{{dialogue_purpose}}</purpose>
    <tone>{{tone}}</tone>
    <conflict_level>{{conflict_level}}</conflict_level>
  </dialogue_requirements>
  
  <instructions>
    Create authentic dialogue that:
    1. Sounds natural for each character's voice
    2. Reveals character personality and motivation
    3. Advances the plot or develops relationships
    4. Includes subtext and emotional layers
    5. Feels realistic and engaging
    
    Return JSON with:
    {
      "dialogue_exchanges": [
        {
          "character": "character name",
          "dialogue": "what they say",
          "emotion": "their emotional state",
          "subtext": "what they really mean (optional)"
        }
      ],
      "narrative_beats": ["action beats between dialogue"],
      "character_development": [
        {
          "character": "character name",
          "development": "how they change/grow"
        }
      ],
      "relationship_changes": [
        {
          "characters": "character A and character B",
          "change": "how their relationship shifts"
        }
      ],
      "scene_impact": "how this dialogue affects the story"
    }
  </instructions>
</dialogue_generation>`;

    const variables = {
      current_scene: context.scene_content || 'scene in progress',
      characters_present: this.formatCharactersPresent(context.characters || []),
      relationships: this.formatRelationships(context.relationships || []),
      emotional_state: context.emotional_state || 'neutral',
      dialogue_purpose: context.dialogue_purpose || 'character interaction',
      tone: context.tone || 'conversational',
      conflict_level: context.conflict_level || 'medium'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Generating dialogue for ${variables.characters_present.split(',').length} characters`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT4, {
        temperature: 0.9,
        maxTokens: 1000,
        systemPrompt: "You are a dialogue specialist creating authentic character conversations. Always respond with valid JSON."
      });

      const result = this.parseDialogue(response);
      
      this.logger.info(`Generated ${result.dialogue_exchanges.length} dialogue exchanges`);
      
      return result;
    } catch (error) {
      this.logger.error('Dialogue generation', error);
      throw error;
    }
  }

  /**
   * Parse and validate dialogue generation response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated dialogue data
   */
  parseDialogue(response) {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : response;
      
      const parsed = JSON.parse(jsonStr);
      return DialogueSchema.parse(parsed);
    } catch (error) {
      this.logger.error('Failed to parse dialogue generation', error);
      
      return {
        dialogue_exchanges: [
          {
            character: "Speaker",
            dialogue: "Something important needs to be discussed.",
            emotion: "determined"
          }
        ],
        narrative_beats: ["The characters exchanged meaningful glances."],
        character_development: [
          {
            character: "Speaker",
            development: "Shows determination to communicate"
          }
        ],
        scene_impact: "Characters engage in meaningful dialogue"
      };
    }
  }

  /**
   * Format characters present for template
   * @param {Array} characters - Character objects
   * @returns {string} Formatted character list
   */
  formatCharactersPresent(characters) {
    if (!characters || characters.length === 0) {
      return 'unnamed characters';
    }
    
    return characters.map(char => char.name).join(', ');
  }

  /**
   * Format relationships for template
   * @param {Array} relationships - Relationship objects
   * @returns {string} Formatted relationship info
   */
  formatRelationships(relationships) {
    if (!relationships || relationships.length === 0) {
      return 'relationships to be established';
    }
    
    return relationships.map(rel => 
      `${rel.character_a} and ${rel.character_b}: ${rel.relationship_type} (${rel.status})`
    ).join('\n');
  }
}

module.exports = GenerateDialogue;