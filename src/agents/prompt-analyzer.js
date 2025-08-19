const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for prompt analysis response
 */
const PromptAnalysisSchema = z.object({
  prompt_clarity: z.enum(['very_clear', 'clear', 'somewhat_vague', 'vague', 'very_vague']),
  prompt_specificity: z.enum(['highly_specific', 'specific', 'moderate', 'general', 'very_general']),
  elements_provided: z.object({
    characters_mentioned: z.array(z.string()),
    setting_details: z.array(z.string()),
    actions_specified: z.array(z.string()),
    dialogue_requested: z.boolean(),
    emotional_tone: z.string().optional(),
    plot_direction: z.string().optional()
  }),
  elements_missing: z.object({
    needs_character_creation: z.boolean(),
    needs_setting_establishment: z.boolean(),
    needs_scene_context: z.boolean(),
    needs_conflict_development: z.boolean(),
    needs_relationship_context: z.boolean()
  }),
  prompt_intent: z.enum([
    'continue_story',
    'introduce_character', 
    'develop_relationship',
    'advance_plot',
    'create_scene',
    'resolve_conflict',
    'explore_world',
    'character_development'
  ]),
  story_phase_compatibility: z.object({
    exposition_appropriate: z.boolean(),
    rising_action_appropriate: z.boolean(),
    climax_appropriate: z.boolean(),
    falling_action_appropriate: z.boolean(),
    resolution_appropriate: z.boolean()
  }),
  creative_freedom_level: z.enum(['low', 'medium', 'high']),
  recommended_agents: z.array(z.string()),
  gap_filling_priority: z.enum(['low', 'medium', 'high']),
  analysis_confidence: z.number().min(0).max(1)
});

/**
 * PromptAnalyzer - Analyzes user prompts to identify provided elements and gaps
 * Determines what story elements are specified vs what needs to be created/filled
 */
class PromptAnalyzer {
  constructor(options = {}) {
    this.name = 'prompt-analyzer';
    this.logger = options.logger || logger;
  }

  /**
   * Analyze user prompt to identify provided elements and gaps
   * @param {Object} context - Execution context
   * @param {string} context.user_prompt - The user's story direction prompt
   * @param {Object} context.current_story_state - Current story context
   * @returns {Object} Analysis of what's provided vs what's missing
   */
  async execute(context) {
    const template = `
<prompt_analysis>
  <user_prompt>{{user_prompt}}</user_prompt>
  
  <current_story_context>
    <existing_characters>{{existing_characters}}</existing_characters>
    <established_settings>{{established_settings}}</established_settings>
    <current_relationships>{{current_relationships}}</current_relationships>
    <plot_status>{{plot_status}}</plot_status>
    <story_phase>{{story_phase}}</story_phase>
    <recent_events>{{recent_events}}</recent_events>
  </current_story_context>
  
  <analysis_requirements>
    <chapter_number>{{chapter_number}}</chapter_number>
    <story_momentum>{{story_momentum}}</story_momentum>
    <available_agents>{{available_agents}}</available_agents>
  </analysis_requirements>
  
  <instructions>
    Analyze the user's prompt to determine what story elements are provided versus what needs to be created or filled in:
    
    **PROMPT ANALYSIS DIMENSIONS:**
    
    1. **CLARITY ASSESSMENT:**
       - Very Clear: Specific instructions with clear outcomes
       - Clear: Good direction with some specifics
       - Somewhat Vague: General direction, some specifics missing
       - Vague: General direction, many gaps
       - Very Vague: Minimal direction, requires significant creative interpretation
    
    2. **ELEMENTS PROVIDED DETECTION:**
       - Characters: Are specific characters mentioned by name?
       - Setting: Is location, time, or atmosphere specified?
       - Actions: Are specific events or actions described?
       - Dialogue: Is conversation or character speech indicated?
       - Emotional Tone: Is mood, tension, or feeling specified?
       - Plot Direction: Is story progression or outcome hinted at?
    
    3. **GAP IDENTIFICATION:**
       - Missing Characters: Does prompt assume characters not yet established?
       - Missing Setting: Does prompt need location/scene context not provided?
       - Missing Context: Does prompt require story background not available?
       - Missing Relationships: Does prompt assume character dynamics not established?
    
    4. **INTENT CLASSIFICATION:**
       - Continue Story: General story progression
       - Introduce Character: Bringing in new character
       - Develop Relationship: Focus on character interactions
       - Advance Plot: Moving main storyline forward
       - Create Scene: Establishing setting/atmosphere
       - Resolve Conflict: Addressing existing tensions
       - Explore World: Expanding world-building
       - Character Development: Internal character growth
    
    5. **STORY PHASE COMPATIBILITY:**
       Based on current story phase, is this prompt appropriate?
       - Exposition: World-building, character intro prompts work well
       - Rising Action: Conflict development, relationship prompts ideal
       - Climax: High-tension, confrontation prompts fit
       - Falling Action: Consequence, resolution prompts appropriate
       - Resolution: Conclusion, wrap-up prompts suitable
    
    6. **CREATIVE FREEDOM ASSESSMENT:**
       - Low: Very specific instructions, little interpretation needed
       - Medium: Some specifics provided, moderate creative freedom
       - High: Vague prompt requiring significant creative interpretation
    
    **AGENT RECOMMENDATION LOGIC:**
    Based on gaps and prompt intent, suggest which agents would be most helpful:
    - create-character: If new characters needed
    - scene-builder: If setting/atmosphere missing
    - character-manager: If relationship dynamics unclear
    - world-builder: If world context needed
    
    Return JSON with this structure:
    {
      "prompt_clarity": "very_clear/clear/somewhat_vague/vague/very_vague",
      "prompt_specificity": "highly_specific/specific/moderate/general/very_general",
      "elements_provided": {
        "characters_mentioned": ["character names if mentioned"],
        "setting_details": ["any setting elements mentioned"],
        "actions_specified": ["specific actions described"],
        "dialogue_requested": true/false,
        "emotional_tone": "tone if specified",
        "plot_direction": "direction if indicated"
      },
      "elements_missing": {
        "needs_character_creation": true/false,
        "needs_setting_establishment": true/false,
        "needs_scene_context": true/false,
        "needs_conflict_development": true/false,
        "needs_relationship_context": true/false
      },
      "prompt_intent": "continue_story/introduce_character/develop_relationship/etc",
      "story_phase_compatibility": {
        "exposition_appropriate": true/false,
        "rising_action_appropriate": true/false,
        "climax_appropriate": true/false,
        "falling_action_appropriate": true/false,
        "resolution_appropriate": true/false
      },
      "creative_freedom_level": "low/medium/high",
      "recommended_agents": ["agent-name", "agent-name"],
      "gap_filling_priority": "low/medium/high",
      "analysis_confidence": 0.85
    }
  </instructions>
</prompt_analysis>`;

    const variables = {
      user_prompt: context.user_prompt || 'Continue the story',
      existing_characters: this.formatExistingCharacters(context),
      established_settings: this.formatEstablishedSettings(context),
      current_relationships: this.formatCurrentRelationships(context),
      plot_status: this.formatPlotStatus(context),
      story_phase: context.structure_analysis?.current_phase || 'unknown',
      recent_events: this.formatRecentEvents(context),
      chapter_number: context.current_chapter || '1',
      story_momentum: context.structure_analysis?.story_momentum || 'building',
      available_agents: context.available_agents?.join(', ') || 'No agents specified'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Analyzing user prompt: "${context.user_prompt}"`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a prompt analysis expert for story generation. Carefully analyze user prompts to identify what's provided versus what needs creative filling. Always respond with valid JSON."
      });

      const result = this.parsePromptAnalysis(response);
      
      this.logger.info(`Prompt analysis: ${result.prompt_clarity} clarity, ${result.prompt_intent} intent, ${result.recommended_agents.length} agents recommended`);
      
      return result;
    } catch (error) {
      this.logger.error('Prompt analysis', error);
      throw error;
    }
  }

  /**
   * Parse and validate prompt analysis response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated prompt analysis data
   */
  parsePromptAnalysis(response) {
    const parsed = JSONParser.parseResponse(response, 'prompt-analyzer');
    
    if (parsed) {
      try {
        return PromptAnalysisSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Prompt analysis data failed schema validation', schemaError);
      }
    }
    
    // Return basic fallback analysis
    return {
      prompt_clarity: 'somewhat_vague',
      prompt_specificity: 'moderate',
      elements_provided: {
        characters_mentioned: [],
        setting_details: [],
        actions_specified: [],
        dialogue_requested: false
      },
      elements_missing: {
        needs_character_creation: false,
        needs_setting_establishment: true,
        needs_scene_context: true,
        needs_conflict_development: false,
        needs_relationship_context: false
      },
      prompt_intent: 'continue_story',
      story_phase_compatibility: {
        exposition_appropriate: true,
        rising_action_appropriate: true,
        climax_appropriate: true,
        falling_action_appropriate: true,
        resolution_appropriate: true
      },
      creative_freedom_level: 'medium',
      recommended_agents: ['scene-builder'],
      gap_filling_priority: 'medium',
      analysis_confidence: 0.5
    };
  }

  /**
   * Format existing characters for template
   * @param {Object} context - Execution context
   * @returns {string} Character information
   */
  formatExistingCharacters(context) {
    const characters = context['memory-retriever_result']?.characters || 
                     context.characters || 
                     [];
    
    if (characters.length === 0) {
      return 'No characters established yet';
    }
    
    return characters.map(char => 
      `${char.name}: ${char.role || 'unknown role'}, ${char.personality || 'personality undefined'}`
    ).join('\n');
  }

  /**
   * Format established settings for template
   * @param {Object} context - Execution context
   * @returns {string} Setting information
   */
  formatEstablishedSettings(context) {
    const settings = [];
    
    if (context['story-initializer_result']?.setting) {
      const setting = context['story-initializer_result'].setting;
      settings.push(`Initial Setting: ${setting.location} in ${setting.time_period}, ${setting.atmosphere}`);
    }
    
    if (context['world-builder_result']) {
      const world = context['world-builder_result'];
      if (world.location_details) {
        settings.push(`World Details: ${world.location_details.name} - ${world.location_details.description}`);
      }
    }
    
    if (context['memory-retriever_result']?.world_details) {
      settings.push('Additional world details available in memory');
    }
    
    return settings.length > 0 ? settings.join('\n') : 'No established settings';
  }

  /**
   * Format current relationships for template
   * @param {Object} context - Execution context
   * @returns {string} Relationship information
   */
  formatCurrentRelationships(context) {
    const relationships = context['memory-retriever_result']?.relationships || [];
    
    if (relationships.length === 0) {
      return 'No established character relationships';
    }
    
    return relationships.map(rel => 
      `${rel.character_a} & ${rel.character_b}: ${rel.relationship_type} (${rel.status})`
    ).join('\n');
  }

  /**
   * Format plot status for template
   * @param {Object} context - Execution context
   * @returns {string} Plot status information
   */
  formatPlotStatus(context) {
    const status = [];
    
    if (context['story-initializer_result']?.initial_conflict) {
      status.push(`Main Conflict: ${context['story-initializer_result'].initial_conflict}`);
    }
    
    if (context.structure_analysis?.conflict_status) {
      const conflicts = context.structure_analysis.conflict_status;
      status.push(`Main Conflict Status: ${conflicts.main_conflict}`);
      if (conflicts.subconflicts?.length > 0) {
        status.push(`Subconflicts: ${conflicts.subconflicts.length} tracked`);
      }
    }
    
    const plotPoints = context['memory-retriever_result']?.plot_points || [];
    if (plotPoints.length > 0) {
      const unresolved = plotPoints.filter(p => !p.resolved).length;
      status.push(`Plot Points: ${plotPoints.length} total, ${unresolved} unresolved`);
    }
    
    return status.length > 0 ? status.join('\n') : 'Plot status unclear';
  }

  /**
   * Format recent events for template
   * @param {Object} context - Execution context
   * @returns {string} Recent events
   */
  formatRecentEvents(context) {
    const events = [];
    
    if (context['generate-chapter_result']?.key_events) {
      events.push(...context['generate-chapter_result'].key_events);
    }
    
    if (context['compile-chapter_result']?.key_events) {
      events.push(...context['compile-chapter_result'].key_events);
    }
    
    return events.length > 0 ? events.join(', ') : 'No recent events recorded';
  }
}

module.exports = PromptAnalyzer;