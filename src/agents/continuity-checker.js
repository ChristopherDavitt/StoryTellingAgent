const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for continuity check response
 */
const ContinuityCheckSchema = z.object({
  consistency_score: z.number().min(0).max(10),
  continuity_issues: z.array(z.object({
    issue_type: z.enum(['character_inconsistency', 'plot_contradiction', 'timeline_error', 'world_inconsistency', 'relationship_conflict']),
    severity: z.enum(['minor', 'moderate', 'critical']),
    description: z.string(),
    suggested_fix: z.string(),
    affected_elements: z.array(z.string())
  })),
  consistency_strengths: z.array(z.string()),
  overall_assessment: z.string(),
  recommendations: z.array(z.string())
});

/**
 * ContinuityChecker - Validates story consistency and continuity
 * Checks for plot holes, character inconsistencies, and timeline issues
 */
class ContinuityChecker {
  constructor(options = {}) {
    this.name = 'continuity-checker';
    this.logger = options.logger || logger;
  }

  /**
   * Check story continuity and consistency
   * @param {Object} context - Execution context
   * @returns {Object} Continuity analysis data
   */
  async execute(context) {
    const template = `
<continuity_analysis>
  <story_foundation>
    <story_metadata>{{story_metadata}}</story_metadata>
    <established_characters>{{established_characters}}</established_characters>
    <world_details>{{world_details}}</world_details>
    <initial_setup>{{initial_setup}}</initial_setup>
  </story_foundation>
  
  <current_content>
    <recent_chapters>{{recent_chapters}}</recent_chapters>
    <current_scene>{{current_scene}}</current_scene>
    <character_actions>{{character_actions}}</character_actions>
    <dialogue_content>{{dialogue_content}}</dialogue_content>
  </current_content>
  
  <historical_context>
    <previous_events>{{previous_events}}</previous_events>
    <character_developments>{{character_developments}}</character_developments>
    <relationship_history>{{relationship_history}}</relationship_history>
    <plot_progression>{{plot_progression}}</plot_progression>
  </historical_context>
  
  <continuity_focus>
    <check_areas>{{check_areas}}</check_areas>
    <priority_elements>{{priority_elements}}</priority_elements>
  </continuity_focus>
  
  <instructions>
    Perform a comprehensive continuity check of the story elements:
    
    1. **Character Consistency**: Verify characters act according to established personalities, motivations, and capabilities
    2. **Plot Logic**: Check for plot holes, contradictions, or impossible sequences of events
    3. **Timeline Accuracy**: Ensure events occur in logical temporal order
    4. **World Consistency**: Verify world-building elements remain consistent (rules, geography, culture)
    5. **Relationship Continuity**: Check that character relationships develop logically
    6. **Detail Consistency**: Verify small details (names, appearances, abilities) remain consistent
    
    Rate overall consistency on a scale of 1-10 (10 = perfect continuity).
    
    Return JSON with this structure:
    {
      "consistency_score": 8.5,
      "continuity_issues": [
        {
          "issue_type": "character_inconsistency/plot_contradiction/timeline_error/world_inconsistency/relationship_conflict",
          "severity": "minor/moderate/critical",
          "description": "Clear description of the continuity issue",
          "suggested_fix": "How to resolve this issue",
          "affected_elements": ["list of affected story elements"]
        }
      ],
      "consistency_strengths": [
        "Areas where continuity is particularly strong"
      ],
      "overall_assessment": "Summary of story continuity state",
      "recommendations": [
        "Specific recommendations to improve continuity"
      ]
    }
  </instructions>
</continuity_analysis>`;

    const variables = {
      story_metadata: this.formatStoryMetadata(context),
      established_characters: this.formatEstablishedCharacters(context),
      world_details: this.formatWorldDetails(context),
      initial_setup: this.formatInitialSetup(context),
      recent_chapters: this.formatRecentChapters(context),
      current_scene: this.getCurrentScene(context),
      character_actions: this.getCharacterActions(context),
      dialogue_content: this.getDialogueContent(context),
      previous_events: this.formatPreviousEvents(context),
      character_developments: this.formatCharacterDevelopments(context),
      relationship_history: this.formatRelationshipHistory(context),
      plot_progression: this.formatPlotProgression(context),
      check_areas: context.continuity_focus || 'character consistency, plot logic, timeline accuracy',
      priority_elements: context.priority_elements || 'main characters, core plot points'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info('Performing story continuity check');
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a story continuity expert. Carefully analyze story elements for consistency, logic, and coherence. Always respond with valid JSON."
      });

      const result = this.parseContinuityCheck(response);
      
      this.logger.info(`Continuity check completed: Score ${result.consistency_score}/10, ${result.continuity_issues.length} issues found`);
      
      return result;
    } catch (error) {
      this.logger.error('Continuity check analysis', error);
      throw error;
    }
  }

  /**
   * Parse and validate continuity check response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated continuity check data
   */
  parseContinuityCheck(response) {
    const parsed = JSONParser.parseResponse(response, 'continuity-checker');
    
    if (parsed) {
      try {
        return ContinuityCheckSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Continuity check data failed schema validation', schemaError);
      }
    }
    
    // Return basic fallback
    return {
      consistency_score: 7.0,
      continuity_issues: [],
      consistency_strengths: ["Continuity analysis could not be completed"],
      overall_assessment: "Continuity check failed to process - manual review recommended",
      recommendations: ["Review story elements manually for consistency"]
    };
  }

  /**
   * Format story metadata for template
   * @param {Object} context - Execution context
   * @returns {string} Formatted metadata
   */
  formatStoryMetadata(context) {
    const metadata = context['story-initializer_result'] || 
                    context['memory-retriever_result']?.story_metadata || 
                    {};
    
    if (!metadata.title) {
      return 'No story metadata available';
    }
    
    return `Title: ${metadata.title}\n` +
           `Genre: ${metadata.genre || 'unknown'}\n` +
           `Tone: ${metadata.tone || 'unknown'}\n` +
           `Initial Conflict: ${metadata.initial_conflict || 'not specified'}`;
  }

  /**
   * Format established characters for template
   * @param {Object} context - Execution context
   * @returns {string} Character information
   */
  formatEstablishedCharacters(context) {
    const characters = [];
    
    if (context['create-character_result']) {
      characters.push(context['create-character_result']);
    }
    
    if (context['memory-retriever_result']?.characters) {
      characters.push(...context['memory-retriever_result'].characters);
    }
    
    if (characters.length === 0) {
      return 'No established characters';
    }
    
    return characters.map(char =>
      `${char.name}: ${char.role || 'unknown role'}\n` +
      `  Personality: ${char.personality || 'undefined'}\n` +
      `  Motivation: ${char.motivation || 'undefined'}`
    ).join('\n\n');
  }

  /**
   * Format world details for template
   * @param {Object} context - Execution context
   * @returns {string} World information
   */
  formatWorldDetails(context) {
    const worldData = context['world-builder_result'] || 
                     context['memory-retriever_result']?.world_details || 
                     {};
    
    if (!worldData.location_details && !worldData.environmental_elements) {
      return 'No world details established';
    }
    
    const details = [];
    if (worldData.location_details) details.push(`Location: ${worldData.location_details}`);
    if (worldData.environmental_elements) details.push(`Environment: ${worldData.environmental_elements}`);
    if (worldData.cultural_context) details.push(`Culture: ${worldData.cultural_context}`);
    
    return details.join('\n');
  }

  /**
   * Format initial setup for template
   * @param {Object} context - Execution context
   * @returns {string} Initial setup information
   */
  formatInitialSetup(context) {
    const initData = context['story-initializer_result'];
    if (!initData) {
      return 'No initial setup information';
    }
    
    const setup = [];
    if (initData.setting) {
      setup.push(`Setting: ${initData.setting.location} in ${initData.setting.time_period}`);
    }
    if (initData.main_character) {
      setup.push(`Main Character: ${initData.main_character.name} (${initData.main_character.role})`);
    }
    if (initData.themes) {
      setup.push(`Themes: ${initData.themes.join(', ')}`);
    }
    
    return setup.join('\n');
  }

  /**
   * Format recent chapters for template
   * @param {Object} context - Execution context
   * @returns {string} Recent chapter information
   */
  formatRecentChapters(context) {
    if (context['generate-chapter_result']) {
      const chapter = context['generate-chapter_result'];
      return `Chapter ${chapter.chapter_number}: ${chapter.title}\n` +
             `Summary: ${chapter.summary}\n` +
             `Key Events: ${chapter.key_events?.join(', ') || 'none listed'}`;
    }
    
    return 'No recent chapters available';
  }

  /**
   * Get current scene from context
   * @param {Object} context - Execution context
   * @returns {string} Scene information
   */
  getCurrentScene(context) {
    const scene = context['generate-scene_result'];
    if (!scene) {
      return 'No current scene available';
    }
    
    return `Scene Purpose: ${scene.scene_purpose || 'unknown'}\n` +
           `Tension Level: ${scene.tension_level || 'unknown'}\n` +
           `Plot Advancement: ${scene.plot_advancement || 'none specified'}`;
  }

  /**
   * Get character actions from context
   * @param {Object} context - Execution context
   * @returns {string} Character actions
   */
  getCharacterActions(context) {
    const actions = context['generate-scene_result']?.character_actions || [];
    
    if (actions.length === 0) {
      return 'No character actions recorded';
    }
    
    return actions.map(a => 
      `${a.character}: ${a.action} (${a.emotion})`
    ).join('\n');
  }

  /**
   * Get dialogue content from context
   * @param {Object} context - Execution context
   * @returns {string} Dialogue content
   */
  getDialogueContent(context) {
    const dialogues = context['generate-dialogue_result']?.dialogue_exchanges || [];
    
    if (dialogues.length === 0) {
      return 'No dialogue recorded';
    }
    
    return dialogues.map(d => 
      `${d.character}: "${d.dialogue}"`
    ).join('\n');
  }

  /**
   * Format previous events for template
   * @param {Object} context - Execution context
   * @returns {string} Previous events
   */
  formatPreviousEvents(context) {
    const events = context['memory-retriever_result']?.plot_points || [];
    
    if (events.length === 0) {
      return 'No previous events recorded';
    }
    
    return events.map(event => 
      `${event.event} (Chapter ${event.chapter}, ${event.resolved ? 'resolved' : 'ongoing'})`
    ).join('\n');
  }

  /**
   * Format character developments for template
   * @param {Object} context - Execution context
   * @returns {string} Character development history
   */
  formatCharacterDevelopments(context) {
    const developments = context['update-character_result']?.character_developments || [];
    
    if (developments.length === 0) {
      return 'No character developments recorded';
    }
    
    return developments.map(dev => 
      `${dev.character_name}: ${dev.development_type} changed from "${dev.old_value}" to "${dev.new_value}"`
    ).join('\n');
  }

  /**
   * Format relationship history for template
   * @param {Object} context - Execution context
   * @returns {string} Relationship history
   */
  formatRelationshipHistory(context) {
    const relationships = context['memory-retriever_result']?.relationships || [];
    const changes = context['character-relationship_result']?.relationship_changes || [];
    
    const history = [];
    
    if (relationships.length > 0) {
      history.push('Established relationships:');
      history.push(...relationships.map(rel => 
        `${rel.character_a} & ${rel.character_b}: ${rel.relationship_type} (${rel.status})`
      ));
    }
    
    if (changes.length > 0) {
      history.push('\nRecent relationship changes:');
      history.push(...changes.map(change => 
        `${change.character_a} & ${change.character_b}: ${change.old_status} → ${change.new_status}`
      ));
    }
    
    return history.length > 0 ? history.join('\n') : 'No relationship history available';
  }

  /**
   * Format plot progression for template
   * @param {Object} context - Execution context
   * @returns {string} Plot progression
   */
  formatPlotProgression(context) {
    const progression = [];
    
    if (context['update-plot_result']?.plot_advancement) {
      progression.push(context['update-plot_result'].plot_advancement);
    }
    
    if (context['generate-chapter_result']?.plot_advancement) {
      progression.push(context['generate-chapter_result'].plot_advancement);
    }
    
    return progression.length > 0 ? progression.join('\n') : 'No plot progression recorded';
  }
}

module.exports = ContinuityChecker;