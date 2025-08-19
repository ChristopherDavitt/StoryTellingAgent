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
const CompileChapter = require('./agents/compile-chapter');
const CreateCharacter = require('./agents/create-character');
const WorldBuilder = require('./agents/world-builder');
const MemoryUpdater = require('./agents/memory-updater');
const CharacterRelationship = require('./agents/character-relationship');
const UpdateCharacter = require('./agents/update-character');
const ContinuityChecker = require('./agents/continuity-checker');
const CharacterManager = require('./agents/character-manager');
const { CHAPTER_FLOW, STORY_INITIALIZATION_FLOW } = require('./flows/chapter-flow');
const redisService = require('./services/redis-client');
const chapterReader = require('./utils/chapter-reader');
const StoryManager = require('./utils/story-manager');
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
    const compileChapter = new CompileChapter();
    const createCharacter = new CreateCharacter();
    const worldBuilder = new WorldBuilder();
    const memoryUpdater = new MemoryUpdater();
    const characterRelationship = new CharacterRelationship();
    const updateCharacter = new UpdateCharacter();
    const continuityChecker = new ContinuityChecker();
    const characterManager = new CharacterManager();
    
    // Register all agents
    agentRegistry.registerAgent('story-director', storyDirector);
    agentRegistry.registerAgent('story-initializer', storyInitializer);
    agentRegistry.registerAgent('memory-retriever', memoryRetriever);
    agentRegistry.registerAgent('generate-scene', generateScene);
    agentRegistry.registerAgent('generate-dialogue', generateDialogue);
    agentRegistry.registerAgent('update-plot', updatePlot);
    agentRegistry.registerAgent('generate-chapter', generateChapter);
    agentRegistry.registerAgent('compile-chapter', compileChapter);
    agentRegistry.registerAgent('create-character', createCharacter);
    agentRegistry.registerAgent('world-builder', worldBuilder);
    agentRegistry.registerAgent('memory-updater', memoryUpdater);
    agentRegistry.registerAgent('character-relationship', characterRelationship);
    agentRegistry.registerAgent('update-character', updateCharacter);
    agentRegistry.registerAgent('continuity-checker', continuityChecker);
    agentRegistry.registerAgent('character-manager', characterManager);
    
    logger.info('✅ Core components initialized');
    logger.info(`📋 Available flows: ${Object.keys({ CHAPTER_FLOW, STORY_INITIALIZATION_FLOW }).join(', ')}`);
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
      // Continue existing story with CHAPTER_FLOW
      logger.info(`📖 Continuing story: "${storyChoice.story_metadata.title}"`);
      const storyContext = await storyManager.getStoryContext(storyChoice.story_id);
      
      result = await flowEngine.executeFlow(CHAPTER_FLOW, storyContext);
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