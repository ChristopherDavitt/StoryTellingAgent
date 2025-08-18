const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');

/**
 * Zod schema for plot update response
 */
const PlotUpdateSchema = z.object({
  new_plot_points: z.array(z.object({
    event: z.string(),
    importance: z.enum(['low', 'medium', 'high']),
    status: z.enum(['introduced', 'developing', 'resolved']),
    chapter: z.string()
  })),
  resolved_plot_points: z.array(z.string()),
  story_progression: z.string(),
  next_story_beats: z.array(z.string()),
  tension_level: z.enum(['low', 'medium', 'high']),
  pacing_notes: z.string()
});

/**
 * UpdatePlot - Advances story plot points and manages narrative progression
 * Tracks plot development, resolves conflicts, and sets up future events
 */
class UpdatePlot {
  constructor(options = {}) {
    this.name = 'update-plot';
    this.logger = options.logger || logger;
  }

  /**
   * Update plot progression based on recent story events
   * @param {Object} context - Execution context with story data
   * @returns {Object} Updated plot information
   */
  async execute(context) {
    const template = `
<plot_update>
  <current_story_state>
    <existing_plot_points>{{existing_plot_points}}</existing_plot_points>
    <recent_events>{{recent_events}}</recent_events>
    <character_actions>{{character_actions}}</character_actions>
    <current_chapter>{{current_chapter}}</current_chapter>
  </current_story_state>
  
  <story_analysis>
    <themes>{{themes}}</themes>
    <genre>{{genre}}</genre>
    <target_length>{{target_length}}</target_length>
    <story_phase>{{story_phase}}</story_phase>
  </story_analysis>
  
  <instructions>
    Analyze the current story state and update the plot progression:
    
    1. Review existing plot points and determine which are resolved
    2. Identify new plot developments from recent events
    3. Ensure story maintains proper pacing and tension
    4. Set up future story beats that feel natural
    5. Consider character arcs and thematic development
    
    Return JSON with:
    {
      "new_plot_points": [
        {
          "event": "what happens",
          "importance": "low/medium/high",
          "status": "introduced/developing/resolved",
          "chapter": "chapter identifier"
        }
      ],
      "resolved_plot_points": ["list of resolved plot point IDs"],
      "story_progression": "overall narrative advancement",
      "next_story_beats": ["upcoming story events"],
      "tension_level": "low/medium/high",
      "pacing_notes": "observations about story rhythm"
    }
  </instructions>
</plot_update>`;

    const variables = {
      existing_plot_points: this.formatPlotPoints(context.plot_points || []),
      recent_events: this.formatRecentEvents(context),
      character_actions: this.formatCharacterActions(context.character_actions || []),
      current_chapter: context.current_chapter || '1',
      themes: (context.themes || []).join(', '),
      genre: context.genre || 'adventure',
      target_length: context.target_length || 'medium',
      story_phase: context.story_phase || 'development'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Updating plot for chapter ${variables.current_chapter}`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT4, {
        temperature: 0.7,
        maxTokens: 1000,
        systemPrompt: "You are a story structure expert managing plot progression and narrative pacing. Always respond with valid JSON."
      });

      const result = this.parsePlotUpdate(response);
      
      this.logger.info(`Plot updated: ${result.new_plot_points.length} new points, ${result.resolved_plot_points.length} resolved`);
      
      return result;
    } catch (error) {
      this.logger.error('Plot update', error);
      throw error;
    }
  }

  /**
   * Parse and validate plot update response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated plot update data
   */
  parsePlotUpdate(response) {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : response;
      
      const parsed = JSON.parse(jsonStr);
      return PlotUpdateSchema.parse(parsed);
    } catch (error) {
      this.logger.error('Failed to parse plot update', error);
      
      return {
        new_plot_points: [
          {
            event: "Story continues to develop",
            importance: "medium",
            status: "developing",
            chapter: "current"
          }
        ],
        resolved_plot_points: [],
        story_progression: "Story advances naturally",
        next_story_beats: ["Character faces new challenge"],
        tension_level: "medium",
        pacing_notes: "Story maintains steady progression"
      };
    }
  }

  /**
   * Format existing plot points for template
   * @param {Array} plotPoints - Plot point objects
   * @returns {string} Formatted plot points
   */
  formatPlotPoints(plotPoints) {
    if (!plotPoints || plotPoints.length === 0) {
      return 'No existing plot points';
    }
    
    return plotPoints.map(plot => 
      `${plot.id || 'unknown'}: ${plot.event} (${plot.importance || 'medium'} importance, ${plot.resolved || 'ongoing'})`
    ).join('\n');
  }

  /**
   * Format recent events from context
   * @param {Object} context - Execution context
   * @returns {string} Formatted recent events
   */
  formatRecentEvents(context) {
    const events = [];
    
    if (context.scene_content) {
      events.push(`Scene: ${context.scene_content.substring(0, 100)}...`);
    }
    
    if (context.dialogue_exchanges) {
      events.push(`Dialogue: ${context.dialogue_exchanges.length} exchanges`);
    }
    
    if (context.last_result) {
      events.push(`Last action: ${JSON.stringify(context.last_result).substring(0, 100)}...`);
    }
    
    return events.length > 0 ? events.join('\n') : 'No recent events to analyze';
  }

  /**
   * Format character actions for template
   * @param {Array} actions - Character action objects
   * @returns {string} Formatted character actions
   */
  formatCharacterActions(actions) {
    if (!actions || actions.length === 0) {
      return 'No specific character actions recorded';
    }
    
    return actions.map(action => 
      `${action.character}: ${action.action} (${action.emotion})`
    ).join('\n');
  }
}

module.exports = UpdatePlot;