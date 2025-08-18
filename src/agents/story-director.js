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
  </context>
  
  <instructions>
    Evaluate if the story flow needs additional agents at this decision point.
    Consider:
    - Character development needs
    - Plot consistency requirements
    - Memory/relationship updates
    - World-building gaps
    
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
      recent_results: this.formatResults(context.executed_results)
    };

    const prompt = insertIntoTemplate(template, variables);
    
    try {
      this.logger.info(`Story Director evaluating: ${context.decision_point}`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT4, {
        temperature: 0.3,
        maxTokens: 500,
        systemPrompt: "You are a story director AI that makes decisions about narrative flow. Always respond with valid JSON."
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
      characters: context.characters || [],
      plot_points: context.plot_points || []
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