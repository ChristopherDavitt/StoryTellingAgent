const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const { ChapterSchema } = require('../models');
const JSONParser = require('../utils/json-parser');

// Schema for validating LLM response (partial chapter data)
const ChapterResponseSchema = z.object({
  title: z.string(),
  content: z.string().min(100),
  summary: z.string(),
  key_events: z.array(z.string()),
  character_development: z.array(z.string()),
  plot_advancement: z.string()
});

/**
 * CompileChapter - Compiles chapters from scene, dialogue, and plot components
 * Creates cohesive narratives by weaving together specialized agent outputs
 */
class CompileChapter {
  constructor(options = {}) {
    this.name = 'compile-chapter';
    this.logger = options.logger || logger;
  }

  /**
   * Compile a chapter from scene, dialogue, and plot components
   * @param {Object} context - Execution context with component outputs
   * @returns {Object} Complete compiled chapter data
   */
  async execute(context) {
    const template = `
<chapter_compilation>
  <story_foundation>
    <story_metadata>{{story_metadata}}</story_metadata>
    <chapter_number>{{chapter_number}}</chapter_number>
    <previous_context>{{previous_context}}</previous_context>
  </story_foundation>
  
  <components_to_compile>
    <scene_content>{{scene_content}}</scene_content>
    <dialogue_exchanges>{{dialogue_exchanges}}</dialogue_exchanges>
    <character_actions>{{character_actions}}</character_actions>
    <plot_developments>{{plot_developments}}</plot_developments>
  </components_to_compile>
  
  <story_context>
    <characters>{{characters}}</characters>
    <world_details>{{world_details}}</world_details>
    <relationships>{{relationships}}</relationships>
    <continuity_notes>{{continuity_notes}}</continuity_notes>
  </story_context>
  
  <compilation_requirements>
    <target_length>800-1200 words</target_length>
    <narrative_style>{{narrative_style}}</narrative_style>
    <tone>{{story_tone}}</tone>
  </compilation_requirements>
  
  <instructions>
    Compile a cohesive chapter by weaving together the provided components:
    
    1. **Integrate Scene Content**: Use the scene content as the foundation narrative structure
    2. **Weave in Dialogue**: Naturally integrate dialogue exchanges into the scene flow
    3. **Include Character Actions**: Blend character actions seamlessly into the narrative
    4. **Advance Plot**: Incorporate plot developments organically
    5. **Maintain Consistency**: Ensure all elements work together harmoniously
    6. **Enhance Flow**: Add transitional prose to connect components smoothly
    7. **Preserve Voice**: Maintain consistent narrative voice and style throughout
    
    The result should read as a single, cohesive narrative that doesn't feel like separate components were stitched together.
    
    CRITICAL JSON FORMAT REQUIREMENTS:
    - Return ONLY valid JSON with NO additional text
    - ALL content must be on SINGLE LINES (no literal line breaks in strings)
    - Use \\n for paragraph breaks within content strings
    - Use \\" for quotes within strings
    
    Return JSON with this structure:
    {
      "title": "Chapter title that captures the compiled content",
      "content": "The complete compiled chapter narrative with \\n\\n for paragraph breaks",
      "summary": "Summary of what happens in this compiled chapter",
      "key_events": ["major events from all components"],
      "character_development": ["character growth shown across components"],
      "plot_advancement": "How this chapter advances the overall story"
    }
  </instructions>
</chapter_compilation>`;

    const variables = {
      story_metadata: this.formatStoryMetadata(context),
      chapter_number: context.current_chapter || 'Unknown',
      previous_context: context.previous_chapter || 'Continuing from previous events',
      scene_content: this.getSceneContent(context),
      dialogue_exchanges: this.getDialogueExchanges(context),
      character_actions: this.getCharacterActions(context),
      plot_developments: this.getPlotDevelopments(context),
      characters: this.formatCharacters(context),
      world_details: this.formatWorldDetails(context),
      relationships: this.formatRelationships(context),
      continuity_notes: this.getContinuityNotes(context),
      narrative_style: context.narrative_style || 'third person past tense with rich descriptions',
      story_tone: this.getStoryTone(context)
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info('Compiling chapter from scene, dialogue, and plot components');
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a skilled narrative compiler. Your job is to weave together scene content, dialogue, and plot elements into a seamless, cohesive chapter that reads naturally. Always respond with valid JSON."
      });

      const result = this.parseChapter(response);
      const wordCount = this.countWords(result.content);
      
      this.logger.info(`Chapter compiled: "${result.title}" (${wordCount} words)`);
      
      return {
        chapter_number: variables.chapter_number,
        title: result.title,
        content: result.content,
        word_count: wordCount,
        summary: result.summary,
        key_events: result.key_events,
        character_development: result.character_development,
        plot_advancement: result.plot_advancement,
        compilation_source: 'scene_dialogue_plot_components'
      };
    } catch (error) {
      this.logger.error('Chapter compilation', error);
      throw error;
    }
  }

  /**
   * Parse and validate chapter compilation response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated chapter data
   */
  parseChapter(response) {
    const parsed = JSONParser.parseResponse(response, 'compile-chapter');
    
    if (parsed) {
      try {
        return ChapterResponseSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Chapter compilation data failed schema validation', schemaError);
      }
    }
    
    // Return basic fallback
    return {
      title: "Compiled Chapter",
      content: "The story continues as our characters navigate new challenges and developments in their journey.",
      summary: "Chapter compilation could not be completed",
      key_events: ["Story progression"],
      character_development: ["Continued character growth"],
      plot_advancement: "Story moves forward"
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
    
    return `Title: ${metadata.title}, Genre: ${metadata.genre || 'unknown'}, Tone: ${metadata.tone || 'unknown'}`;
  }

  /**
   * Get scene content from context
   * @param {Object} context - Execution context
   * @returns {string} Scene content
   */
  getSceneContent(context) {
    const scene = context['generate-scene_result'];
    if (!scene) {
      return 'No scene content available for compilation';
    }
    
    let content = scene.scene_content || '';
    
    // Add setting details if available
    if (scene.setting_details) {
      const setting = scene.setting_details;
      content += `\n\nSetting: ${setting.location} at ${setting.time}, ${setting.atmosphere}. ${setting.sensory_details}`;
    }
    
    return content;
  }

  /**
   * Get dialogue exchanges from context
   * @param {Object} context - Execution context
   * @returns {string} Formatted dialogue
   */
  getDialogueExchanges(context) {
    const dialogues = context['generate-dialogue_result']?.dialogue_exchanges || [];
    
    if (dialogues.length === 0) {
      return 'No dialogue content available for compilation';
    }
    
    return dialogues.map(d => 
      `${d.character}: "${d.dialogue}" (${d.emotion || 'neutral'})`
    ).join('\n');
  }

  /**
   * Get character actions from context
   * @param {Object} context - Execution context
   * @returns {string} Character actions
   */
  getCharacterActions(context) {
    const actions = context['generate-scene_result']?.character_actions || [];
    
    if (actions.length === 0) {
      return 'No character actions available for compilation';
    }
    
    return actions.map(a => 
      `${a.character}: ${a.action} (feeling ${a.emotion})`
    ).join('\n');
  }

  /**
   * Get plot developments from context
   * @param {Object} context - Execution context
   * @returns {string} Plot developments
   */
  getPlotDevelopments(context) {
    const developments = [];
    
    if (context['update-plot_result']?.plot_advancement) {
      developments.push(context['update-plot_result'].plot_advancement);
    }
    
    if (context['generate-scene_result']?.plot_advancement) {
      developments.push(context['generate-scene_result'].plot_advancement);
    }
    
    return developments.length > 0 ? developments.join('\n') : 'No specific plot developments to compile';
  }

  /**
   * Format characters for template
   * @param {Object} context - Execution context
   * @returns {string} Character information
   */
  formatCharacters(context) {
    const characters = context['memory-retriever_result']?.characters || [];
    
    if (characters.length === 0) {
      return 'No character information available';
    }
    
    return characters.map(char => 
      `${char.name}: ${char.role}, ${char.personality}`
    ).join('\n');
  }

  /**
   * Format world details for template
   * @param {Object} context - Execution context
   * @returns {string} World information
   */
  formatWorldDetails(context) {
    const world = context['memory-retriever_result']?.world_details || {};
    
    if (!world.location_details) {
      return 'No world details available';
    }
    
    return `Location: ${world.location_details}, Environment: ${world.environmental_elements || 'unknown'}`;
  }

  /**
   * Format relationships for template
   * @param {Object} context - Execution context
   * @returns {string} Relationship information
   */
  formatRelationships(context) {
    const relationships = context['character-relationship_result']?.relationships || [];
    
    if (relationships.length === 0) {
      return 'No relationship information available';
    }
    
    return relationships.map(rel => 
      `${rel.character_a} & ${rel.character_b}: ${rel.relationship_type} (${rel.status})`
    ).join('\n');
  }

  /**
   * Get continuity notes from context
   * @param {Object} context - Execution context
   * @returns {string} Continuity information
   */
  getContinuityNotes(context) {
    const continuity = context['continuity-checker_result'];
    if (!continuity) {
      return 'No continuity check performed';
    }
    
    const notes = [];
    if (continuity.consistency_score) {
      notes.push(`Consistency Score: ${continuity.consistency_score}/10`);
    }
    if (continuity.continuity_issues?.length > 0) {
      notes.push(`Issues to address: ${continuity.continuity_issues.length}`);
    }
    
    return notes.length > 0 ? notes.join(', ') : 'Continuity check completed';
  }

  /**
   * Get story tone from context
   * @param {Object} context - Execution context
   * @returns {string} Story tone
   */
  getStoryTone(context) {
    return context['story-initializer_result']?.tone || 
           context['memory-retriever_result']?.story_metadata?.tone || 
           'adventurous';
  }

  /**
   * Count words in text
   * @param {string} text - Text to count
   * @returns {number} Word count
   */
  countWords(text) {
    if (!text || typeof text !== 'string') return 0;
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  }
}

module.exports = CompileChapter;