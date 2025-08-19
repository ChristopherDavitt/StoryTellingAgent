const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for validating story director responses
 * Ensures consistent JSON structure from AI responses
 */
const DirectorResponseSchema = z.object({
  continue_flow: z.boolean(),
  insert_agents: z.array(z.string()).optional(),
  reason: z.string(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  next_decision_point: z.string().optional(),
  structure_guidance: z.string().optional()
});

/**
 * StoryDirector - AI agent that makes decisions at flow decision points
 * Evaluates story context and determines if additional agents should be inserted
 */
class StoryDirector {
  constructor(options = {}) {
    this.name = 'story-director';
    this.logger = options.logger || logger;
  }

  /**
   * Evaluate story context at a decision point and determine next actions
   * @param {Object} context - Current flow context with decision point info
   * @param {string} context.decision_point - Current decision point identifier
   * @param {Object} context.current_context - Full execution context
   * @param {number} context.step_index - Current step in flow
   * @param {Array} context.executed_results - Previous agent results
   * @param {Array} context.available_agents - List of available agents
   * @param {Object} context.structure_analysis - Story structure analysis result
   * @returns {Object} { continue_flow: boolean, insert_agents: Array, reason: string, priority: string, structure_guidance: string }
   */
  async evaluate(context) {
    const template = `
<story_director_evaluation>
  <context>
    <decision_point>{{decision_point}}</decision_point>
    <current_step>{{step_index}}</current_step>
    <story_context>{{story_context}}</story_context>
    <recent_results>{{recent_results}}</recent_results>
    <available_agents>{{available_agents}}</available_agents>
  </context>
  
  <story_structure_analysis>
    <current_phase>{{current_phase}}</current_phase>
    <phase_progress>{{phase_progress}}</phase_progress>
    <story_momentum>{{story_momentum}}</story_momentum>
    <tension_level>{{tension_level}}</tension_level>
    <conflict_status>{{conflict_status}}</conflict_status>
    <next_story_needs>{{next_story_needs}}</next_story_needs>
    <phase_transition_proximity>{{phase_transition_proximity}}</phase_transition_proximity>
  </story_structure_analysis>
  
  <instructions>
    Evaluate story flow needs based on BOTH current context AND story structure phase:
    
    **STORY STRUCTURE GUIDANCE:**
    
    **EXPOSITION** (Setup):
    - Priority: World-building, character introductions, scene-builder
    - Liberal use of create-character for establishing cast
    - Focus on setting establishment and initial conflict introduction
    
    **RISING ACTION** (Development):
    - Priority: Character dynamics, relationship development, plot complications
    - Selective character creation only when essential for plot
    - Emphasize character-manager for relationship tracking
    - Build tension through scene development
    
    **CLIMAX** (Peak):
    - Priority: Focus ALL energy on existing conflicts and characters
    - NO new character creation unless absolutely plot-critical
    - Minimize new elements, maximize existing element usage
    - High tension scenes, dramatic confrontations
    
    **FALLING ACTION** (Consequences):
    - Priority: Resolve subconflicts, show consequences of climax
    - Character development showing impact of climax events
    - Begin wrapping up loose ends
    
    **RESOLUTION** (Conclusion):
    - Priority: Final character development, relationship conclusions
    - Tie up all remaining plot threads
    - NO new major elements introduced
    
    **DECISION LOGIC:**
    Current Phase: {{current_phase}} ({{phase_progress}}% complete)
    
    Based on story structure analysis, determine what agents are needed:
    1. Does current phase require specific types of agents?
    2. Are we missing critical elements for this story phase?
    3. Should we restrict certain agents based on story phase?
    
    **IMPORTANT**: You can ONLY use agents from the available_agents list.
    
    Available agents: {{available_agents}}
    
    Return JSON with:
    {
      "continue_flow": boolean,
      "insert_agents": ["agent-name", ...],
      "reason": "explanation including structure phase rationale",
      "priority": "low|medium|high",
      "structure_guidance": "guidance based on story phase for next steps"
    }
  </instructions>
</story_director_evaluation>`;

    const variables = {
      decision_point: context.decision_point,
      step_index: context.step_index,
      story_context: this.formatContext(context.current_context),
      recent_results: this.formatResults(context.executed_results),
      available_agents: context.available_agents ? context.available_agents.join(', ') : 'No agents available',
      // Story structure variables
      current_phase: context.structure_analysis?.current_phase || 'rising_action',
      phase_progress: Math.round((context.structure_analysis?.phase_progress || 0.5) * 100) + '%',
      story_momentum: context.structure_analysis?.story_momentum || 'building',
      tension_level: context.structure_analysis?.tension_level || 'medium',
      conflict_status: JSON.stringify(context.structure_analysis?.conflict_status || {}),
      next_story_needs: context.structure_analysis?.next_story_needs?.join(', ') || 'Continue story development',
      phase_transition_proximity: Math.round((context.structure_analysis?.phase_transition_proximity || 0.3) * 100) + '%'
    };

    const prompt = insertIntoTemplate(template, variables);
    
    try {
      this.logger.info(`Story Director evaluating: ${context.decision_point}`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a story director AI that makes conservative decisions about narrative flow. Only insert agents when absolutely necessary. If agents have already run or content exists, avoid duplicating work. Always respond with valid JSON."
      });

      const result = this.parseDirectorResponse(response);
      
      this.logger.info(`Director decision: ${result.reason}`);
      
      return result;
    } catch (error) {
      this.logger.error('Story Director evaluation', error);
      throw error;
    }
  }

  /**
   * Parse and validate the LLM response into structured format
   * @param {string} response - Raw LLM response containing JSON
   * @returns {Object} Validated director response object
   */
  parseDirectorResponse(response) {
    const parsed = JSONParser.parseResponse(response, 'story-director');
    
    if (parsed) {
      try {
        return DirectorResponseSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Director response failed schema validation', schemaError);
      }
    }
    
    // Return safe default
    const defaultResponse = {
      continue_flow: true,
      insert_agents: [],
      reason: 'Failed to parse director response, continuing with default flow',
      priority: 'medium'
    };
    this.logger.info('Using default director response', defaultResponse);
    return defaultResponse;
  }

  /**
   * Format execution context for LLM consumption
   * @param {Object} context - Full execution context
   * @returns {string} JSON string of relevant context data
   */
  formatContext(context) {
    const relevant = {
      story_id: context.story_id,
      current_chapter: context.current_chapter,
      last_agent: context.last_agent,
      characters: context.characters || context['memory-retriever_result']?.characters || [],
      plot_points: context.plot_points || context['memory-retriever_result']?.plot_points || [],
      memory_retrieved: !!context['memory-retriever_result'],
      scene_generated: !!context['generate-scene_result'],
      dialogue_generated: !!context['generate-dialogue_result'],
      plot_updated: !!context['update-plot_result']
    };
    
    return JSON.stringify(relevant, null, 2);
  }

  /**
   * Format recent execution results for LLM consumption
   * @param {Array} results - Array of agent execution results
   * @returns {string|Array} Formatted results summary
   */
  formatResults(results) {
    if (!results || results.length === 0) {
      return 'No previous results';
    }
    
    const lastThree = results.slice(-3);
    return lastThree.map(result => ({
      agent: result.agent,
      summary: this.summarizeResult(result.result)
    }));
  }

  /**
   * Create a brief summary of an agent result
   * @param {any} result - Agent execution result
   * @returns {string} Summarized result
   */
  summarizeResult(result) {
    if (typeof result === 'string') {
      return result.length > 100 ? result.substring(0, 100) + '...' : result;
    }
    
    if (typeof result === 'object') {
      return `Object with keys: ${Object.keys(result).join(', ')}`;
    }
    
    return String(result);
  }

  /**
   * Standard agent interface - executes evaluation
   * @param {Object} context - Execution context
   * @returns {Object} Director evaluation result
   */
  async execute(context) {
    return this.evaluate(context);
  }
}

module.exports = StoryDirector;