/**
 * CHAPTER_FLOW - Standard chapter generation with hybrid linear/dynamic routing
 * 
 * Flow: memory-retriever → [decision] → generate-scene → [decision] → 
 *       generate-dialogue → [decision] → update-plot → [decision] → compile-chapter
 * 
 * Each decision point allows the story director to insert additional agents
 * based on story context and narrative needs.
 */
const CHAPTER_FLOW = {
  name: 'chapter-generation',
  description: 'Standard chapter generation flow with dynamic decision points and compilation',
  steps: [
    'memory-retriever',     // Retrieve relevant story context from Redis
    'DECISION_POINT_1',     // Evaluate initial context needs
    'generate-scene',       // Create scene content
    'DECISION_POINT_2',     // Check character development impact
    'generate-dialogue',    // Generate character conversations
    'DECISION_POINT_3',     // Evaluate relationship changes
    'update-plot',          // Advance story plot points
    'DECISION_POINT_4',     // Check for major story milestones
    'compile-chapter',      // Compile final chapter from components
    'memory-updater'        // Store compiled chapter in Redis
  ],
  decision_points: {
    'DECISION_POINT_1': {
      description: 'Evaluate if additional context retrieval needed',
      potential_agents: ['world-builder', 'character-relationship', 'continuity-checker']
    },
    'DECISION_POINT_2': {
      description: 'Check if scene introduces character development needs',
      potential_agents: ['character-manager', 'update-character', 'character-relationship', 'conflict-generator']
    },
    'DECISION_POINT_3': {
      description: 'Evaluate dialogue impact on character relationships',
      potential_agents: ['update-character', 'character-relationship', 'memory-updater']
    },
    'DECISION_POINT_4': {
      description: 'Check for major plot progression or world changes',
      potential_agents: ['world-builder', 'plot-twist', 'memory-updater', 'narrative-analyzer']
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
  CHAPTER_FLOW,
  STORY_INITIALIZATION_FLOW,
  QUICK_CONTINUATION_FLOW
};