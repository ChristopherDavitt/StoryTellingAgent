/**
 * INTELLIGENT_CHAPTER_FLOW - Smart story structure-aware chapter generation
 * 
 * Flow: prompt-analyzer → story-structure-analyzer → story-director → 
 *       [selected agents] → generate-chapter → memory-updater
 * 
 * Uses AI to analyze prompts and story structure to make intelligent decisions
 * about which agents to run and when.
 */
const INTELLIGENT_CHAPTER_FLOW = {
  name: 'intelligent-chapter-generation',
  description: 'AI-driven chapter generation with story structure awareness',
  type: 'intelligent',
  handler: require('./intelligent-chapter-flow'),
  supports_story_phases: true,
  supports_prompt_analysis: true
};

/**
 * LEGACY_CHAPTER_FLOW - Original chapter generation (kept for compatibility)
 * 
 * Flow: memory-retriever → [decision] → generate-scene → [decision] → 
 *       generate-dialogue → [decision] → update-plot → [decision] → compile-chapter
 */
const LEGACY_CHAPTER_FLOW = {
  name: 'legacy-chapter-generation',
  description: 'Original chapter generation flow with decision points',
  type: 'step-based',
  steps: [
    'memory-retriever',
    'DECISION_POINT_1',
    'generate-scene',
    'DECISION_POINT_2', 
    'generate-dialogue',
    'DECISION_POINT_3',
    'update-plot',
    'DECISION_POINT_4',
    'compile-chapter',
    'memory-updater'
  ],
  decision_points: {
    'DECISION_POINT_1': {
      description: 'Evaluate if additional context retrieval needed',
      potential_agents: ['world-builder', 'character-relationship', 'continuity-checker']
    },
    'DECISION_POINT_2': {
      description: 'Check if scene introduces character development needs', 
      potential_agents: ['character-manager', 'update-character', 'character-relationship']
    },
    'DECISION_POINT_3': {
      description: 'Evaluate dialogue impact on character relationships',
      potential_agents: ['update-character', 'character-relationship', 'memory-updater']
    },
    'DECISION_POINT_4': {
      description: 'Check for major plot progression or world changes',
      potential_agents: ['world-builder', 'memory-updater']
    }
  }
};

/**
 * STORY_INITIALIZATION_FLOW - Linear flow for starting new stories
 * 
 * Flow: story-initializer → create-character → world-builder → 
 *       memory-updater → generate-chapter → memory-updater
 * 
 * No decision points - executes all setup agents in sequence
 */
const STORY_INITIALIZATION_FLOW = {
  name: 'story-initialization',
  description: 'Initial story creation flow',
  steps: [
    'story-initializer',  // Parse user prompt and create story foundation
    'create-character',   // Generate initial characters
    'world-builder',      // Establish setting and world details
    'memory-updater',     // Store initial story elements in Redis
    'generate-chapter',   // Create first chapter
    'memory-updater'      // Store generated chapter in Redis
  ]
};

/**
 * QUICK_CONTINUATION_FLOW - Minimal flow for fast story progression
 * 
 * Flow: memory-retriever → generate-scene → update-plot
 * 
 * Optimized for speed, minimal context analysis
 */
const QUICK_CONTINUATION_FLOW = {
  name: 'quick-continuation',
  description: 'Fast story continuation without deep analysis',
  steps: [
    'memory-retriever',   // Get basic story context
    'generate-scene',     // Create scene content
    'update-plot'         // Update plot progression
  ]
};

module.exports = {
  INTELLIGENT_CHAPTER_FLOW,
  LEGACY_CHAPTER_FLOW,
  STORY_INITIALIZATION_FLOW,
  QUICK_CONTINUATION_FLOW,
  // Default export for backward compatibility
  CHAPTER_FLOW: INTELLIGENT_CHAPTER_FLOW
};