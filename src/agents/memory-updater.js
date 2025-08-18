const { logger } = require('../utils/logger');

/**
 * MemoryUpdater - Stores new story elements and updates in Redis
 * Manages persistent story state and context for retrieval
 */
class MemoryUpdater {
  constructor(options = {}) {
    this.name = 'memory-updater';
    this.logger = options.logger || logger;
    this.redisClient = options.redisClient; // Will be injected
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
      
      if (!this.redisClient) {
        this.logger.info('Redis not connected, logging memory updates');
        return this.logMemoryUpdates(context);
      }
      
      const updates = await this.updateRedisMemory(context);
      
      this.logger.info(`Memory updated: ${updates.updated_items} items`);
      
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
      // Update characters
      if (context.characters) {
        for (const character of context.characters) {
          const key = `story:${storyId}:characters:${character.id || character.name}`;
          await this.redisClient.hSet(key, character);
          updates.updated_items++;
        }
      }
      
      // Update new characters from story initialization
      if (context.main_character) {
        const key = `story:${storyId}:characters:${context.main_character.name}`;
        await this.redisClient.hSet(key, context.main_character);
        updates.new_items++;
      }
      
      // Update plot points
      if (context.new_plot_points) {
        for (const plot of context.new_plot_points) {
          const plotId = `plot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          const key = `story:${storyId}:plot:${plotId}`;
          await this.redisClient.hSet(key, { ...plot, id: plotId });
          updates.new_items++;
        }
      }
      
      // Update world details
      if (context.setting || context.world_details) {
        const worldKey = `story:${storyId}:world`;
        const worldData = context.setting || context.world_details;
        await this.redisClient.hSet(worldKey, worldData);
        updates.updated_items++;
      }
      
      // Update story metadata
      if (context.title || context.genre || context.themes) {
        const metaKey = `story:${storyId}:metadata`;
        const metadata = {
          title: context.title,
          genre: context.genre,
          themes: JSON.stringify(context.themes || []),
          last_updated: new Date().toISOString()
        };
        await this.redisClient.hSet(metaKey, metadata);
        updates.updated_items++;
      }
      
      // Update relationships if present
      if (context.relationship_changes) {
        for (const rel of context.relationship_changes) {
          const relId = `rel_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          const key = `story:${storyId}:relationships:${relId}`;
          await this.redisClient.hSet(key, { ...rel, id: relId });
          updates.new_items++;
        }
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

  /**
   * Set Redis client for memory operations
   * @param {Object} redisClient - Connected Redis client
   */
  setRedisClient(redisClient) {
    this.redisClient = redisClient;
    this.logger.info('Redis client connected to memory updater');
  }
}

module.exports = MemoryUpdater;