const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for story structure analysis response
 */
const StructureAnalysisSchema = z.object({
  current_phase: z.enum(['exposition', 'rising_action', 'climax', 'falling_action', 'resolution']),
  phase_progress: z.number().min(0).max(1),
  story_momentum: z.enum(['building', 'accelerating', 'peak', 'declining', 'concluding']),
  tension_level: z.enum(['low', 'medium', 'high', 'peak']),
  conflict_status: z.object({
    main_conflict: z.enum(['unintroduced', 'introduced', 'developing', 'climaxing', 'resolving', 'resolved']),
    subconflicts: z.array(z.object({
      conflict: z.string(),
      status: z.enum(['unintroduced', 'introduced', 'developing', 'climaxing', 'resolving', 'resolved'])
    }))
  }),
  character_arc_status: z.array(z.object({
    character: z.string(),
    arc_stage: z.enum(['introduction', 'development', 'crisis', 'transformation', 'resolution']),
    growth_needed: z.boolean()
  })),
  story_length_estimate: z.object({
    estimated_total_chapters: z.number(),
    chapters_remaining: z.number(),
    pacing_assessment: z.enum(['too_slow', 'good', 'too_fast'])
  }),
  next_story_needs: z.array(z.string()),
  phase_transition_proximity: z.number().min(0).max(1),
  recommendations: z.array(z.string())
});

/**
 * StoryStructureAnalyzer - Analyzes story's position in narrative structure
 * Determines current phase (exposition, rising action, climax, falling action, resolution)
 * Provides guidance for story progression and pacing
 */
class StoryStructureAnalyzer {
  constructor(options = {}) {
    this.name = 'story-structure-analyzer';
    this.logger = options.logger || logger;
  }

  /**
   * Analyze current story structure and phase
   * @param {Object} context - Execution context with story data
   * @returns {Object} Structure analysis with phase, progress, and recommendations
   */
  async execute(context) {
    const template = `
<story_structure_analysis>
  <current_story_state>
    <story_metadata>{{story_metadata}}</story_metadata>
    <chapter_count>{{chapter_count}}</chapter_count>
    <current_chapter>{{current_chapter}}</current_chapter>
    <story_length_target>{{story_length_target}}</story_length_target>
  </current_story_state>
  
  <plot_progression>
    <initial_conflict>{{initial_conflict}}</initial_conflict>
    <plot_points>{{plot_points}}</plot_points>
    <recent_events>{{recent_events}}</recent_events>
    <unresolved_conflicts>{{unresolved_conflicts}}</unresolved_conflicts>
  </plot_progression>
  
  <character_analysis>
    <established_characters>{{established_characters}}</established_characters>
    <character_relationships>{{character_relationships}}</character_relationships>
    <character_developments>{{character_developments}}</character_developments>
  </character_analysis>
  
  <story_context>
    <themes>{{themes}}</themes>
    <genre>{{genre}}</genre>
    <story_tone>{{story_tone}}</story_tone>
    <world_complexity>{{world_complexity}}</world_complexity>
  </story_context>
  
  <instructions>
    Analyze where this story currently sits within the classic five-act structure:
    
    **FIVE-ACT STRUCTURE ANALYSIS:**
    
    1. **EXPOSITION** (Setup - ~20% of story):
       - World-building, character introduction, establishing normal world
       - Initial hint of conflict, setting stakes
       - Usually chapters 1-3 for medium stories
    
    2. **RISING ACTION** (Development - ~40% of story):
       - Complications arise, conflicts develop
       - Character relationships form and evolve
       - Obstacles increase in difficulty
       - Subplots introduced
    
    3. **CLIMAX** (Peak tension - ~5-10% of story):
       - Main conflict reaches peak intensity
       - Characters face their greatest challenge
       - Turning point where outcome becomes clear
    
    4. **FALLING ACTION** (Consequences - ~20% of story):
       - Immediate aftermath of climax
       - Subconflicts resolve
       - Character reactions to climax events
    
    5. **RESOLUTION** (Conclusion - ~10-15% of story):
       - Loose ends tied up
       - Character arcs completed
       - New equilibrium established
    
    **ANALYSIS FACTORS:**
    - Chapter count vs estimated total length
    - Conflict introduction and development status
    - Character arc progression
    - Tension levels and story momentum
    - Plot complexity and resolution needs
    
    **PACING ASSESSMENT:**
    - Is the story moving too slowly or quickly for its current phase?
    - Are we spending appropriate time in each phase?
    - What story elements need attention for proper pacing?
    
    Return JSON with this exact structure:
    {
      "current_phase": "exposition/rising_action/climax/falling_action/resolution",
      "phase_progress": 0.65,
      "story_momentum": "building/accelerating/peak/declining/concluding",
      "tension_level": "low/medium/high/peak",
      "conflict_status": {
        "main_conflict": "unintroduced/introduced/developing/climaxing/resolving/resolved",
        "subconflicts": [
          {
            "conflict": "description of subconflict",
            "status": "unintroduced/introduced/developing/climaxing/resolving/resolved"
          }
        ]
      },
      "character_arc_status": [
        {
          "character": "character name",
          "arc_stage": "introduction/development/crisis/transformation/resolution",
          "growth_needed": true
        }
      ],
      "story_length_estimate": {
        "estimated_total_chapters": 12,
        "chapters_remaining": 7,
        "pacing_assessment": "too_slow/good/too_fast"
      },
      "next_story_needs": [
        "specific elements needed for next phase progression"
      ],
      "phase_transition_proximity": 0.8,
      "recommendations": [
        "specific recommendations for story direction"
      ]
    }
  </instructions>
</story_structure_analysis>`;

    const variables = {
      story_metadata: this.formatStoryMetadata(context),
      chapter_count: this.getChapterCount(context),
      current_chapter: context.current_chapter || '1',
      story_length_target: context.story_length_target || 'medium (8-15 chapters)',
      initial_conflict: this.getInitialConflict(context),
      plot_points: this.formatPlotPoints(context),
      recent_events: this.formatRecentEvents(context),
      unresolved_conflicts: this.getUnresolvedConflicts(context),
      established_characters: this.formatCharacters(context),
      character_relationships: this.formatRelationships(context),
      character_developments: this.getCharacterDevelopments(context),
      themes: this.getThemes(context),
      genre: this.getGenre(context),
      story_tone: this.getStoryTone(context),
      world_complexity: this.assessWorldComplexity(context)
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Analyzing story structure at chapter ${variables.current_chapter}`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a story structure expert specializing in five-act narrative analysis. Provide precise assessments of story phase, pacing, and progression needs. Always respond with valid JSON."
      });

      const result = this.parseStructureAnalysis(response);
      
      this.logger.info(`Structure analysis: ${result.current_phase} phase (${Math.round(result.phase_progress * 100)}% complete), ${result.tension_level} tension`);
      
      return result;
    } catch (error) {
      this.logger.error('Story structure analysis', error);
      throw error;
    }
  }

  /**
   * Parse and validate structure analysis response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated structure analysis data
   */
  parseStructureAnalysis(response) {
    const parsed = JSONParser.parseResponse(response, 'story-structure-analyzer');
    
    if (parsed) {
      try {
        return StructureAnalysisSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Structure analysis data failed schema validation', schemaError);
      }
    }
    
    // Return basic fallback analysis
    return {
      current_phase: 'rising_action',
      phase_progress: 0.5,
      story_momentum: 'building',
      tension_level: 'medium',
      conflict_status: {
        main_conflict: 'developing',
        subconflicts: []
      },
      character_arc_status: [],
      story_length_estimate: {
        estimated_total_chapters: 10,
        chapters_remaining: 5,
        pacing_assessment: 'good'
      },
      next_story_needs: ['Continue story development'],
      phase_transition_proximity: 0.3,
      recommendations: ['Story structure analysis failed - manual review recommended']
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
      return 'Story metadata not available';
    }
    
    return `Title: ${metadata.title}\n` +
           `Genre: ${metadata.genre || 'unknown'}\n` +
           `Tone: ${metadata.tone || 'unknown'}\n` +
           `Initial Conflict: ${metadata.initial_conflict || 'not specified'}`;
  }

  /**
   * Get current chapter count
   * @param {Object} context - Execution context
   * @returns {number} Chapter count
   */
  getChapterCount(context) {
    const currentChapter = parseInt(context.current_chapter || '1');
    return currentChapter;
  }

  /**
   * Get initial conflict from context
   * @param {Object} context - Execution context
   * @returns {string} Initial conflict description
   */
  getInitialConflict(context) {
    return context['story-initializer_result']?.initial_conflict || 
           context['memory-retriever_result']?.story_metadata?.initial_conflict ||
           'Initial conflict not clearly established';
  }

  /**
   * Format plot points for template
   * @param {Object} context - Execution context
   * @returns {string} Plot points information
   */
  formatPlotPoints(context) {
    const plotPoints = context['memory-retriever_result']?.plot_points || [];
    
    if (plotPoints.length === 0) {
      return 'No plot points recorded';
    }
    
    return plotPoints.map(plot => 
      `Chapter ${plot.chapter}: ${plot.event} (${plot.importance} importance, ${plot.resolved ? 'resolved' : 'ongoing'})`
    ).join('\n');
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

  /**
   * Get unresolved conflicts
   * @param {Object} context - Execution context
   * @returns {string} Unresolved conflicts
   */
  getUnresolvedConflicts(context) {
    const plotPoints = context['memory-retriever_result']?.plot_points || [];
    const unresolved = plotPoints.filter(plot => !plot.resolved);
    
    if (unresolved.length === 0) {
      return 'All conflicts appear resolved or no conflicts tracked';
    }
    
    return unresolved.map(plot => `${plot.event} (${plot.importance})`).join(', ');
  }

  /**
   * Format characters for template
   * @param {Object} context - Execution context
   * @returns {string} Character information
   */
  formatCharacters(context) {
    const characters = context['memory-retriever_result']?.characters || [];
    
    if (characters.length === 0) {
      return 'No established characters';
    }
    
    return characters.map(char => 
      `${char.name}: ${char.role}, ${char.personality || 'personality undefined'}`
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
      `${rel.character_a} & ${rel.character_b}: ${rel.relationship_type} (${rel.status})`
    ).join('\n');
  }

  /**
   * Get character developments
   * @param {Object} context - Execution context
   * @returns {string} Character development info
   */
  getCharacterDevelopments(context) {
    if (context['update-character_result']?.character_developments) {
      const developments = context['update-character_result'].character_developments;
      return developments.map(dev => 
        `${dev.character_name}: ${dev.development_type} development`
      ).join(', ');
    }
    
    return 'No character developments tracked';
  }

  /**
   * Get story themes
   * @param {Object} context - Execution context
   * @returns {string} Story themes
   */
  getThemes(context) {
    const themes = context['story-initializer_result']?.themes || 
                  context['memory-retriever_result']?.story_metadata?.themes || 
                  [];
    
    return themes.length > 0 ? themes.join(', ') : 'Themes not established';
  }

  /**
   * Get story genre
   * @param {Object} context - Execution context
   * @returns {string} Story genre
   */
  getGenre(context) {
    return context['story-initializer_result']?.genre || 
           context['memory-retriever_result']?.story_metadata?.genre || 
           'unknown';
  }

  /**
   * Get story tone
   * @param {Object} context - Execution context
   * @returns {string} Story tone
   */
  getStoryTone(context) {
    return context['story-initializer_result']?.tone || 
           context['memory-retriever_result']?.story_metadata?.tone || 
           'unknown';
  }

  /**
   * Assess world complexity
   * @param {Object} context - Execution context
   * @returns {string} World complexity assessment
   */
  assessWorldComplexity(context) {
    const worldDetails = context['memory-retriever_result']?.world_details || {};
    const characterCount = (context['memory-retriever_result']?.characters || []).length;
    
    if (characterCount <= 2 && !worldDetails.location_details) {
      return 'simple';
    } else if (characterCount <= 4 && worldDetails.location_details) {
      return 'moderate';
    } else {
      return 'complex';
    }
  }
}

module.exports = StoryStructureAnalyzer;