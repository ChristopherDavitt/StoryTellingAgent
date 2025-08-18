const { logger } = require('../utils/logger');

/**
 * MemoryRetriever - Retrieves relevant story context from Redis
 * Fetches characters, plot points, relationships, and world details
 */
class MemoryRetriever {
  constructor(options = {}) {
    this.name = 'memory-retriever';
    this.logger = options.logger || logger;
    this.redisClient = options.redisClient; // Will be injected when Redis is set up
  }

  /**
   * Retrieve relevant story context based on current needs
   * @param {Object} context - Execution context
   * @param {string} context.story_id - Story identifier
   * @param {string} context.retrieval_type - Type of memory to retrieve
   * @returns {Object} Retrieved story context
   */
  async execute(context) {
    const storyId = context.story_id;
    const retrievalType = context.retrieval_type || 'all';

    try {
      this.logger.info(`Retrieving ${retrievalType} memory for story: ${storyId}`);

      // For now, return mock data until Redis is connected
      if (!this.redisClient) {
        this.logger.info('Redis not connected, using mock memory data');
        return this.getMockMemoryData(storyId, retrievalType);
      }

      const memoryData = await this.retrieveFromRedis(storyId, retrievalType);
      
      this.logger.info(`Retrieved ${Object.keys(memoryData).length} memory items`);
      
      return memoryData;
    } catch (error) {
      this.logger.error('Memory retrieval', error);
      
      // Return empty context on error
      return {
        characters: [],
        plot_points: [],
        relationships: [],
        world_details: {},
        themes: []
      };
    }
  }

  /**
   * Retrieve memory data from Redis
   * @param {string} storyId - Story identifier  
   * @param {string} retrievalType - Type of data to retrieve
   * @returns {Object} Memory data
   */
  async retrieveFromRedis(storyId, retrievalType) {
    const memoryData = {};

    try {
      if (retrievalType === 'all' || retrievalType === 'characters') {
        const characterKeys = await this.redisClient.keys(`story:${storyId}:characters:*`);
        memoryData.characters = [];
        
        for (const key of characterKeys) {
          const character = await this.redisClient.hGetAll(key);
          memoryData.characters.push(character);
        }
      }

      if (retrievalType === 'all' || retrievalType === 'plot') {
        const plotKeys = await this.redisClient.keys(`story:${storyId}:plot:*`);
        memoryData.plot_points = [];
        
        for (const key of plotKeys) {
          const plot = await this.redisClient.hGetAll(key);
          memoryData.plot_points.push(plot);
        }
      }

      if (retrievalType === 'all' || retrievalType === 'world') {
        const worldKey = `story:${storyId}:world`;
        const worldData = await this.redisClient.hGetAll(worldKey);
        memoryData.world_details = worldData;
      }

      if (retrievalType === 'all' || retrievalType === 'relationships') {
        const relationshipKeys = await this.redisClient.keys(`story:${storyId}:relationships:*`);
        memoryData.relationships = [];
        
        for (const key of relationshipKeys) {
          const relationship = await this.redisClient.hGetAll(key);
          memoryData.relationships.push(relationship);
        }
      }

      return memoryData;
    } catch (error) {
      this.logger.error('Redis memory retrieval', error);
      throw error;
    }
  }

  /**
   * Get mock memory data for development/testing
   * @param {string} storyId - Story identifier
   * @param {string} retrievalType - Type of data to retrieve  
   * @returns {Object} Mock memory data
   */
  getMockMemoryData(storyId, retrievalType) {
    const mockData = {
      characters: [
        {
          id: 'char_001',
          name: 'Aria',
          role: 'protagonist',
          age: '24',
          motivation: 'seeking her lost brother',
          personality: 'brave, determined, caring',
          current_status: 'traveling through the forest'
        },
        {
          id: 'char_002', 
          name: 'Theron',
          role: 'mentor',
          age: '45',
          motivation: 'protecting ancient secrets',
          personality: 'wise, mysterious, protective',
          current_status: 'guiding Aria'
        }
      ],
      plot_points: [
        {
          id: 'plot_001',
          event: 'Aria discovers her brother is missing',
          chapter: '1',
          importance: 'high',
          resolved: 'false'
        },
        {
          id: 'plot_002',
          event: 'Meeting with the mysterious mentor Theron',
          chapter: '2', 
          importance: 'medium',
          resolved: 'true'
        }
      ],
      relationships: [
        {
          character_a: 'Aria',
          character_b: 'Theron',
          relationship_type: 'mentor-student',
          status: 'developing trust',
          notes: 'Theron is slowly earning Aria\'s confidence'
        }
      ],
      world_details: {
        setting: 'medieval fantasy realm',
        current_location: 'Whispering Woods',
        time_of_day: 'late afternoon',
        weather: 'overcast with light rain',
        atmosphere: 'mysterious and slightly ominous'
      },
      themes: ['family bonds', 'courage', 'trust', 'self-discovery']
    };

    // Filter by retrieval type if specified
    if (retrievalType !== 'all') {
      const filtered = {};
      if (retrievalType === 'characters') filtered.characters = mockData.characters;
      if (retrievalType === 'plot') filtered.plot_points = mockData.plot_points;
      if (retrievalType === 'world') filtered.world_details = mockData.world_details;
      if (retrievalType === 'relationships') filtered.relationships = mockData.relationships;
      return filtered;
    }

    return mockData;
  }

  /**
   * Set Redis client for memory operations
   * @param {Object} redisClient - Connected Redis client
   */
  setRedisClient(redisClient) {
    this.redisClient = redisClient;
    this.logger.info('Redis client connected to memory retriever');
  }
}

module.exports = MemoryRetriever;