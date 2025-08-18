const { logger } = require('../utils/logger');
const _ = require('lodash');

/**
 * GenerateChapter - Compiles all scene elements into a cohesive chapter
 * Combines scenes, dialogue, and plot elements into final chapter content
 */
class GenerateChapter {
  constructor(options = {}) {
    this.name = 'generate-chapter';
    this.logger = options.logger || logger;
  }

  /**
   * Compile chapter from all previous agent results
   * @param {Object} context - Execution context with all story elements
   * @returns {Object} Complete chapter data
   */
  async execute(context) {
    try {
      this.logger.info('Compiling chapter from story elements');
      
      const chapter = {
        chapter_number: context.current_chapter || '1',
        title: this.generateChapterTitle(context),
        content: this.compileChapterContent(context),
        word_count: 0,
        summary: this.generateChapterSummary(context),
        key_events: this.extractKeyEvents(context),
        character_development: this.extractCharacterDevelopment(context),
        plot_advancement: this.extractPlotAdvancement(context)
      };
      
      chapter.word_count = this.countWords(chapter.content);
      
      this.logger.info(`Chapter compiled: "${chapter.title}" (${chapter.word_count} words)`);
      
      return chapter;
    } catch (error) {
      this.logger.error('Chapter generation', error);
      throw error;
    }
  }

  /**
   * Generate chapter title from context
   * @param {Object} context - Story context
   * @returns {string} Chapter title
   */
  generateChapterTitle(context) {
    if (context.scene_content) {
      // Extract key theme or location from scene
      const scene = context.scene_content;
      const words = scene.split(' ').slice(0, 50).join(' ');
      
      // Simple title generation based on content
      if (words.includes('forest') || words.includes('woods')) return 'Into the Woods';
      if (words.includes('castle') || words.includes('palace')) return 'The Castle Gates';
      if (words.includes('journey') || words.includes('travel')) return 'The Journey Begins';
      if (words.includes('battle') || words.includes('fight')) return 'The Confrontation';
    }
    
    return `Chapter ${context.current_chapter || '1'}`;
  }

  /**
   * Compile all content into cohesive chapter text
   * @param {Object} context - Story context
   * @returns {string} Complete chapter content
   */
  compileChapterContent(context) {
    const sections = [];
    
    // Add scene content
    if (context.scene_content) {
      sections.push(context.scene_content);
    }
    
    // Add dialogue if available
    if (context.dialogue_exchanges && context.dialogue_exchanges.length > 0) {
      const dialogueText = this.formatDialogue(context.dialogue_exchanges, context.narrative_beats || []);
      sections.push(dialogueText);
    }
    
    // Add any additional scene elements
    if (context.character_actions && context.character_actions.length > 0) {
      const actionText = this.formatCharacterActions(context.character_actions);
      sections.push(actionText);
    }
    
    return sections.join('\n\n');
  }

  /**
   * Format dialogue exchanges into narrative text
   * @param {Array} dialogues - Dialogue exchange objects
   * @param {Array} narrativeBeats - Narrative beats between dialogue
   * @returns {string} Formatted dialogue text
   */
  formatDialogue(dialogues, narrativeBeats = []) {
    const formatted = [];
    
    dialogues.forEach((exchange, index) => {
      // Add narrative beat before dialogue if available
      if (narrativeBeats[index]) {
        formatted.push(narrativeBeats[index]);
      }
      
      // Format dialogue with proper punctuation
      const dialogue = `"${exchange.dialogue}"`;
      const attribution = exchange.character;
      
      if (exchange.emotion && exchange.emotion !== 'neutral') {
        formatted.push(`${dialogue} ${attribution} said ${exchange.emotion}.`);
      } else {
        formatted.push(`${dialogue} ${attribution} said.`);
      }
    });
    
    return formatted.join(' ');
  }

  /**
   * Format character actions into narrative text
   * @param {Array} actions - Character action objects
   * @returns {string} Formatted action text
   */
  formatCharacterActions(actions) {
    return actions.map(action => 
      `${action.character} ${action.action}, feeling ${action.emotion}.`
    ).join(' ');
  }

  /**
   * Generate chapter summary
   * @param {Object} context - Story context
   * @returns {string} Chapter summary
   */
  generateChapterSummary(context) {
    const summaryParts = [];
    
    if (context.scene_purpose) {
      summaryParts.push(context.scene_purpose);
    }
    
    if (context.plot_advancement) {
      summaryParts.push(context.plot_advancement);
    }
    
    if (context.scene_impact) {
      summaryParts.push(context.scene_impact);
    }
    
    return summaryParts.length > 0 ? summaryParts.join(' ') : 'Chapter develops the story forward.';
  }

  /**
   * Extract key events from context
   * @param {Object} context - Story context
   * @returns {Array} Key events
   */
  extractKeyEvents(context) {
    const events = [];
    
    if (context.new_plot_points) {
      events.push(...context.new_plot_points.map(plot => plot.event));
    }
    
    if (context.character_actions) {
      events.push(...context.character_actions.map(action => 
        `${action.character} ${action.action}`
      ));
    }
    
    return events;
  }

  /**
   * Extract character development from context
   * @param {Object} context - Story context
   * @returns {Array} Character development points
   */
  extractCharacterDevelopment(context) {
    if (context.character_development && Array.isArray(context.character_development)) {
      return context.character_development.map(dev => 
        `${dev.character}: ${dev.development}`
      );
    }
    
    return [];
  }

  /**
   * Extract plot advancement from context
   * @param {Object} context - Story context
   * @returns {string} Plot advancement summary
   */
  extractPlotAdvancement(context) {
    return context.story_progression || context.plot_advancement || 'Story continues to develop.';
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