const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const _ = require('lodash');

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
  
  <character_details>
    {{character_details}}
  </character_details>
  
  <world_context>
    {{world_details}}
  </world_context>
  
  <chapter_requirements>
    <chapter_number>{{chapter_number}}</chapter_number>
    <target_length>500-800 words</target_length>
    <scene_content>{{scene_content}}</scene_content>
    <previous_context>{{previous_context}}</previous_context>
  </chapter_requirements>
  
  <instructions>
    Write a compelling chapter that:
    1. Continues the story naturally from the previous context
    2. Develops characters and relationships through actions and dialogue
    3. Advances the plot meaningfully
    4. Uses vivid, immersive prose appropriate to the genre and tone
    5. Maintains narrative tension and pacing
    6. Ends with a hook or transition that leads to the next chapter
    
    Write in third person past tense with rich descriptions and natural dialogue.
    
    CRITICAL JSON FORMAT REQUIREMENTS:
    - Return ONLY valid JSON with NO additional text
    - ALL content must be on SINGLE LINES (no literal line breaks in strings)
    - Use \\n for paragraph breaks within content strings
    - Use \\" for quotes within strings
    - NO line breaks anywhere inside string values
    
    Return JSON with this exact structure:
    {
      "title": "Chapter title that captures the essence",
      "content": "The complete chapter narrative with \\n\\n for paragraph breaks and \\"quoted dialogue\\" properly escaped",
      "summary": "Brief summary of what happens in this chapter",
      "key_events": ["event 1", "event 2", "event 3"],
      "character_development": ["character growth or revelation"],
      "plot_advancement": "How this chapter advances the overall story"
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
      character_details: this.formatCharacterDetails(context),
      world_details: this.formatWorldDetails(context),
      chapter_number: context.current_chapter || '1',
      scene_content: this.getSceneContent(context),
      previous_context: context.previous_chapter || 'This is the beginning of the story'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info('Generating chapter content with AI');
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT4, {
        temperature: 0.8,
        maxTokens: 1500,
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
    try {
      // Try multiple JSON extraction methods
      let jsonStr = '';
      
      // Method 1: Look for JSON block with proper braces
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      } else {
        // Method 2: Look between ```json blocks
        const codeBlockMatch = response.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
        if (codeBlockMatch) {
          jsonStr = codeBlockMatch[1];
        } else {
          // Method 3: Try the entire response
          jsonStr = response.trim();
        }
      }
      
      // Clean up common JSON issues
      jsonStr = jsonStr
        .replace(/[\u0000-\u001F\u007F-\u009F]/g, '') // Remove control characters
        .replace(/\n/g, '\\n') // Escape actual newlines
        .replace(/\r/g, '\\r') // Escape carriage returns
        .replace(/\t/g, '\\t') // Escape tabs
        .replace(/\\/g, '\\\\') // Escape backslashes (but not double-escaped ones)
        .replace(/\\\\n/g, '\\n') // Fix double-escaped newlines
        .replace(/\\\\r/g, '\\r') // Fix double-escaped carriage returns
        .replace(/\\\\t/g, '\\t'); // Fix double-escaped tabs
      
      this.logger.info('Attempting to parse JSON response');
      const parsed = JSON.parse(jsonStr);
      
      // Validate with schema
      const validated = ChapterSchema.parse(parsed);
      this.logger.info('Chapter JSON successfully parsed and validated');
      return validated;
      
    } catch (parseError) {
      this.logger.error('Failed to parse chapter generation', parseError);
      this.logger.info('Raw response excerpt:', response.substring(0, 500) + '...');
      
      // Try to extract at least the content if JSON parsing fails
      const contentMatch = response.match(/"content"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      const titleMatch = response.match(/"title"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      
      return {
        title: titleMatch ? titleMatch[1] : "Chapter 1: The Beginning",
        content: contentMatch ? contentMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"') : 
          "The story begins in an unknown place, where our protagonist faces the first challenge of their journey. As they stand at the threshold of adventure, uncertainty and possibility stretch out before them like an uncharted map. What lies ahead will test their courage, wisdom, and resolve in ways they cannot yet imagine.",
        summary: "The protagonist begins their journey",
        key_events: ["Story introduction", "Character establishment"],
        character_development: ["Initial character motivation revealed"],
        plot_advancement: "Sets up the main story conflict"
      };
    }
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
}

module.exports = GenerateChapter;