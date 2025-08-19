const { logger } = require('./utils/logger');
const AgentRegistry = require('./core/agent-registry');
const FlowEngine = require('./core/flow-engine');
const StoryDirector = require('./agents/story-director');
const StoryInitializer = require('./agents/story-initializer');
const MemoryRetriever = require('./agents/memory-retriever');
const GenerateScene = require('./agents/generate-scene');
const GenerateDialogue = require('./agents/generate-dialogue');
const UpdatePlot = require('./agents/update-plot');
const GenerateChapter = require('./agents/generate-chapter');
const CreateCharacter = require('./agents/create-character');
const WorldBuilder = require('./agents/world-builder');
const MemoryUpdater = require('./agents/memory-updater');
const { CHAPTER_FLOW, STORY_INITIALIZATION_FLOW } = require('./flows/chapter-flow');
const redisService = require('./services/redis-client');
const chapterReader = require('./utils/chapter-reader');
const readline = require('readline');
async function main() {
  try {
    logger.info('🚀 Starting StoryTelling AI Bot');
    
    // Initialize Redis connection
    await redisService.connect();
    
    // Test Redis connection
    await redisService.set('test', 'StoryTelling AI Bot Connected');
    const testResult = await redisService.get('test');
    logger.info(`📡 Redis test: ${testResult}`);
    
    // Initialize core components
    const agentRegistry = new AgentRegistry();
    const storyDirector = new StoryDirector();
    const flowEngine = new FlowEngine(agentRegistry, storyDirector);
    
    // Initialize all agents
    const storyInitializer = new StoryInitializer();
    const memoryRetriever = new MemoryRetriever();
    const generateScene = new GenerateScene();
    const generateDialogue = new GenerateDialogue();
    const updatePlot = new UpdatePlot();
    const generateChapter = new GenerateChapter();
    const createCharacter = new CreateCharacter();
    const worldBuilder = new WorldBuilder();
    const memoryUpdater = new MemoryUpdater();
    
    // Register all agents
    agentRegistry.registerAgent('story-director', storyDirector);
    agentRegistry.registerAgent('story-initializer', storyInitializer);
    agentRegistry.registerAgent('memory-retriever', memoryRetriever);
    agentRegistry.registerAgent('generate-scene', generateScene);
    agentRegistry.registerAgent('generate-dialogue', generateDialogue);
    agentRegistry.registerAgent('update-plot', updatePlot);
    agentRegistry.registerAgent('generate-chapter', generateChapter);
    agentRegistry.registerAgent('create-character', createCharacter);
    agentRegistry.registerAgent('world-builder', worldBuilder);
    agentRegistry.registerAgent('memory-updater', memoryUpdater);
    
    logger.info('✅ Core components initialized');
    logger.info(`📋 Available flows: ${Object.keys({ CHAPTER_FLOW, STORY_INITIALIZATION_FLOW }).join(', ')}`);
    logger.info(`🤖 Registered ${agentRegistry.listAgents().length} agents: ${agentRegistry.listAgents().join(', ')}`);
    
    // Example: Run a basic flow with mock data
    logger.info('🎮 Running demo story initialization...');
    const result = await flowEngine.executeFlow(STORY_INITIALIZATION_FLOW, {
      user_prompt: "Tell me a story about a brave knight searching for a lost dragon",
      story_id: "demo_story_001",
      current_chapter: "1"
    });
    
    logger.info('✨ Demo story completed successfully!');
    logger.info('🎯 StoryTelling AI Bot ready for story generation');
    
  } catch (error) {
    logger.error('Main application startup', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  logger.info('👋 Shutting down StoryTelling AI Bot');
  await redisService.disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('👋 Shutting down StoryTelling AI Bot');
  await redisService.disconnect();
  process.exit(0);
});

main();