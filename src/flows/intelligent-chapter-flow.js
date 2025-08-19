const { logger } = require('../utils/logger');

// Import all agents
const PromptAnalyzer = require('../agents/prompt-analyzer');
const StoryStructureAnalyzer = require('../agents/story-structure-analyzer');
const StoryDirector = require('../agents/story-director');
const MemoryRetriever = require('../agents/memory-retriever');
const CharacterManager = require('../agents/character-manager');
const CreateCharacter = require('../agents/create-character');
const SceneBuilder = require('../agents/scene-builder');
const GenerateChapter = require('../agents/generate-chapter');
const MemoryUpdater = require('../agents/memory-updater');

/**
 * IntelligentChapterFlow - Orchestrates story generation with structure awareness
 * Handles the complete flow from user prompt to chapter generation
 */
class IntelligentChapterFlow {
  constructor(options = {}) {
    this.name = 'intelligent-chapter-flow';
    this.logger = options.logger || logger;
    
    // Initialize all agents
    this.promptAnalyzer = new PromptAnalyzer();
    this.structureAnalyzer = new StoryStructureAnalyzer();
    this.storyDirector = new StoryDirector();
    this.memoryRetriever = new MemoryRetriever();
    this.characterManager = new CharacterManager();
    this.createCharacter = new CreateCharacter();
    this.sceneBuilder = new SceneBuilder();
    this.generateChapter = new GenerateChapter();
    this.memoryUpdater = new MemoryUpdater();
    
    // Available agents for director decisions
    this.availableAgents = [
      'memory-retriever',
      'character-manager', 
      'create-character',
      'scene-builder',
      'generate-chapter',
      'memory-updater'
    ];
  }

  /**
   * Execute intelligent chapter generation flow
   * @param {Object} context - Initial context
   * @param {string} context.user_prompt - User's story direction
   * @param {string} context.story_id - Story identifier
   * @param {string} context.current_chapter - Chapter number
   * @returns {Object} Generated chapter and updated context
   */
  async execute(context) {
    this.logger.info(`Starting intelligent chapter flow for chapter ${context.current_chapter || '1'}`);
    
    const flowContext = { ...context };
    
    try {
      // PHASE 1: Analyze user prompt and story structure
      this.logger.info('Phase 1: Analysis');
      await this.analysisPhase(flowContext);
      
      // PHASE 2: Make intelligent decisions about needed agents
      this.logger.info('Phase 2: Decision Making');
      await this.decisionPhase(flowContext);
      
      // PHASE 3: Execute selected agents in optimal order
      this.logger.info('Phase 3: Agent Execution');
      await this.executionPhase(flowContext);
      
      // PHASE 4: Generate final chapter
      this.logger.info('Phase 4: Chapter Generation');
      await this.chapterGenerationPhase(flowContext);
      
      // PHASE 5: Update memory with results
      this.logger.info('Phase 5: Memory Update');
      await this.memoryUpdatePhase(flowContext);
      
      this.logger.info(`Intelligent chapter flow completed successfully`);
      
      return {
        success: true,
        chapter: flowContext.chapter_result,
        updated_context: flowContext,
        flow_decisions: flowContext.flow_decisions
      };
      
    } catch (error) {
      this.logger.error('Intelligent chapter flow failed', error);
      throw error;
    }
  }

  /**
   * Phase 1: Analyze prompt and story structure
   * @param {Object} context - Flow context
   */
  async analysisPhase(context) {
    // Analyze user prompt first
    this.logger.info('Analyzing user prompt...');
    const promptAnalysis = await this.promptAnalyzer.execute({
      user_prompt: context.user_prompt,
      ...context
    });
    context.prompt_analysis = promptAnalysis;
    
    // Get story context from memory if needed
    if (!context.memory_loaded && context.story_id) {
      this.logger.info('Retrieving story context from memory...');
      const memoryData = await this.memoryRetriever.execute({
        story_id: context.story_id,
        retrieval_type: 'all'
      });
      context.memory_retriever_result = memoryData;
      context.memory_loaded = true;
    }
    
    // Analyze story structure
    this.logger.info('Analyzing story structure...');
    const structureAnalysis = await this.structureAnalyzer.execute(context);
    context.structure_analysis = structureAnalysis;
    
    this.logger.info(`Analysis complete: ${promptAnalysis.prompt_clarity} prompt, ${structureAnalysis.current_phase} phase`);
  }

  /**
   * Phase 2: Make decisions about which agents to run
   * @param {Object} context - Flow context
   */
  async decisionPhase(context) {
    const directorContext = {
      decision_point: 'chapter_generation_planning',
      step_index: 0,
      current_context: context,
      executed_results: [],
      available_agents: this.availableAgents,
      structure_analysis: context.structure_analysis
    };
    
    this.logger.info('Story director making agent selection decisions...');
    const directorDecision = await this.storyDirector.evaluate(directorContext);
    context.director_result = directorDecision;
    
    // Build execution plan based on director decision and prompt analysis
    context.execution_plan = this.buildExecutionPlan(context);
    
    this.logger.info(`Decision made: ${directorDecision.reason}`);
    this.logger.info(`Execution plan: ${context.execution_plan.map(a => a.agent).join(' → ')}`);
  }

  /**
   * Phase 3: Execute selected agents in optimal order
   * @param {Object} context - Flow context
   */
  async executionPhase(context) {
    context.execution_results = [];
    
    for (const step of context.execution_plan) {
      this.logger.info(`Executing ${step.agent} agent...`);
      
      try {
        let result;
        
        switch (step.agent) {
          case 'character-manager':
            result = await this.characterManager.execute(context);
            context.character_manager_result = result;
            break;
            
          case 'create-character':
            result = await this.createCharacter.execute(context);
            context.create_character_result = result;
            break;
            
          case 'scene-builder':
            result = await this.sceneBuilder.execute(context);
            context.scene_builder_result = result;
            break;
            
          default:
            this.logger.warn(`Unknown agent in execution plan: ${step.agent}`);
            continue;
        }
        
        context.execution_results.push({
          agent: step.agent,
          result: result,
          success: true
        });
        
        this.logger.info(`${step.agent} executed successfully`);
        
      } catch (error) {
        this.logger.error(`${step.agent} execution failed`, error);
        context.execution_results.push({
          agent: step.agent,
          error: error.message,
          success: false
        });
      }
    }
  }

  /**
   * Phase 4: Generate final chapter using all context
   * @param {Object} context - Flow context
   */
  async chapterGenerationPhase(context) {
    this.logger.info('Generating chapter with full context...');
    
    const chapterResult = await this.generateChapter.execute(context);
    context.chapter_result = chapterResult;
    
    this.logger.info(`Chapter generated: "${chapterResult.title}" (${chapterResult.word_count} words)`);
  }

  /**
   * Phase 5: Update memory with all results
   * @param {Object} context - Flow context
   */
  async memoryUpdatePhase(context) {
    if (context.story_id) {
      this.logger.info('Updating story memory...');
      
      const memoryResult = await this.memoryUpdater.execute({
        story_id: context.story_id,
        'generate-chapter_result': context.chapter_result,
        'create-character_result': context.create_character_result,
        'scene-builder_result': context.scene_builder_result,
        'character-manager_result': context.character_manager_result
      });
      
      context.memory_update_result = memoryResult;
      this.logger.info(`Memory updated: ${memoryResult.updated_items} items updated, ${memoryResult.new_items} new items`);
    }
  }

  /**
   * Build intelligent execution plan based on analysis
   * @param {Object} context - Flow context
   * @returns {Array} Execution plan with agents and reasons
   */
  buildExecutionPlan(context) {
    const plan = [];
    const promptAnalysis = context.prompt_analysis;
    const structureAnalysis = context.structure_analysis;
    const directorDecision = context.director_result;
    
    // Always consider character management in story-driven phases
    const phaseNeedsCharacters = ['exposition', 'rising_action'].includes(structureAnalysis.current_phase);
    if (phaseNeedsCharacters || promptAnalysis.elements_missing.needs_character_creation) {
      plan.push({
        agent: 'character-manager',
        reason: 'Story phase or prompt analysis indicates character management needed'
      });
    }
    
    // Add character creation if character manager or prompt analysis suggests it
    if (promptAnalysis.elements_missing.needs_character_creation || 
        context.character_manager_result?.action === 'create_new') {
      plan.push({
        agent: 'create-character',
        reason: 'New character creation identified as needed'
      });
    }
    
    // Add scene building if prompt is vague about setting
    if (promptAnalysis.elements_missing.needs_setting_establishment ||
        promptAnalysis.elements_missing.needs_scene_context ||
        promptAnalysis.creative_freedom_level === 'high') {
      plan.push({
        agent: 'scene-builder',
        reason: 'Scene context needed due to vague prompt or missing setting'
      });
    }
    
    // Include any agents specifically recommended by director
    if (directorDecision.insert_agents && directorDecision.insert_agents.length > 0) {
      for (const agentName of directorDecision.insert_agents) {
        if (!plan.find(p => p.agent === agentName)) {
          plan.push({
            agent: agentName,
            reason: `Story director recommendation: ${directorDecision.reason}`
          });
        }
      }
    }
    
    return plan;
  }

  /**
   * Get a summary of the flow's decisions and results
   * @param {Object} context - Flow context
   * @returns {Object} Flow summary
   */
  getFlowSummary(context) {
    return {
      prompt_analysis: {
        clarity: context.prompt_analysis?.prompt_clarity,
        intent: context.prompt_analysis?.prompt_intent,
        creative_freedom: context.prompt_analysis?.creative_freedom_level
      },
      structure_analysis: {
        phase: context.structure_analysis?.current_phase,
        progress: context.structure_analysis?.phase_progress,
        momentum: context.structure_analysis?.story_momentum
      },
      execution_plan: context.execution_plan?.map(p => p.agent),
      agents_executed: context.execution_results?.map(r => ({ 
        agent: r.agent, 
        success: r.success 
      })),
      chapter_generated: !!context.chapter_result,
      memory_updated: !!context.memory_update_result
    };
  }
}

module.exports = IntelligentChapterFlow;