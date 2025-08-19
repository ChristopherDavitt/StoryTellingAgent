const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for character management decision
 */
const CharacterManagementSchema = z.object({
  action: z.enum(['create_new', 'develop_existing', 'no_action']),
  reasoning: z.string(),
  character_focus: z.string().optional(),
  character_needs: z.array(z.string()).default([]),
  story_impact: z.enum(['low', 'medium', 'high']),
  phase_appropriateness: z.string(),
  recommendations: z.array(z.string()).default([])
});

/**
 * CharacterManager - Decides when to create new characters vs develop existing ones
 * Analyzes story needs and makes intelligent character management decisions
 */
class CharacterManager {
  constructor(options = {}) {
    this.name = 'character-manager';
    this.logger = options.logger || logger;
  }

  /**
   * Analyze character needs and decide on character management action
   * @param {Object} context - Execution context
   * @returns {Object} Character management decision
   */
  async execute(context) {
    const template = `
<character_management_analysis>
  <story_context>
    <current_chapter>{{current_chapter}}</current_chapter>
    <story_stage>{{story_stage}}</story_stage>
    <genre>{{genre}}</genre>
    <story_scope>{{story_scope}}</story_scope>
  </story_context>
  
  <existing_characters>
    <character_count>{{character_count}}</character_count>
    <character_list>{{character_list}}</character_list>
    <character_relationships>{{character_relationships}}</character_relationships>
  </existing_characters>
  
  <scene_requirements>
    <scene_type>{{scene_type}}</scene_type>
    <scene_purpose>{{scene_purpose}}</scene_purpose>
    <plot_needs>{{plot_needs}}</plot_needs>
    <tension_level>{{tension_level}}</tension_level>
  </scene_requirements>
  
  <story_analysis>
    <recent_events>{{recent_events}}</recent_events>
    <character_development_needs>{{character_development_needs}}</character_development_needs>
    <plot_gaps>{{plot_gaps}}</plot_gaps>
  </story_analysis>
  
  <story_structure_context>
    <current_phase>{{current_phase}}</current_phase>
    <phase_progress>{{phase_progress}}</phase_progress>
    <story_momentum>{{story_momentum}}</story_momentum>
    <tension_level>{{tension_level}}</tension_level>
    <character_arc_status>{{character_arc_status}}</character_arc_status>
    <phase_transition_proximity>{{phase_transition_proximity}}</phase_transition_proximity>
  </story_structure_context>
  
  <instructions>
    Analyze character management needs based on BOTH story context AND structural phase:
    
    **STORY STRUCTURE CHARACTER GUIDELINES:**
    
    **EXPOSITION** (Setup - {{current_phase}}):
    - LIBERAL character creation allowed and encouraged
    - Establish main cast, introduce key players
    - Focus on character introductions and basic dynamics
    - Build character foundation for story development
    
    **RISING ACTION** (Development):
    - SELECTIVE character creation only when essential for plot
    - Emphasize existing character development and relationship evolution
    - New characters should complicate or enhance existing dynamics
    - Focus on character growth through challenges
    
    **CLIMAX** (Peak Tension):
    - NO new character creation unless absolutely plot-critical
    - ALL focus on existing character dynamics and conflicts
    - Character actions should resolve established arcs
    - Maximize tension through existing relationships
    
    **FALLING ACTION** (Consequences):
    - Generally NO new characters (story winding down)
    - Focus on character consequences from climax
    - Show character growth and change results
    - Process emotional aftermath through existing cast
    
    **RESOLUTION** (Conclusion):
    - NO new character introductions
    - Complete character arc conclusions
    - Show final character states and growth
    - Tie up character relationship threads
    
    **CURRENT ANALYSIS:**
    - Story Phase: {{current_phase}} ({{phase_progress}}% complete)
    - Momentum: {{story_momentum}}
    - Tension: {{tension_level}}
    - Phase Transition: {{phase_transition_proximity}}% to next phase
    
    **DECISION LOGIC:**
    1. Does current story phase allow character creation?
    2. Are existing characters sufficient for phase requirements?
    3. Do character arcs need development for current phase?
    4. Would new characters serve or harm story structure?
    
    **Action Options:**
    - "create_new": Introduce new character (must justify against phase restrictions)
    - "develop_existing": Focus on current character development (specify which aspects)
    - "no_action": Character situation adequate for current phase
    
    Return JSON with this structure:
    {
      "action": "create_new/develop_existing/no_action",
      "reasoning": "Decision explanation including story phase considerations",
      "character_focus": "Which character(s) to focus on (if develop_existing)",
      "character_needs": ["specific character needs if creating new"],
      "story_impact": "low/medium/high",
      "phase_appropriateness": "how this decision fits the current story phase",
      "recommendations": ["specific recommendations for character management"]
    }
  </instructions>
</character_management_analysis>`;

    const variables = {
      current_chapter: context.current_chapter || '1',
      story_stage: this.determineStoryStage(context),
      genre: this.getGenre(context),
      story_scope: this.determineStoryScope(context),
      character_count: this.getCharacterCount(context),
      character_list: this.formatCharacterList(context),
      character_relationships: this.formatRelationships(context),
      scene_type: this.getSceneType(context),
      scene_purpose: this.getScenePurpose(context),
      plot_needs: this.getPlotNeeds(context),
      tension_level: this.getTensionLevel(context),
      recent_events: this.getRecentEvents(context),
      character_development_needs: this.getCharacterDevelopmentNeeds(context),
      plot_gaps: this.getPlotGaps(context),
      // Story structure variables
      current_phase: context.structure_analysis?.current_phase || 'rising_action',
      phase_progress: Math.round((context.structure_analysis?.phase_progress || 0.5) * 100) + '%',
      story_momentum: context.structure_analysis?.story_momentum || 'building',
      character_arc_status: this.formatCharacterArcStatus(context.structure_analysis?.character_arc_status || []),
      phase_transition_proximity: Math.round((context.structure_analysis?.phase_transition_proximity || 0.3) * 100) + '%'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info('Analyzing character management needs');
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a character management expert for storytelling. Make intelligent decisions about character creation vs development based on story needs. Always respond with valid JSON."
      });

      const result = this.parseCharacterManagement(response);
      
      this.logger.info(`Character management decision: ${result.action} - ${result.reasoning}`);
      
      return result;
    } catch (error) {
      this.logger.error('Character management analysis', error);
      throw error;
    }
  }

  /**
   * Parse and validate character management response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated character management decision
   */
  parseCharacterManagement(response) {
    const parsed = JSONParser.parseResponse(response, 'character-manager');
    
    if (parsed) {
      try {
        return CharacterManagementSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Character management data failed schema validation', schemaError);
      }
    }
    
    // Return safe default
    return {
      action: 'develop_existing',
      reasoning: 'Character management analysis failed, defaulting to developing existing characters',
      story_impact: 'medium',
      phase_appropriateness: 'Default action appropriate for most story phases',
      recommendations: ['Focus on current character development']
    };
  }

  /**
   * Determine story stage based on context
   * @param {Object} context - Execution context
   * @returns {string} Story stage
   */
  determineStoryStage(context) {
    const chapterNum = parseInt(context.current_chapter || '1');
    
    if (chapterNum <= 3) return 'early';
    if (chapterNum <= 8) return 'middle';
    return 'late';
  }

  /**
   * Get genre from context
   * @param {Object} context - Execution context
   * @returns {string} Story genre
   */
  getGenre(context) {
    return context['story-initializer_result']?.genre || 
           context['memory-retriever_result']?.story_metadata?.genre ||
           'unknown';
  }

  /**
   * Determine story scope based on characters and plot
   * @param {Object} context - Execution context
   * @returns {string} Story scope
   */
  determineStoryScope(context) {
    const charCount = this.getCharacterCount(context);
    
    if (charCount <= 2) return 'intimate';
    if (charCount <= 4) return 'focused';
    if (charCount <= 6) return 'ensemble';
    return 'epic';
  }

  /**
   * Get character count from context
   * @param {Object} context - Execution context
   * @returns {number} Number of characters
   */
  getCharacterCount(context) {
    const characters = [];
    
    if (context['memory-retriever_result']?.characters) {
      characters.push(...context['memory-retriever_result'].characters);
    }
    
    if (context['create-character_result']) {
      characters.push(context['create-character_result']);
    }
    
    // Deduplicate by name
    const uniqueChars = characters.filter((char, index, arr) => 
      arr.findIndex(c => c.name === char.name) === index
    );
    
    return uniqueChars.length;
  }

  /**
   * Format character list for template
   * @param {Object} context - Execution context
   * @returns {string} Character list
   */
  formatCharacterList(context) {
    const characters = [];
    
    if (context['memory-retriever_result']?.characters) {
      characters.push(...context['memory-retriever_result'].characters);
    }
    
    if (context['create-character_result']) {
      characters.push(context['create-character_result']);
    }
    
    if (characters.length === 0) {
      return 'No characters established';
    }
    
    return characters.map(char => 
      `${char.name}: ${char.role || 'unknown role'}, ${char.personality || 'personality undefined'}`
    ).join('\n');
  }

  /**
   * Format relationships for template
   * @param {Object} context - Execution context
   * @returns {string} Relationship information
   */
  formatRelationships(context) {
    const relationships = context['memory-retriever_result']?.relationships || [];
    
    if (relationships.length === 0) {
      return 'No established relationships';
    }
    
    return relationships.map(rel => 
      `${rel.character_a} & ${rel.character_b}: ${rel.relationship_type}`
    ).join('\n');
  }

  /**
   * Get scene type from context
   * @param {Object} context - Execution context
   * @returns {string} Scene type
   */
  getSceneType(context) {
    return context.scene_type || 
           context['generate-scene_result']?.scene_purpose ||
           'narrative scene';
  }

  /**
   * Get scene purpose from context
   * @param {Object} context - Execution context
   * @returns {string} Scene purpose
   */
  getScenePurpose(context) {
    return context['generate-scene_result']?.scene_purpose ||
           'advance the story';
  }

  /**
   * Get plot needs from context
   * @param {Object} context - Execution context
   * @returns {string} Plot needs
   */
  getPlotNeeds(context) {
    const needs = [];
    
    if (context['update-plot_result']?.plot_advancement) {
      needs.push(context['update-plot_result'].plot_advancement);
    }
    
    if (context['story-initializer_result']?.initial_conflict) {
      needs.push(`Core conflict: ${context['story-initializer_result'].initial_conflict}`);
    }
    
    return needs.length > 0 ? needs.join(', ') : 'No specific plot needs identified';
  }

  /**
   * Get tension level from context
   * @param {Object} context - Execution context
   * @returns {string} Tension level
   */
  getTensionLevel(context) {
    return context['generate-scene_result']?.tension_level || 'medium';
  }

  /**
   * Get recent events from context
   * @param {Object} context - Execution context
   * @returns {string} Recent events
   */
  getRecentEvents(context) {
    const events = [];
    
    if (context['generate-chapter_result']?.key_events) {
      events.push(...context['generate-chapter_result'].key_events);
    }
    
    if (context['compile-chapter_result']?.key_events) {
      events.push(...context['compile-chapter_result'].key_events);
    }
    
    return events.length > 0 ? events.join(', ') : 'No recent events recorded';
  }

  /**
   * Get character development needs from context
   * @param {Object} context - Execution context
   * @returns {string} Development needs
   */
  getCharacterDevelopmentNeeds(context) {
    const needs = [];
    
    if (context['update-character_result']?.character_developments) {
      const devs = context['update-character_result'].character_developments;
      needs.push(`Recent developments: ${devs.length} character changes`);
    }
    
    if (context['character-relationship_result']?.emotional_impact) {
      const impact = context['character-relationship_result'].emotional_impact;
      needs.push(`Relationship impact: ${impact}`);
    }
    
    return needs.length > 0 ? needs.join(', ') : 'No specific development needs identified';
  }

  /**
   * Get plot gaps from context
   * @param {Object} context - Execution context
   * @returns {string} Plot gaps
   */
  getPlotGaps(context) {
    if (context['continuity-checker_result']?.continuity_issues) {
      const issues = context['continuity-checker_result'].continuity_issues;
      const plotIssues = issues.filter(issue => issue.issue_type === 'plot_contradiction');
      
      if (plotIssues.length > 0) {
        return `${plotIssues.length} plot consistency issues identified`;
      }
    }
    
    return 'No significant plot gaps identified';
  }

  /**
   * Format character arc status for template
   * @param {Array} characterArcs - Character arc status array
   * @returns {string} Formatted character arc information
   */
  formatCharacterArcStatus(characterArcs) {
    if (!characterArcs || characterArcs.length === 0) {
      return 'No character arc status available';
    }
    
    return characterArcs.map(arc => 
      `${arc.character}: ${arc.arc_stage} stage, ${arc.growth_needed ? 'needs growth' : 'stable'}`
    ).join('\n');
  }
}

module.exports = CharacterManager;