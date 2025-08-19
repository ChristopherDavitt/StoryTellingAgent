const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for scene generation response
 */
const SceneSchema = z.object({
  scene_content: z.string().min(100),
  setting_details: z.object({
    location: z.string(),
    time: z.string(),
    atmosphere: z.string(),
    sensory_details: z.string()
  }),
  character_actions: z.array(z.object({
    character: z.string(),
    action: z.string(),
    emotion: z.string()
  })),
  plot_advancement: z.string(),
  scene_purpose: z.string(),
  tension_level: z.enum(['low', 'medium', 'high'])
});

/**
 * GenerateScene - Creates detailed scene content with setting and actions
 * Generates narrative scenes that advance the story and develop characters
 */
class GenerateScene {
  constructor(options = {}) {
    this.name = 'generate-scene';
    this.logger = options.logger || logger;
  }

  /**
   * Generate a scene based on story context and requirements
   * @param {Object} context - Execution context
   * @param {Object} context.characters - Available characters
   * @param {Object} context.world_details - Current world state
   * @param {Array} context.plot_points - Current plot progression
   * @param {string} context.scene_type - Type of scene to generate
   * @returns {Object} Generated scene data
   */
  async execute(context) {
    const template = `
<scene_generation>
  <story_context>
    <characters>{{characters}}</characters>
    <current_location>{{current_location}}</current_location>
    <world_state>{{world_details}}</world_state>
    <plot_context>{{plot_points}}</plot_context>
    <previous_scene>{{previous_scene}}</previous_scene>
  </story_context>
  
  <scene_requirements>
    <scene_type>{{scene_type}}</scene_type>
    <target_length>{{target_length}}</target_length>
    <focus_elements>{{focus_elements}}</focus_elements>
  </scene_requirements>
  
  <instructions>
    Create a compelling scene that:
    1. Advances the story naturally from the previous context
    2. Develops characters through actions and interactions
    3. Builds atmosphere through sensory details
    4. Maintains narrative tension and pacing
    5. Sets up the next story beat
    
    Write in third person past tense with vivid descriptions.
    Focus on showing rather than telling.
    
    Return JSON with this structure:
    {
      "scene_content": "The full scene narrative (200-400 words)",
      "setting_details": {
        "location": "specific location description",
        "time": "time of day/period",
        "atmosphere": "mood and feeling",
        "sensory_details": "sounds, smells, textures, etc"
      },
      "character_actions": [
        {
          "character": "character name",
          "action": "what they do in this scene",
          "emotion": "their emotional state"
        }
      ],
      "plot_advancement": "how this scene moves the story forward",
      "scene_purpose": "narrative function of this scene",
      "tension_level": "low/medium/high"
    }
  </instructions>
</scene_generation>`;

    const variables = {
      characters: this.formatCharacters(context.characters || []),
      current_location: context.world_details?.current_location || 'unknown location',
      world_details: this.formatWorldDetails(context.world_details || {}),
      plot_points: this.formatPlotPoints(context.plot_points || []),
      previous_scene: context.previous_scene || 'story beginning',
      scene_type: context.scene_type || 'narrative',
      target_length: context.target_length || 'medium',
      focus_elements: context.focus_elements || 'character development and plot advancement'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Generating ${variables.scene_type} scene at ${variables.current_location}`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a skilled fiction writer creating engaging narrative scenes. Focus on vivid descriptions and character development. Always respond with valid JSON."
      });

      const result = this.parseScene(response);
      
      this.logger.info(`Scene generated: ${result.scene_purpose} (${result.tension_level} tension)`);
      
      return result;
    } catch (error) {
      this.logger.error('Scene generation', error);
      throw error;
    }
  }

  /**
   * Parse and validate scene generation response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated scene data
   */
  parseScene(response) {
    // Use robust JSON parser
    const parsed = JSONParser.parseResponse(response, 'generate-scene');
    
    if (!parsed) {
      this.logger.error('Failed to parse scene generation - using fallback');
    } else {
      // Validate with schema if parsing succeeded
      try {
        return SceneSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Scene data failed schema validation', schemaError);
      }
    }
      
    // Return basic fallback scene
    return {
        scene_content: "The character moved through the space, taking in their surroundings. Something important was about to happen, they could feel it in the air. The next moment would change everything.",
        setting_details: {
          location: "unknown location",
          time: "present moment",
          atmosphere: "anticipatory",
          sensory_details: "quiet with underlying tension"
        },
        character_actions: [
          {
            character: "protagonist",
            action: "observing surroundings",
            emotion: "alert"
          }
        ],
        plot_advancement: "setting up for next development",
        scene_purpose: "transition and setup",
        tension_level: "medium"
      };
  }

  /**
   * Format character data for template
   * @param {Array} characters - Character objects
   * @returns {string} Formatted character info
   */
  formatCharacters(characters) {
    if (!characters || characters.length === 0) {
      return 'No characters established yet';
    }
    
    return characters.map(char => 
      `${char.name}: ${char.role}, currently ${char.current_status || 'active in scene'}`
    ).join('\n');
  }

  /**
   * Format world details for template
   * @param {Object} worldDetails - World state object
   * @returns {string} Formatted world info
   */
  formatWorldDetails(worldDetails) {
    if (!worldDetails || Object.keys(worldDetails).length === 0) {
      return 'World details to be established';
    }
    
    return Object.entries(worldDetails)
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n');
  }

  /**
   * Format plot points for template
   * @param {Array} plotPoints - Plot point objects
   * @returns {string} Formatted plot info
   */
  formatPlotPoints(plotPoints) {
    if (!plotPoints || plotPoints.length === 0) {
      return 'Plot to be developed';
    }
    
    return plotPoints.map(plot => 
      `${plot.event} (${plot.resolved === 'true' ? 'resolved' : 'ongoing'})`
    ).join('\n');
  }
}

module.exports = GenerateScene;