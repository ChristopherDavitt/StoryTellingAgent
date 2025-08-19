const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const _ = require('lodash');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for chapter generation response
 */
const ChapterSchema = z.object({
  title: z.string(),
  content: z.string().min(200),
  summary: z.string(),
  key_events: z.array(z.string()),
  character_development: z.array(z.string()),
  plot_advancement: z.string()
});

/**
 * GenerateChapter - Creates complete chapter content using all story elements
 * Generates cohesive narrative chapters that integrate all previous agent outputs
 */
class GenerateChapter {
  constructor(options = {}) {
    this.name = 'generate-chapter';
    this.logger = options.logger || logger;
  }

  /**
   * Generate a complete chapter using all story elements and LLM
   * @param {Object} context - Execution context with all story elements
   * @returns {Object} Complete chapter data
   */
  async execute(context) {
    const template = `
<chapter_generation>
  <story_foundation>
    <title>{{story_title}}</title>
    <genre>{{story_genre}}</genre>
    <setting>{{story_setting}}</setting>
    <main_character>{{main_character}}</main_character>
    <initial_conflict>{{initial_conflict}}</initial_conflict>
    <tone>{{story_tone}}</tone>
  </story_foundation>
  
  <story_structure_context>
    <current_phase>{{current_phase}}</current_phase>
    <phase_progress>{{phase_progress}}</phase_progress>
    <story_momentum>{{story_momentum}}</story_momentum>
    <tension_level>{{tension_level}}</tension_level>
    <conflict_status>{{conflict_status}}</conflict_status>
    <phase_guidance>{{phase_guidance}}</phase_guidance>
  </story_structure_context>
  
  <user_direction>
    <user_prompt>{{user_prompt}}</user_prompt>
    <prompt_intent>{{prompt_intent}}</prompt_intent>
    <creative_freedom>{{creative_freedom}}</creative_freedom>
  </user_direction>
  
  <scene_context>
    <scene_setting>{{scene_setting}}</scene_setting>
    <environmental_details>{{environmental_details}}</environmental_details>
    <scene_mood>{{scene_mood}}</scene_mood>
  </scene_context>
  
  <character_details>
    {{character_details}}
  </character_details>
  
  <world_context>
    {{world_details}}
  </world_context>
  
  <chapter_requirements>
    <chapter_number>{{chapter_number}}</chapter_number>
    <target_length>{{target_length}}</target_length>
    <previous_context>{{previous_context}}</previous_context>
  </chapter_requirements>
  
  <instructions>
    Write a compelling chapter that follows both USER DIRECTION and STORY STRUCTURE requirements:
    
    **USER PROMPT INTEGRATION:**
    - Fulfill the user's specific request: {{user_prompt}}
    - Honor their creative intent: {{prompt_intent}}
    - Use appropriate creative freedom level: {{creative_freedom}}
    
    **STORY STRUCTURE GUIDANCE:**
    Current Phase: {{current_phase}} ({{phase_progress}}% complete)
    
    **EXPOSITION** (Setup):
    - Introduce world details, establish characters, build foundation
    - Focus on world-building and character introductions
    - Set up conflicts and establish stakes
    - Rich descriptive prose, slower pacing for establishment
    
    **RISING ACTION** (Development):
    - Escalate conflicts, develop complications
    - Deepen character relationships and dynamics
    - Build tension progressively toward climax
    - Balance action with character development
    
    **CLIMAX** (Peak):
    - Maximum tension and conflict confrontation
    - Characters face their greatest challenges
    - Decisive moments and turning points
    - Intense, focused writing with high stakes
    
    **FALLING ACTION** (Consequences):
    - Show immediate aftermath of climax
    - Characters process what happened
    - Begin resolving subplots and complications
    - Reflective tone showing change/growth
    
    **RESOLUTION** (Conclusion):
    - Tie up remaining loose ends
    - Show character growth and final states
    - Provide satisfying closure
    - Establish new equilibrium
    
    **CHAPTER WRITING REQUIREMENTS:**
    1. Honor the story phase requirements for {{current_phase}}
    2. Integrate user direction naturally into phase-appropriate narrative
    3. Use scene context and environmental details provided
    4. Develop characters through actions, dialogue, and internal experience
    5. Maintain genre conventions and established tone
    6. Create vivid, immersive prose with sensory details
    7. End with appropriate transition for story phase
    
    **TARGET LENGTH:** {{target_length}} words
    **TENSION LEVEL:** Aim for {{tension_level}} tension appropriate to {{current_phase}}
    
    Write in third person past tense with rich descriptions and natural dialogue.
    
    CRITICAL JSON FORMAT REQUIREMENTS:
    - Return ONLY valid JSON with NO additional text
    - ALL content must be on SINGLE LINES (no literal line breaks in strings)
    - Use \\n for paragraph breaks within content strings
    - Use \\" for quotes within strings
    
    Return JSON with this structure:
    {
      "title": "Chapter title that captures both user intent and story phase",
      "content": "Complete chapter narrative with \\n\\n for paragraph breaks and \\"dialogue\\" properly escaped",
      "summary": "What happens in this chapter, honoring both user prompt and structure needs",
      "key_events": ["significant events that occurred"],
      "character_development": ["how characters grow/change in this chapter"],
      "plot_advancement": "How this chapter serves the {{current_phase}} phase progression"
    }
  </instructions>
</chapter_generation>`;

    const variables = {
      story_title: this.getStoryTitle(context),
      story_genre: this.getStoryGenre(context),
      story_setting: this.getStorySetting(context),
      main_character: this.getMainCharacter(context),
      initial_conflict: this.getInitialConflict(context),
      story_tone: this.getStoryTone(context),
      // Story structure context
      current_phase: context.structure_analysis?.current_phase || 'rising_action',
      phase_progress: Math.round((context.structure_analysis?.phase_progress || 0.5) * 100) + '%',
      story_momentum: context.structure_analysis?.story_momentum || 'building',
      tension_level: context.structure_analysis?.tension_level || 'medium',
      conflict_status: JSON.stringify(context.structure_analysis?.conflict_status || {}),
      phase_guidance: context.director_result?.structure_guidance || 'Follow standard story structure',
      // User direction
      user_prompt: context.user_prompt || 'Continue the story',
      prompt_intent: context.prompt_analysis?.prompt_intent || 'continue_story',
      creative_freedom: context.prompt_analysis?.creative_freedom_level || 'medium',
      // Scene context
      scene_setting: this.formatSceneSetting(context.scene_builder_result),
      environmental_details: this.formatEnvironmentalDetails(context.scene_builder_result),
      scene_mood: this.formatSceneMood(context.scene_builder_result),
      // Existing context
      character_details: this.formatCharacterDetails(context),
      world_details: this.formatWorldDetails(context),
      chapter_number: context.current_chapter || '1',
      target_length: this.getTargetLength(context),
      previous_context: context.previous_chapter || 'This is the beginning of the story'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info('Generating chapter content with AI');
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a skilled fiction writer creating engaging narrative chapters. Focus on immersive storytelling, character development, and compelling prose. Follow the XML instructions exactly and always respond with valid JSON only."
      });

      const result = this.parseChapter(response);
      const wordCount = this.countWords(result.content);
      
      this.logger.info(`Chapter generated: "${result.title}" (${wordCount} words)`);
      
      return {
        chapter_number: variables.chapter_number,
        title: result.title,
        content: result.content,
        word_count: wordCount,
        summary: result.summary,
        key_events: result.key_events,
        character_development: result.character_development,
        plot_advancement: result.plot_advancement
      };
    } catch (error) {
      this.logger.error('Chapter generation', error);
      throw error;
    }
  }

  /**
   * Parse and validate chapter generation response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated chapter data
   */
  parseChapter(response) {
    // Use robust JSON parser
    const parsed = JSONParser.parseResponse(response, 'generate-chapter');
    
    if (parsed) {
      try {
        // Validate with schema
        const validated = ChapterSchema.parse(parsed);
        this.logger.info('Chapter JSON successfully parsed and validated');
        return validated;
      } catch (schemaError) {
        this.logger.error('Chapter data failed schema validation', schemaError);
      }
    }
    
    // Return fallback chapter
    return {
        title: "Chapter 1: The Beginning",
        content: "The story begins in an unknown place, where our protagonist faces the first challenge of their journey. As they stand at the threshold of adventure, uncertainty and possibility stretch out before them like an uncharted map. What lies ahead will test their courage, wisdom, and resolve in ways they cannot yet imagine.",
        summary: "The protagonist begins their journey",
        key_events: ["Story introduction", "Character establishment"],
        character_development: ["Initial character motivation revealed"],
        plot_advancement: "Sets up the main story conflict"
      };
  }

  /**
   * Extract story title from context
   * @param {Object} context - Story context
   * @returns {string} Story title
   */
  getStoryTitle(context) {
    return context['story-initializer_result']?.title || 
           context.story_title || 
           'Untitled Story';
  }

  /**
   * Extract story genre from context
   * @param {Object} context - Story context
   * @returns {string} Story genre
   */
  getStoryGenre(context) {
    return context['story-initializer_result']?.genre || 
           context.story_genre || 
           'adventure';
  }

  /**
   * Extract story setting from context
   * @param {Object} context - Story context
   * @returns {string} Story setting
   */
  getStorySetting(context) {
    const initResult = context['story-initializer_result'];
    if (initResult?.setting) {
      return `${initResult.setting.location} in ${initResult.setting.time_period}, ${initResult.setting.atmosphere}`;
    }
    return context.story_setting || 'unknown location';
  }

  /**
   * Extract main character from context
   * @param {Object} context - Story context
   * @returns {string} Main character description
   */
  getMainCharacter(context) {
    const initResult = context['story-initializer_result'];
    const createdChar = context['create-character_result'];
    
    if (initResult?.main_character) {
      return `${initResult.main_character.name}, ${initResult.main_character.role}, motivated by ${initResult.main_character.motivation}`;
    }
    
    if (createdChar) {
      return `${createdChar.name}, ${createdChar.role}, ${createdChar.personality}`;
    }
    
    return 'the protagonist';
  }

  /**
   * Extract initial conflict from context
   * @param {Object} context - Story context
   * @returns {string} Initial conflict
   */
  getInitialConflict(context) {
    return context['story-initializer_result']?.initial_conflict || 
           context.initial_conflict || 
           'A mysterious challenge awaits';
  }

  /**
   * Extract story tone from context
   * @param {Object} context - Story context
   * @returns {string} Story tone
   */
  getStoryTone(context) {
    return context['story-initializer_result']?.tone || 
           context.story_tone || 
           'adventurous';
  }

  /**
   * Format character details from context
   * @param {Object} context - Story context
   * @returns {string} Formatted character information
   */
  formatCharacterDetails(context) {
    const details = [];
    
    if (context['create-character_result']) {
      const char = context['create-character_result'];
      details.push(`${char.name}: ${char.role}, ${char.personality}`);
      if (char.background) details.push(`Background: ${char.background}`);
      if (char.motivation) details.push(`Motivation: ${char.motivation}`);
    }
    
    return details.length > 0 ? details.join('\n') : 'Character details to be established';
  }

  /**
   * Format world details from context
   * @param {Object} context - Story context
   * @returns {string} Formatted world information
   */
  formatWorldDetails(context) {
    const details = [];
    
    if (context['world-builder_result']) {
      const world = context['world-builder_result'];
      if (world.location_details) details.push(`Location: ${world.location_details}`);
      if (world.environmental_elements) details.push(`Environment: ${world.environmental_elements}`);
      if (world.cultural_context) details.push(`Culture: ${world.cultural_context}`);
    }
    
    return details.length > 0 ? details.join('\n') : 'World details to be established';
  }

  /**
   * Get scene content from context
   * @param {Object} context - Story context
   * @returns {string} Scene content or placeholder
   */
  getSceneContent(context) {
    return context['generate-scene_result']?.scene_content || 
           context.scene_content || 
           'Scene content to be generated';
  }

  /**
   * Count words in text
   * @param {string} text - Text to count
   * @returns {number} Word count
   */
  countWords(text) {
    if (!text || typeof text !== 'string') return 0;
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  }

  /**
   * Format scene setting from scene builder result
   * @param {Object} sceneResult - Scene builder result
   * @returns {string} Formatted scene setting
   */
  formatSceneSetting(sceneResult) {
    if (!sceneResult?.scene_setting) {
      return 'Scene setting to be determined in narrative';
    }
    
    const setting = sceneResult.scene_setting;
    return `Location: ${setting.location}, Time: ${setting.time_of_day}, Weather: ${setting.weather}, Atmosphere: ${setting.atmosphere}`;
  }

  /**
   * Format environmental details from scene builder result
   * @param {Object} sceneResult - Scene builder result  
   * @returns {string} Formatted environmental details
   */
  formatEnvironmentalDetails(sceneResult) {
    if (!sceneResult?.environmental_details) {
      return 'Environmental details to be established in narrative';
    }
    
    const env = sceneResult.environmental_details;
    const details = [];
    if (env.visual_elements?.length) details.push(`Visual: ${env.visual_elements.join(', ')}`);
    if (env.sounds?.length) details.push(`Sounds: ${env.sounds.join(', ')}`);
    if (env.smells?.length) details.push(`Smells: ${env.smells.join(', ')}`);
    if (env.lighting) details.push(`Lighting: ${env.lighting}`);
    
    return details.length > 0 ? details.join(' | ') : 'Rich sensory details to be woven into narrative';
  }

  /**
   * Format scene mood from scene builder result
   * @param {Object} sceneResult - Scene builder result
   * @returns {string} Formatted scene mood
   */
  formatSceneMood(sceneResult) {
    if (!sceneResult?.scene_mood) {
      return 'Scene mood to be established through narrative';
    }
    
    const mood = sceneResult.scene_mood;
    return `Emotional tone: ${mood.emotional_tone}, Tension: ${mood.tension_level}, Pacing: ${mood.pacing}, Intimacy: ${mood.intimacy}`;
  }

  /**
   * Get target length based on story phase and context
   * @param {Object} context - Execution context
   * @returns {string} Target length description
   */
  getTargetLength(context) {
    const phase = context.structure_analysis?.current_phase || 'rising_action';
    
    // Adjust length based on story phase
    const phaseLengths = {
      exposition: '600-1000',
      rising_action: '800-1200', 
      climax: '1000-1500',
      falling_action: '600-1000',
      resolution: '500-800'
    };
    
    return phaseLengths[phase] || '800-1200';
  }
}

module.exports = GenerateChapter;