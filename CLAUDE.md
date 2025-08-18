# StoryTelling AI Project Architecture

## Storytelling AI Bot Design Notes

### Core Architecture
- **Node-Flow System**: Use modular nodes connected in flows for storytelling logic
- **XML Prompting**: All prompts should follow XML structure for clarity and parsing
- **JSON Actions**: All bot responses must return JSON strings for actions/commands
- **Best Practices**: Follow industry standards for AI workflow orchestration

### Key Components to Implement
1. **Flow Engine**: Execute sequences of connected nodes
2. **Node Types**: Different node types for various storytelling functions
3. **XML Template System**: Structured prompts with XML tags
4. **JSON Response Parser**: Handle and validate JSON action responses
5. **State Management**: Track story state across flow execution

### Technical Requirements
- XML prompt templates with proper schema validation
- JSON response formatting and error handling
- Node graph execution with dependency management
- Modular, extensible node architecture

### RAG Implementation (Redis Stack)
- **Vector Storage**: Use Redis Stack for embeddings and vector search
- **Story Elements**: Store characters, plot points, settings, relationships
- **Semantic Search**: Retrieve relevant story context during generation
- **Memory Types**:
  - Core memories (permanent story facts)
  - Character profiles and relationships
  - Plot progression and continuity
  - World-building elements
- **Redis Keys Structure**:
  - `story:{storyId}:characters:{characterId}`
  - `story:{storyId}:plot:{chapterId}`
  - `story:{storyId}:memories:{memoryId}`
  - `story:{storyId}:embeddings:{type}:{id}`

## Project Structure
```
StoryTellingAI/
├── src/
│   ├── agents/           # AI agent implementations
│   ├── core/            # Core orchestration system
│   ├── flows/           # Flow definitions and orchestration
│   ├── models/          # Data schemas and types (Zod)
│   ├── services/        # External services (Redis, AI APIs)
│   ├── templates/       # XML prompt templates
│   ├── utils/           # Helper functions and utilities
│   └── index.js         # Main entry point
├── package.json         # Project configuration and dependencies
└── CLAUDE.md           # This architecture guide
```

### Folder Organization
- **`agents/`** - Specialized AI agents (story init, character creation, plot progression, etc.)
- **`core/`** - Main orchestration engine and flow management
- **`flows/`** - Flow definitions that chain agents together
- **`models/`** - Zod schemas for data validation and type safety
- **`services/`** - Redis client, AI API clients, external integrations
- **`templates/`** - XML prompt templates for each agent type
- **`utils/`** - Shared utility functions and helpers

## Architecture Guidelines
- Keep source code in the `src/` directory
- Main application entry point is `src/index.js`
- Follow Node.js best practices for JavaScript projects
- Use clear, descriptive naming for files and functions

## Dependencies
### Core Libraries
- **`redis`** - Redis client for data storage and caching
- **`@redis/search`** - RedisSearch for vector operations and semantic search
- **`zod`** - Schema validation for JSON responses and data structures
- **`lodash`** - Utility functions for data manipulation
- **`dotenv`** - Environment variable management

## Current Setup
- Node.js project using JavaScript
- Simple entry point with console log
- Ready for expansion with Redis RAG and flow architecture
