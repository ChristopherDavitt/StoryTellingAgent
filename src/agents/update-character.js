const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const { CharacterSchema } = require('../models');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for character update response
 */
const CharacterUpdateSchema = z.object({
  updated_characters: z.array(CharacterSchema),
  character_developments: z.array(z.object({
    character_name: z.string(),
    development_type: z.enum(['personality', 'motivation', 'skills', 'relationships', 'background']),
    old_value: z.string(),
    new_value: z.string(),
    reason: z.string()
  })),
  growth_summary: z.string(),
  development_impact: z.enum(['minor', 'moderate', 'significant'])
});

/**
 * UpdateCharacter - Develops and evolves character profiles
 * Handles character growth, skill development, and personality changes
 */
class UpdateCharacter {
  constructor(options = {}) {
    this.name = 'update-character';
    this.logger = options.logger || logger;
  }

  /**
   * Update character profiles based on story events
   * @param {Object} context - Execution context
   * @returns {Object} Character update data
   */
  async execute(context) {
    const template = `
<character_development>
  <story_context>
    <current_characters>{{current_characters}}</current_characters>
    <story_events>{{story_events}}</story_events>
    <character_interactions>{{character_interactions}}</character_interactions>
    <plot_progression>{{plot_progression}}</plot_progression>
  </story_context>
  
  <scene_context>
    <scene_content>{{scene_content}}</scene_content>
    <character_actions>{{character_actions}}</character_actions>
    <dialogue_content>{{dialogue_content}}</dialogue_content>
    <challenges_faced>{{challenges_faced}}</challenges_faced>
  </scene_context>
  
  <development_focus>
    <target_characters>{{target_characters}}</target_characters>
    <development_areas>{{development_areas}}</development_areas>
    <story_stage>{{story_stage}}</story_stage>
  </development_focus>
  
  <instructions>
    Analyze how characters should develop based on recent story events:
    
    1. Identify characters who have experienced growth opportunities
    2. Determine what aspects of their profiles should evolve (personality, skills, motivations, etc.)
    3. Ensure character development feels natural and earned
    4. Consider how experiences would realistically impact each character
    5. Maintain character core identity while allowing for growth
    6. Update character profiles with new information or evolved traits
    
    Focus on authentic character development that serves the story.
    
    Return JSON with this structure:
    {
      "updated_characters": [
        {
          "name": "character name",
          "age": 25,
          "role": "their role in story",
          "personality": "updated personality traits",
          "background": "updated background info",
          "motivation": "current motivation",
          "appearance": "physical description",
          "skills": ["updated skill list"],
          "relationships": {
            "other_character": "relationship type"
          }
        }
      ],
      "character_developments": [
        {
          "character_name": "character name",
          "development_type": "personality/motivation/skills/relationships/background",
          "old_value": "what it was before",
          "new_value": "what it is now",
          "reason": "why this change occurred"
        }
      ],
      "growth_summary": "Summary of how characters have grown in this context",
      "development_impact": "minor/moderate/significant"
    }
  </instructions>
</character_development>`;

    const variables = {
      current_characters: this.formatCharacters(context),
      story_events: this.formatStoryEvents(context),
      character_interactions: this.formatInteractions(context),
      plot_progression: this.formatPlotProgression(context),
      scene_content: this.getSceneContent(context),
      character_actions: this.getCharacterActions(context),
      dialogue_content: this.getDialogueContent(context),
      challenges_faced: this.getChallengesFaced(context),
      target_characters: context.target_characters || 'all available characters',
      development_areas: context.development_areas || 'personality, skills, relationships',
      story_stage: context.story_stage || 'ongoing development'
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info('Analyzing character development opportunities');
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a character development specialist for storytelling. Focus on realistic, earned character growth that enhances the narrative. Always respond with valid JSON."
      });

      const result = this.parseCharacterUpdate(response);
      
      this.logger.info(`Character development analysis: ${result.updated_characters.length} characters updated, ${result.character_developments.length} developments identified`);
      
      return result;
    } catch (error) {
      this.logger.error('Character development analysis', error);
      throw error;
    }
  }

  /**
   * Parse and validate character update response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated character update data
   */
  parseCharacterUpdate(response) {
    const parsed = JSONParser.parseResponse(response, 'update-character');
    
    if (parsed) {
      try {
        return CharacterUpdateSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Character update data failed schema validation', schemaError);
      }
    }
    
    // Return basic fallback
    return {
      updated_characters: [],
      character_developments: [],
      growth_summary: "Character development analysis could not be completed",
      development_impact: "minor"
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
      return 'No characters available for development';
    }
    
    return characters.map(char => 
      `${char.name}: ${char.role || 'unknown role'}\n` +
      `  Personality: ${char.personality || 'undefined'}\n` +
      `  Motivation: ${char.motivation || 'undefined'}\n` +
      `  Skills: ${Array.isArray(char.skills) ? char.skills.join(', ') : 'none listed'}`
    ).join('\n\n');
  }

  /**
   * Format story events for template
   * @param {Object} context - Execution context
   * @returns {string} Story events
   */
  formatStoryEvents(context) {
    const events = [];
    
    if (context['generate-chapter_result']?.key_events) {
      events.push(...context['generate-chapter_result'].key_events);
    }
    
    if (context.plot_points) {
      events.push(...context.plot_points.map(p => p.event));
    }
    
    if (context['generate-scene_result']?.plot_advancement) {
      events.push(context['generate-scene_result'].plot_advancement);
    }
    
    return events.length > 0 ? events.join('\n') : 'No significant story events';
  }

  /**
   * Format character interactions for template
   * @param {Object} context - Execution context
   * @returns {string} Interaction data
   */
  formatInteractions(context) {
    const interactions = [];
    
    if (context['character-relationship_result']?.interaction_summary) {
      interactions.push(context['character-relationship_result'].interaction_summary);
    }
    
    if (context['generate-dialogue_result']?.dialogue_exchanges) {
      interactions.push('Characters engaged in dialogue exchanges');
    }
    
    return interactions.length > 0 ? interactions.join('\n') : 'No character interactions recorded';
  }

  /**
   * Format plot progression for template
   * @param {Object} context - Execution context
   * @returns {string} Plot progression info
   */
  formatPlotProgression(context) {
    if (context['update-plot_result']?.plot_advancement) {
      return context['update-plot_result'].plot_advancement;
    }
    
    if (context['generate-chapter_result']?.plot_advancement) {
      return context['generate-chapter_result'].plot_advancement;
    }
    
    return 'No plot progression information available';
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
      `${a.character}: ${a.action} (emotional state: ${a.emotion})`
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
      return 'No dialogue content available';
    }
    
    return dialogues.map(d => 
      `${d.character}: "${d.dialogue}" (tone: ${d.emotion || 'neutral'})`
    ).join('\n');
  }

  /**
   * Get challenges faced from context
   * @param {Object} context - Execution context
   * @returns {string} Challenges information
   */
  getChallengesFaced(context) {
    const challenges = [];
    
    if (context['generate-scene_result']?.tension_level === 'high') {
      challenges.push('High-tension situation in recent scene');
    }
    
    if (context.story_conflicts) {
      challenges.push(...context.story_conflicts);
    }
    
    if (context['story-initializer_result']?.initial_conflict) {
      challenges.push(`Core conflict: ${context['story-initializer_result'].initial_conflict}`);
    }
    
    return challenges.length > 0 ? challenges.join('\n') : 'No specific challenges identified';
  }
}

module.exports = UpdateCharacter;