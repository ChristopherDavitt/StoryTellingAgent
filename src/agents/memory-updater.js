const { logger } = require('../utils/logger');
const redisService = require('../services/redis-client');

/**
 * MemoryUpdater - Stores new story elements and updates in Redis
 * Manages persistent story state and context for retrieval
 */
class MemoryUpdater {
  constructor(options = {}) {
    this.name = 'memory-updater';
    this.logger = options.logger || logger;
  }

  /**
   * Update story memory with new information
   * @param {Object} context - Execution context with story updates
   * @returns {Object} Update confirmation
   */
  async execute(context) {
    const storyId = context.story_id;
    
    try {
      this.logger.info(`Updating memory for story: ${storyId}`);
      
      if (!redisService.isConnected) {
        this.logger.info('Redis not connected, logging memory updates');
        return this.logMemoryUpdates(context);
      }
      
      const updates = await this.updateRedisMemory(context);
      
      this.logger.info(`Memory updated: ${updates.updated_items} items, ${updates.new_items} new items`);
      
      return updates;
    } catch (error) {
      this.logger.error('Memory update', error);
      throw error;
    }
  }

  /**
   * Update Redis with story memory
   * @param {Object} context - Story context
   * @returns {Object} Update results
   */
  async updateRedisMemory(context) {
    const storyId = context.story_id;
    const updates = { updated_items: 0, new_items: 0 };
    
    try {
      // Store story initialization data
      if (context['story-initializer_result']) {
        const initData = context['story-initializer_result'];
        const metaKey = `story:${storyId}:metadata`;
        const metadata = {
          title: initData.title,
          genre: initData.genre,
          themes: JSON.stringify(initData.themes || []),
          tone: initData.tone,
          initial_conflict: initData.initial_conflict,
          last_updated: new Date().toISOString()
        };
        await redisService.set(metaKey, metadata);
        updates.new_items++;

        // Store main character
        if (initData.main_character) {
          const charKey = `story:${storyId}:characters:${initData.main_character.name}`;
          await redisService.set(charKey, initData.main_character);
          updates.new_items++;
        }

        // Store setting
        if (initData.setting) {
          const settingKey = `story:${storyId}:setting`;
          await redisService.set(settingKey, initData.setting);
          updates.new_items++;
        }
      }

      // Store created characters
      if (context['create-character_result']) {
        const character = context['create-character_result'];
        const charKey = `story:${storyId}:characters:${character.name}`;
        await redisService.set(charKey, character);
        updates.new_items++;
      }

      // Store world details
      if (context['world-builder_result']) {
        const worldData = context['world-builder_result'];
        const worldKey = `story:${storyId}:world`;
        await redisService.set(worldKey, worldData);
        updates.new_items++;
      }

      // Store generated chapters (holistic generation)
      if (context['generate-chapter_result']) {
        const chapter = context['generate-chapter_result'];
        const chapterKey = `story:${storyId}:chapter:${chapter.chapter_number}`;
        await redisService.set(chapterKey, chapter);
        updates.new_items++;

        // Update story metadata with chapter info
        const metaKey = `story:${storyId}:metadata`;
        const existingMeta = await redisService.get(metaKey) || {};
        const updatedMeta = {
          ...existingMeta,
          last_chapter: chapter.chapter_number,
          total_chapters: Math.max(existingMeta.total_chapters || 0, parseInt(chapter.chapter_number)),
          last_updated: new Date().toISOString()
        };
        await redisService.set(metaKey, updatedMeta);
        updates.updated_items++;
      }

      // Store compiled chapters (compilation generation)
      if (context['compile-chapter_result']) {
        const chapter = context['compile-chapter_result'];
        const chapterKey = `story:${storyId}:chapter:${chapter.chapter_number}`;
        await redisService.set(chapterKey, chapter);
        updates.new_items++;

        // Update story metadata with chapter info
        const metaKey = `story:${storyId}:metadata`;
        const existingMeta = await redisService.get(metaKey) || {};
        const updatedMeta = {
          ...existingMeta,
          last_chapter: chapter.chapter_number,
          total_chapters: Math.max(existingMeta.total_chapters || 0, parseInt(chapter.chapter_number)),
          last_updated: new Date().toISOString()
        };
        await redisService.set(metaKey, updatedMeta);
        updates.updated_items++;
      }

      // Store plot updates
      if (context['update-plot_result']) {
        const plotUpdate = context['update-plot_result'];
        const plotKey = `story:${storyId}:plot:latest`;
        await redisService.set(plotKey, plotUpdate);
        updates.updated_items++;
      }

      // Store scene content
      if (context['generate-scene_result']) {
        const scene = context['generate-scene_result'];
        const sceneKey = `story:${storyId}:scenes:${Date.now()}`;
        await redisService.set(sceneKey, scene);
        updates.new_items++;
      }
      
      return updates;
    } catch (error) {
      this.logger.error('Redis memory update', error);
      throw error;
    }
  }

  /**
   * Log memory updates when Redis is not available
   * @param {Object} context - Story context
   * @returns {Object} Mock update results
   */
  logMemoryUpdates(context) {
    const updates = { updated_items: 0, new_items: 0 };
    
    if (context.characters) {
      this.logger.info(`Would update ${context.characters.length} characters`);
      updates.updated_items += context.characters.length;
    }
    
    if (context.main_character) {
      this.logger.info(`Would store main character: ${context.main_character.name}`);
      updates.new_items++;
    }
    
    if (context.new_plot_points) {
      this.logger.info(`Would store ${context.new_plot_points.length} new plot points`);
      updates.new_items += context.new_plot_points.length;
    }
    
    if (context.setting) {
      this.logger.info(`Would update world setting: ${JSON.stringify(context.setting)}`);
      updates.updated_items++;
    }
    
    if (context.title) {
      this.logger.info(`Would store story metadata: ${context.title} (${context.genre})`);
      updates.updated_items++;
    }
    
    return updates;
  }

}

module.exports = MemoryUpdater;