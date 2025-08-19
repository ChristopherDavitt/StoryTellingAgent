const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');

/**
 * Zod schema for validating story director responses
 * Ensures consistent JSON structure from AI responses
 */
const DirectorResponseSchema = z.object({
  continue_flow: z.boolean(),
  insert_agents: z.array(z.string()).optional(),
  reason: z.string(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  next_decision_point: z.string().optional()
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
   * @returns {Object} { continue_flow: boolean, insert_agents: Array, reason: string, priority: string }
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
  
  <instructions>
    Evaluate if the story flow needs additional agents at this decision point.
    
    **IMPORTANT**: You can ONLY use agents from the available_agents list. Do not invent or use agent names not in this list.
    
    **CRITICAL**: Be conservative. Only insert agents if:
    1. Required information is completely missing (no characters when characters are needed)
    2. Critical story elements are undefined (no world details when scene requires specific setting)
    3. Agent results show obvious gaps that need addressing
    
    **AVOID** inserting agents if:
    - Content already exists (characters are present, plot points exist)
    - Previous agents have already handled the requirements
    - The story can continue without additional processing
    
    Look at the story_context carefully:
    - memory_retrieved: shows if memory was loaded
    - scene_generated: shows if scene content exists
    - dialogue_generated: shows if dialogue was created
    - plot_updated: shows if plot was advanced
    - characters: actual character data
    - plot_points: actual plot data
    
    Available agents you can insert:
    {{available_agents}}
    
    Return JSON with:
    {
      "continue_flow": boolean,
      "insert_agents": ["agent-name", ...],
      "reason": "explanation",
      "priority": "low|medium|high"
    }
  </instructions>
</story_director_evaluation>`;

    const variables = {
      decision_point: context.decision_point,
      step_index: context.step_index,
      story_context: this.formatContext(context.current_context),
      recent_results: this.formatResults(context.executed_results),
      available_agents: context.available_agents ? context.available_agents.join(', ') : 'No agents available'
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
    try {
      // Extract JSON from response if wrapped in text
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : response;
      
      const parsed = JSON.parse(jsonStr);
      return DirectorResponseSchema.parse(parsed);
    } catch (error) {
      this.logger.error('Failed to parse director response', error);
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