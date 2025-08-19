const { z } = require('zod');

/**
 * Core data schemas for StoryTelling AI
 * Provides validation and type safety across all agents
 */

// Character Profile Schema
const CharacterSchema = z.object({
  name: z.string().min(1),
  age: z.number().optional(),
  role: z.string(),
  personality: z.string(),
  background: z.string().optional(),
  motivation: z.string(),
  appearance: z.string().optional(),
  skills: z.array(z.string()).default([]),
  relationships: z.record(z.string()).default({})
});

// Story Setting Schema
const SettingSchema = z.object({
  time_period: z.string(),
  location: z.string(),
  atmosphere: z.string()
});

// Story Metadata Schema
const StoryMetadataSchema = z.object({
  title: z.string(),
  genre: z.string(),
  setting: SettingSchema,
  main_character: CharacterSchema,
  initial_conflict: z.string(),
  tone: z.enum(['dark', 'light', 'mysterious', 'adventurous', 'romantic', 'comedic']),
  themes: z.array(z.string()).min(1).max(3),
  last_updated: z.string().optional(),
  total_chapters: z.number().default(0),
  last_chapter: z.string().optional()
});

// Chapter Structure Schema
const ChapterSchema = z.object({
  chapter_number: z.string(),
  title: z.string(),
  content: z.string().min(100),
  word_count: z.number(),
  summary: z.string(),
  key_events: z.array(z.string()),
  character_development: z.array(z.string()),
  plot_advancement: z.string()
});

// Plot Point Schema
const PlotPointSchema = z.object({
  id: z.string(),
  event: z.string(),
  chapter: z.string(),
  importance: z.enum(['low', 'medium', 'high']),
  resolved: z.boolean().default(false),
  created_at: z.string().optional()
});

// Character Relationship Schema
const RelationshipSchema = z.object({
  character_a: z.string(),
  character_b: z.string(),
  relationship_type: z.string(),
  status: z.string(),
  notes: z.string().optional(),
  created_at: z.string().optional(),
  last_updated: z.string().optional()
});

// World Details Schema
const WorldDetailsSchema = z.object({
  location_details: z.string().optional(),
  environmental_elements: z.string().optional(),
  cultural_context: z.string().optional(),
  story_hooks: z.array(z.string()).default([]),
  current_location: z.string().optional(),
  time_of_day: z.string().optional(),
  weather: z.string().optional(),
  atmosphere: z.string().optional()
});

// Scene Schema
const SceneSchema = z.object({
  scene_content: z.string().min(100),
  setting_details: z.object({
    location: z.string(),
    time: z.string(),
    atmosphere: z.string(),
    sensory_details: z.string()
  }),
  character_actions: z.array(z.object({
    character: z.string(),
    action: z.string(),
    emotion: z.string()
  })),
  plot_advancement: z.string(),
  scene_purpose: z.string(),
  tension_level: z.enum(['low', 'medium', 'high'])
});

// Memory Retrieval Response Schema
const MemoryDataSchema = z.object({
  characters: z.array(CharacterSchema).default([]),
  plot_points: z.array(PlotPointSchema).default([]),
  relationships: z.array(RelationshipSchema).default([]),
  world_details: WorldDetailsSchema.optional(),
  story_metadata: StoryMetadataSchema.optional(),
  themes: z.array(z.string()).default([])
});

// Export all schemas
module.exports = {
  CharacterSchema,
  SettingSchema,
  StoryMetadataSchema,
  ChapterSchema,
  PlotPointSchema,
  RelationshipSchema,
  WorldDetailsSchema,
  SceneSchema,
  MemoryDataSchema
};