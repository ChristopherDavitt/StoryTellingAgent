const { messageLLM, AI_MODELS } = require('../utils/llm');
const { insertIntoTemplate } = require('../utils/template');
const { logger } = require('../utils/logger');
const { z } = require('zod');
const JSONParser = require('../utils/json-parser');

/**
 * Zod schema for scene building response
 */
const SceneBuildingSchema = z.object({
  scene_setting: z.object({
    location: z.string(),
    time_of_day: z.string(),
    weather: z.string(),
    season: z.string().optional(),
    atmosphere: z.string()
  }),
  environmental_details: z.object({
    visual_elements: z.array(z.string()),
    sounds: z.array(z.string()),
    smells: z.array(z.string()),
    tactile_sensations: z.array(z.string()),
    lighting: z.string()
  }),
  scene_mood: z.object({
    emotional_tone: z.string(),
    tension_level: z.enum(['low', 'medium', 'high', 'peak']),
    pacing: z.enum(['slow', 'moderate', 'fast', 'urgent']),
    intimacy: z.enum(['private', 'semi-private', 'public', 'crowded'])
  }),
  story_relevance: z.object({
    supports_plot: z.boolean(),
    enables_character_development: z.boolean(),
    advances_relationships: z.boolean(),
    establishes_world: z.boolean(),
    creates_conflict_opportunity: z.boolean()
  }),
  scene_functions: z.array(z.enum([
    'character_introduction',
    'conflict_setup',
    'relationship_development', 
    'plot_advancement',
    'world_building',
    'tension_building',
    'emotional_moment',
    'action_sequence',
    'quiet_reflection',
    'transition'
  ])),
  suggested_elements: z.object({
    potential_interactions: z.array(z.string()),
    conflict_opportunities: z.array(z.string()),
    dramatic_moments: z.array(z.string()),
    world_details_to_explore: z.array(z.string())
  }),
  phase_appropriateness: z.object({
    fits_story_phase: z.boolean(),
    supports_structure_needs: z.boolean(),
    reasoning: z.string()
  })
});

/**
 * SceneBuilder - Creates detailed scene contexts when user prompts are vague about setting
 * Establishes location, atmosphere, and environmental details to support story generation
 */
class SceneBuilder {
  constructor(options = {}) {
    this.name = 'scene-builder';
    this.logger = options.logger || logger;
  }

  /**
   * Build detailed scene context based on story needs and user intent
   * @param {Object} context - Execution context
   * @returns {Object} Detailed scene building data
   */
  async execute(context) {
    const template = `
<scene_building>
  <story_context>
    <genre>{{genre}}</genre>
    <tone>{{story_tone}}</tone>
    <current_phase>{{current_phase}}</current_phase>
    <chapter_number>{{chapter_number}}</chapter_number>
    <story_themes>{{story_themes}}</story_themes>
  </story_context>
  
  <existing_world>
    <established_locations>{{established_locations}}</established_locations>
    <world_rules>{{world_rules}}</world_rules>
    <previous_scenes>{{previous_scenes}}</previous_scenes>
    <story_setting>{{story_setting}}</story_setting>
  </existing_world>
  
  <current_story_state>
    <characters_present>{{characters_present}}</characters_present>
    <plot_status>{{plot_status}}</plot_status>
    <tension_level>{{tension_level}}</tension_level>
    <relationship_dynamics>{{relationship_dynamics}}</relationship_dynamics>
  </current_story_state>
  
  <scene_requirements>
    <user_prompt>{{user_prompt}}</user_prompt>
    <prompt_analysis>{{prompt_analysis}}</prompt_analysis>
    <story_phase_needs>{{story_phase_needs}}</story_phase_needs>
    <missing_elements>{{missing_elements}}</missing_elements>
  </scene_requirements>
  
  <instructions>
    Create a detailed scene context that fills gaps identified in the user prompt analysis:
    
    **SCENE BUILDING APPROACH:**
    
    1. **SETTING ESTABLISHMENT:**
       - Choose location that serves story needs and fits established world
       - Consider time of day/season that enhances mood and plot
       - Establish weather/environmental conditions that support atmosphere
       - Ensure consistency with previously established world details
    
    2. **ATMOSPHERIC DESIGN:**
       - Create sensory details (visual, auditory, olfactory, tactile)
       - Establish emotional tone that matches story phase and prompt intent
       - Balance intimacy level appropriate for planned character interactions
       - Set pacing that serves the story structure requirements
    
    3. **STORY PHASE AWARENESS:**
       - **Exposition**: Focus on world establishment, introduce key locations
       - **Rising Action**: Create settings that escalate tension, enable conflict
       - **Climax**: Design high-tension environments, dramatic confrontation spaces
       - **Falling Action**: Provide spaces for consequence processing, reflection
       - **Resolution**: Create closure-appropriate settings, peaceful conclusion spaces
    
    4. **FUNCTIONAL SCENE DESIGN:**
       - Ensure setting enables the story functions needed for current phase
       - Provide opportunities for character interaction and development
       - Create potential for conflict or plot advancement as appropriate
       - Support the specific intent identified in prompt analysis
    
    5. **STORY INTEGRATION:**
       - Connect new scene elements to existing world and story
       - Provide hooks for future plot development
       - Enable character relationship dynamics
       - Support thematic development
    
    **CURRENT CONTEXT:**
    - Story Phase: {{current_phase}}
    - User Intent: {{prompt_analysis}}
    - Missing Elements: {{missing_elements}}
    
    Design a scene that addresses these gaps while serving the story structure needs.
    
    Return JSON with this structure:
    {
      "scene_setting": {
        "location": "specific location name and description",
        "time_of_day": "morning/afternoon/evening/night/specific time",
        "weather": "weather conditions",
        "season": "if relevant to story",
        "atmosphere": "overall mood and feeling"
      },
      "environmental_details": {
        "visual_elements": ["what can be seen"],
        "sounds": ["what can be heard"],
        "smells": ["what can be smelled"],
        "tactile_sensations": ["what can be felt"],
        "lighting": "lighting conditions and quality"
      },
      "scene_mood": {
        "emotional_tone": "predominant emotional feeling",
        "tension_level": "low/medium/high/peak",
        "pacing": "slow/moderate/fast/urgent",
        "intimacy": "private/semi-private/public/crowded"
      },
      "story_relevance": {
        "supports_plot": true/false,
        "enables_character_development": true/false,
        "advances_relationships": true/false,
        "establishes_world": true/false,
        "creates_conflict_opportunity": true/false
      },
      "scene_functions": [
        "character_introduction/conflict_setup/relationship_development/etc"
      ],
      "suggested_elements": {
        "potential_interactions": ["possible character interactions"],
        "conflict_opportunities": ["ways tension could arise"],
        "dramatic_moments": ["potential dramatic beats"],
        "world_details_to_explore": ["world-building elements to develop"]
      },
      "phase_appropriateness": {
        "fits_story_phase": true/false,
        "supports_structure_needs": true/false,
        "reasoning": "why this scene fits the current story phase"
      }
    }
  </instructions>
</scene_building>`;

    const variables = {
      genre: this.getGenre(context),
      story_tone: this.getStoryTone(context),
      current_phase: context.structure_analysis?.current_phase || 'rising_action',
      chapter_number: context.current_chapter || '1',
      story_themes: this.getStoryThemes(context),
      established_locations: this.formatEstablishedLocations(context),
      world_rules: this.getWorldRules(context),
      previous_scenes: this.formatPreviousScenes(context),
      story_setting: this.getStorySetting(context),
      characters_present: this.formatCharactersPresent(context),
      plot_status: this.getPlotStatus(context),
      tension_level: context.structure_analysis?.tension_level || 'medium',
      relationship_dynamics: this.getRelationshipDynamics(context),
      user_prompt: context.user_prompt || 'Continue the story',
      prompt_analysis: context.prompt_analysis?.prompt_intent || 'continue_story',
      story_phase_needs: this.getStoryPhaseNeeds(context),
      missing_elements: this.formatMissingElements(context)
    };

    try {
      const prompt = insertIntoTemplate(template, variables);
      
      this.logger.info(`Building scene context for ${variables.current_phase} phase`);
      
      const response = await messageLLM(prompt, AI_MODELS.OPENAI_GPT5, {
        systemPrompt: "You are a scene design expert for storytelling. Create vivid, functional scenes that serve story structure and character development. Focus on sensory details and story integration. Always respond with valid JSON."
      });

      const result = this.parseSceneBuilding(response);
      
      this.logger.info(`Scene built: ${result.scene_setting.location} (${result.scene_mood.emotional_tone} mood, ${result.scene_mood.tension_level} tension)`);
      
      return result;
    } catch (error) {
      this.logger.error('Scene building', error);
      throw error;
    }
  }

  /**
   * Parse and validate scene building response
   * @param {string} response - Raw LLM response
   * @returns {Object} Validated scene building data
   */
  parseSceneBuilding(response) {
    const parsed = JSONParser.parseResponse(response, 'scene-builder');
    
    if (parsed) {
      try {
        return SceneBuildingSchema.parse(parsed);
      } catch (schemaError) {
        this.logger.error('Scene building data failed schema validation', schemaError);
      }
    }
    
    // Return basic fallback scene
    return {
      scene_setting: {
        location: "A comfortable indoor space",
        time_of_day: "afternoon",
        weather: "mild",
        atmosphere: "neutral and welcoming"
      },
      environmental_details: {
        visual_elements: ["soft lighting", "familiar surroundings"],
        sounds: ["gentle ambient noise"],
        smells: ["clean air"],
        tactile_sensations: ["comfortable temperature"],
        lighting: "natural daylight"
      },
      scene_mood: {
        emotional_tone: "neutral",
        tension_level: "low",
        pacing: "moderate",
        intimacy: "semi-private"
      },
      story_relevance: {
        supports_plot: true,
        enables_character_development: true,
        advances_relationships: false,
        establishes_world: true,
        creates_conflict_opportunity: false
      },
      scene_functions: ["transition", "world_building"],
      suggested_elements: {
        potential_interactions: ["casual conversation"],
        conflict_opportunities: ["minor disagreements"],
        dramatic_moments: ["quiet revelations"],
        world_details_to_explore: ["location history", "environmental details"]
      },
      phase_appropriateness: {
        fits_story_phase: true,
        supports_structure_needs: true,
        reasoning: "Generic scene appropriate for multiple story phases"
      }
    };
  }

  /**
   * Get story genre
   * @param {Object} context - Execution context
   * @returns {string} Story genre
   */
  getGenre(context) {
    return context['story-initializer_result']?.genre || 
           context['memory-retriever_result']?.story_metadata?.genre || 
           'general fiction';
  }

  /**
   * Get story tone
   * @param {Object} context - Execution context
   * @returns {string} Story tone
   */
  getStoryTone(context) {
    return context['story-initializer_result']?.tone || 
           context['memory-retriever_result']?.story_metadata?.tone || 
           'balanced';
  }

  /**
   * Get story themes
   * @param {Object} context - Execution context
   * @returns {string} Story themes
   */
  getStoryThemes(context) {
    const themes = context['story-initializer_result']?.themes || 
                  context['memory-retriever_result']?.story_metadata?.themes || 
                  [];
    return themes.length > 0 ? themes.join(', ') : 'universal themes';
  }

  /**
   * Format established locations
   * @param {Object} context - Execution context
   * @returns {string} Location information
   */
  formatEstablishedLocations(context) {
    const locations = [];
    
    if (context['story-initializer_result']?.setting) {
      locations.push(`Initial: ${context['story-initializer_result'].setting.location}`);
    }
    
    if (context['world-builder_result']?.location_details) {
      locations.push(`Detailed: ${context['world-builder_result'].location_details.name}`);
    }
    
    return locations.length > 0 ? locations.join(', ') : 'No established locations';
  }

  /**
   * Get world rules
   * @param {Object} context - Execution context
   * @returns {string} World rules information
   */
  getWorldRules(context) {
    const genre = this.getGenre(context);
    const rules = [`Genre: ${genre} conventions apply`];
    
    if (context['world-builder_result']?.cultural_context) {
      rules.push('Established cultural context exists');
    }
    
    return rules.join(', ');
  }

  /**
   * Format previous scenes
   * @param {Object} context - Execution context
   * @returns {string} Previous scene information
   */
  formatPreviousScenes(context) {
    const scenes = [];
    
    if (context['generate-scene_result']) {
      scenes.push(`Recent: ${context['generate-scene_result'].scene_purpose || 'scene occurred'}`);
    }
    
    if (context.previous_chapter) {
      scenes.push('Previous chapter context available');
    }
    
    return scenes.length > 0 ? scenes.join(', ') : 'No previous scene context';
  }

  /**
   * Get story setting
   * @param {Object} context - Execution context
   * @returns {string} Overall story setting
   */
  getStorySetting(context) {
    const initSetting = context['story-initializer_result']?.setting;
    if (initSetting) {
      return `${initSetting.location} in ${initSetting.time_period}, ${initSetting.atmosphere}`;
    }
    
    return 'Setting to be established';
  }

  /**
   * Format characters present
   * @param {Object} context - Execution context
   * @returns {string} Character information
   */
  formatCharactersPresent(context) {
    const characters = context['memory-retriever_result']?.characters || [];
    
    if (characters.length === 0) {
      return 'Characters to be determined';
    }
    
    return characters.map(char => char.name).join(', ');
  }

  /**
   * Get plot status
   * @param {Object} context - Execution context
   * @returns {string} Current plot status
   */
  getPlotStatus(context) {
    if (context.structure_analysis?.conflict_status?.main_conflict) {
      return `Main conflict: ${context.structure_analysis.conflict_status.main_conflict}`;
    }
    
    return 'Plot development ongoing';
  }

  /**
   * Get relationship dynamics
   * @param {Object} context - Execution context
   * @returns {string} Relationship information
   */
  getRelationshipDynamics(context) {
    const relationships = context['memory-retriever_result']?.relationships || [];
    
    if (relationships.length === 0) {
      return 'Relationship dynamics to be established';
    }
    
    return `${relationships.length} established relationships`;
  }

  /**
   * Get story phase needs
   * @param {Object} context - Execution context
   * @returns {string} Phase-specific needs
   */
  getStoryPhaseNeeds(context) {
    const phase = context.structure_analysis?.current_phase || 'rising_action';
    const needs = context.structure_analysis?.next_story_needs || [];
    
    if (needs.length > 0) {
      return needs.join(', ');
    }
    
    // Default phase needs
    const phaseDefaults = {
      exposition: 'world establishment, character introduction',
      rising_action: 'conflict development, tension building',
      climax: 'peak confrontation, dramatic resolution',
      falling_action: 'consequence processing, subplot resolution',
      resolution: 'closure, character arc completion'
    };
    
    return phaseDefaults[phase] || 'general story development';
  }

  /**
   * Format missing elements
   * @param {Object} context - Execution context
   * @returns {string} Missing elements information
   */
  formatMissingElements(context) {
    const missing = context.prompt_analysis?.elements_missing;
    if (!missing) {
      return 'No specific missing elements identified';
    }
    
    const missingList = [];
    if (missing.needs_setting_establishment) missingList.push('setting establishment');
    if (missing.needs_scene_context) missingList.push('scene context');
    if (missing.needs_character_creation) missingList.push('character creation');
    if (missing.needs_relationship_context) missingList.push('relationship context');
    
    return missingList.length > 0 ? missingList.join(', ') : 'No missing elements';
  }
}

module.exports = SceneBuilder;