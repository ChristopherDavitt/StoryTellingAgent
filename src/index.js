const { logger } = require('./utils/logger');
const AgentRegistry = require('./core/agent-registry');
const FlowEngine = require('./core/flow-engine');
// Core active agents
const StoryDirector = require('./agents/story-director');
const StoryInitializer = require('./agents/story-initializer');
const MemoryRetriever = require('./agents/memory-retriever');
const GenerateChapter = require('./agents/generate-chapter');
const CreateCharacter = require('./agents/create-character');
const MemoryUpdater = require('./agents/memory-updater');
const CharacterManager = require('./agents/character-manager');
// New intelligent agents
const PromptAnalyzer = require('./agents/prompt-analyzer');
const StoryStructureAnalyzer = require('./agents/story-structure-analyzer');
const SceneBuilder = require('./agents/scene-builder');
const { INTELLIGENT_CHAPTER_FLOW, STORY_INITIALIZATION_FLOW } = require('./flows/chapter-flow');
const redisService = require('./services/redis-client');
const chapterReader = require('./utils/chapter-reader');
const StoryManager = require('./utils/story-manager');
const readline = require('readline');
const WorldBuilder = require('./agents/world-builder');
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
    
    // Initialize core agents
    const storyInitializer = new StoryInitializer();
    const memoryRetriever = new MemoryRetriever();
    const generateChapter = new GenerateChapter();
    const createCharacter = new CreateCharacter();
    const memoryUpdater = new MemoryUpdater();
    const worldBuilder = new WorldBuilder();
    const characterManager = new CharacterManager();
    // Initialize intelligent agents
    const promptAnalyzer = new PromptAnalyzer();
    const storyStructureAnalyzer = new StoryStructureAnalyzer();
    const sceneBuilder = new SceneBuilder();
    
    // Register core agents
    agentRegistry.registerAgent('story-director', storyDirector);
    agentRegistry.registerAgent('world-builder', worldBuilder);
    agentRegistry.registerAgent('story-initializer', storyInitializer);
    agentRegistry.registerAgent('memory-retriever', memoryRetriever);
    agentRegistry.registerAgent('generate-chapter', generateChapter);
    agentRegistry.registerAgent('create-character', createCharacter);
    agentRegistry.registerAgent('memory-updater', memoryUpdater);
    agentRegistry.registerAgent('character-manager', characterManager);
    // Register intelligent agents
    agentRegistry.registerAgent('prompt-analyzer', promptAnalyzer);
    agentRegistry.registerAgent('story-structure-analyzer', storyStructureAnalyzer);
    agentRegistry.registerAgent('scene-builder', sceneBuilder);
    
    logger.info('✅ Core components initialized');
    logger.info(`📋 Available flows: ${Object.keys({ INTELLIGENT_CHAPTER_FLOW, STORY_INITIALIZATION_FLOW }).join(', ')}`);
    logger.info(`🤖 Registered ${agentRegistry.listAgents().length} agents: ${agentRegistry.listAgents().join(', ')}`);
    
    // Interactive story selection
    const storyManager = new StoryManager();
    const storyChoice = await storyManager.selectStoryOption();
    
    if (storyChoice.action === 'exit') {
      logger.info('👋 Goodbye!');
      storyManager.close();
      return;
    }
    
    let result;
    
    if (storyChoice.action === 'new_story') {
      // Start new story with STORY_INITIALIZATION_FLOW
      logger.info(`🎮 Starting new story: "${storyChoice.story_prompt}"`);
      result = await flowEngine.executeFlow(STORY_INITIALIZATION_FLOW, {
        user_prompt: storyChoice.story_prompt,
        story_id: storyChoice.story_id,
        current_chapter: "1"
      });
      logger.info(`✨ New story "${storyChoice.story_id}" created successfully!`);
      
    } else if (storyChoice.action === 'continue_story') {
      // Continue existing story with INTELLIGENT_CHAPTER_FLOW
      logger.info(`📖 Continuing story: "${storyChoice.story_metadata.title}"`);
      logger.info(`🎬 User direction: "${storyChoice.user_prompt}"`);
      const storyContext = await storyManager.getStoryContext(storyChoice.story_id);
      
      // Add user prompt to context for intelligent flow
      storyContext.user_prompt = storyChoice.user_prompt;
      storyContext.current_chapter = storyChoice.next_chapter;
      
      result = await flowEngine.executeFlow(INTELLIGENT_CHAPTER_FLOW, storyContext);
      logger.info(`✨ Chapter ${storyChoice.next_chapter} completed successfully!`);
    }
    
    storyManager.close();
    logger.info('🎯 StoryTelling AI Bot session completed');
    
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