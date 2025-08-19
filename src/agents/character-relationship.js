const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const { RelationshipSchema } = require('../models');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for relationship analysis response
 */
const RelationshipAnalysisSchema = z.object({
  relationships: z.array(RelationshipSchema),
  new_relationships: z.array(RelationshipSchema),
  relationship_changes: z.array(z.object({
    character_a: z.string(),
    character_b: z.string(),
    old_status: z.string(),
    new_status: z.string(),
    reason: z.string()
  })),
  interaction_summary: z.string(),
  emotional_impact: z.enum(['low', 'medium', 'high'])
});

/**
 * CharacterRelationship - Analyzes and manages character interactions
 * Tracks relationship development, conflicts, and emotional dynamics
 */
class CharacterRelationship {
  constructor(options = {}) {
    this.name = 'character-relationship';
    this.logger = options.logger || logger;
  }

  /**
   * Analyze character relationships in current context
   * @param {Object} context - Execution context
   * @returns {Object} Relationship analysis data
   */
  async execute(context) {
    const template = `
<relationship_analysis>
  <story_context>
    <current_characters>{{current_characters}}</current_characters>
    <existing_relationships>{{existing_relationships}}</existing_relationships>
    <recent_interactions>{{recent_interactions}}</recent_interactions>
    <story_events>{{story_events}}</story_events>
  </story_context>
  
  <scene_context>
    <scene_content>{{scene_content}}</scene_content>
    <dialogue_exchanges>{{dialogue_exchanges}}</dialogue_exchanges>
    <character_actions>{{character_actions}}</character_actions>
  </scene_context>
  
  <analysis_requirements>
    <focus_area>{{focus_area}}</focus_area>
    <relationship_depth>{{relationship_depth}}</relationship_depth>
  </analysis_requirements>
  
  <instructions>
    Analyze character relationships based on the current story context:
    
    1. Examine existing relationships and how they've evolved
    2. Identify new relationships forming between characters
    3. Detect relationship changes due to recent events or dialogue
    4. Assess emotional impact of character interactions
    5. Consider relationship dynamics for future story development
    
    Focus on realistic relationship progression and emotional authenticity.
    
    Return JSON with this structure:
    {
      "relationships": [
        {
          "character_a": "character name",
          "character_b": "character name", 
          "relationship_type": "friend/enemy/mentor/romantic/family/etc",
          "status": "current relationship status",
          "notes": "relationship details",
          "created_at": "timestamp",
          "last_updated": "timestamp"
        }
      ],
      "new_relationships": [
        {
          "character_a": "character name",
          "character_b": "character name",
          "relationship_type": "type of new relationship",
          "status": "initial status",
          "notes": "how this relationship formed"
        }
      ],
      "relationship_changes": [
        {
          "character_a": "character name",
          "character_b": "character name", 
          "old_status": "previous status",
          "new_status": "updated status",
          "reason": "what caused the change"
        }
      ],
      "interaction_summary": "Summary of key character interactions in this context",
      "emotional_impact": "low/medium/high"
    }
  </instructions>
</relationship_analysis>`;

    const variables = {
      current_characters: this.formatCharacters(context),
      existing_relationships: this.formatRelationships(context),
      recent_interactions: this.formatInteractions(context),
      story_events: this.formatStoryEvents(context),
      scene_content: this.getSceneContent(context),
      dialogue_exchanges: this.getDialogueExchanges(context),
      character_actions: this.getCharacterActions(context),
      focus_area: context.relationship_focus || 'general relationship analysis',
      relationship_depth: context.relationship_depth || 'standard'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info('Analyzing character relationships');
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a character relationship analyst for storytelling. Focus on realistic relationship dynamics and emotional authenticity. Always respond with valid JSON."
      });

      const result = this.parseRelationshipAnalysis(response);
      
      this.logger.info(`Relationship analysis completed: ${result.relationships.length} relationships, ${result.new_relationships.length} new, ${result.relationship_changes.length} changes`);
      
      return result;
    } catch (error) {
      this.logger.error('Character relationship analysis', error);
      throw error;
    }
  }

  /**
   * Parse and validate relationship analysis response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated relationship analysis
   */
  parseRelationshipAnalysis(response) {
    const parsed = JSONParser.parseResponse(response, 'character-relationship');
    
    if (parsed) {
      try {
        return RelationshipAnalysisSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Relationship analysis data failed schema validation', schemaError);
      }
    }
    
    // Return basic fallback
    return {
      relationships: [],
      new_relationships: [],
      relationship_changes: [],
      interaction_summary: "Character relationship analysis could not be completed",
      emotional_impact: "medium"
    };
  }

  /**
   * Format current characters for template
   * @param {Object} context - Execution context
   * @returns {string} Formatted character data
   */
  formatCharacters(context) {
    const characters = [];
    
    // Get characters from various sources
    if (context['create-character_result']) {
      characters.push(context['create-character_result']);
    }
    
    if (context.characters && Array.isArray(context.characters)) {
      characters.push(...context.characters);
    }
    
    if (context['memory-retriever_result']?.characters) {
      characters.push(...context['memory-retriever_result'].characters);
    }
    
    if (characters.length === 0) {
      return 'No characters available for analysis';
    }
    
    return characters.map(char => 
      `${char.name}: ${char.role || 'unknown role'}, ${char.personality || 'personality unknown'}`
    ).join('\n');
  }

  /**
   * Format existing relationships for template
   * @param {Object} context - Execution context
   * @returns {string} Formatted relationship data
   */
  formatRelationships(context) {
    const relationships = context['memory-retriever_result']?.relationships || [];
    
    if (relationships.length === 0) {
      return 'No existing relationships established';
    }
    
    return relationships.map(rel => 
      `${rel.character_a} & ${rel.character_b}: ${rel.relationship_type} (${rel.status})`
    ).join('\n');
  }

  /**
   * Format recent interactions for template
   * @param {Object} context - Execution context
   * @returns {string} Recent interaction data
   */
  formatInteractions(context) {
    const interactions = [];
    
    if (context['generate-dialogue_result']?.dialogue_exchanges) {
      interactions.push('Recent dialogue exchanges between characters');
    }
    
    if (context['generate-scene_result']?.character_actions) {
      interactions.push('Character actions and behaviors in recent scene');
    }
    
    return interactions.length > 0 ? interactions.join('\n') : 'No recent interactions to analyze';
  }

  /**
   * Format story events for template
   * @param {Object} context - Execution context
   * @returns {string} Story events data
   */
  formatStoryEvents(context) {
    const events = [];
    
    if (context['generate-chapter_result']?.key_events) {
      events.push(...context['generate-chapter_result'].key_events);
    }
    
    if (context.plot_points) {
      events.push(...context.plot_points.map(p => p.event));
    }
    
    return events.length > 0 ? events.join(', ') : 'No significant story events';
  }

  /**
   * Get scene content from context
   * @param {Object} context - Execution context
   * @returns {string} Scene content
   */
  getSceneContent(context) {
    return context['generate-scene_result']?.scene_content || 
           context.scene_content || 
           'No scene content available';
  }

  /**
   * Get dialogue exchanges from context
   * @param {Object} context - Execution context
   * @returns {string} Dialogue information
   */
  getDialogueExchanges(context) {
    const dialogues = context['generate-dialogue_result']?.dialogue_exchanges || [];
    
    if (dialogues.length === 0) {
      return 'No dialogue exchanges available';
    }
    
    return dialogues.map(d => 
      `${d.character}: "${d.dialogue}" (${d.emotion})`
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
      return 'No character actions available';
    }
    
    return actions.map(a => 
      `${a.character}: ${a.action} (feeling ${a.emotion})`
    ).join('\n');
  }
}

module.exports = CharacterRelationship;