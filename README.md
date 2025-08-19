# 🎭 StoryTelling AI Bot

An intelligent, prompt-driven storytelling system that creates compelling narratives using advanced story structure analysis and AI agents.

## 🚀 Features

- **📖 Interactive Story Creation** - Start new stories with any concept you imagine
- **🎬 Chapter-by-Chapter Control** - Guide your story's direction with specific prompts
- **🧠 Story Structure Intelligence** - Automatically adapts to story phases (exposition, rising action, climax, etc.)
- **🤖 Smart Gap Filling** - AI fills in missing details when prompts are vague
- **💾 Persistent Memory** - Stories are saved and can be continued anytime
- **🎯 Multi-Genre Support** - Fantasy, sci-fi, mystery, romance, adventure, and more

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd StoryTellingAI
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up Redis** (required for story memory)
   - Install Redis locally or use Redis Cloud
   - Update connection settings in `src/services/redis-client.js` if needed

4. **Configure AI API**
   - Set up your AI API credentials (OpenAI, etc.)
   - Update configuration in `src/utils/llm.js`

## 🎮 Usage

### Starting the Bot

```bash
npm start
```

The bot will automatically:
1. Connect to Redis
2. Load all AI agents
3. Present you with story options

### 📚 Main Menu Options

When you start the bot, you'll see:

```
🎭 STORYTELLING AI - STORY MANAGER 🎭
═════════════════════════════════════════════════════════════

What would you like to do?
1. 📖 Continue an existing story
2. ✨ Start a new story  
3. 📋 List all stories
4. 🚪 Exit
```

### ✨ Starting a New Story

Select option **2** and you'll be prompted:

```
📖 What story would you like me to tell?
```

**Example prompts:**
- `"A detective investigating a mysterious disappearance"`
- `"Two rival siblings who must work together to save their family"`
- `"A young wizard discovering they have forbidden magic"`
- `"A space explorer finding a lost civilization"`
- `"A chef who can taste emotions in food"`

The AI will:
1. ✅ Analyze your prompt
2. ✅ Create story foundation (characters, setting, conflict)
3. ✅ Generate the first chapter
4. ✅ Save everything to memory

### 📖 Continuing an Existing Story

Select option **1** to see your saved stories:

```
📚 Available Stories:
──────────────────────────────────────────────────────────
1. The Missing Detective (mystery)
   📄 3 chapter(s) | Last updated: 12/15/2023
   🆔 Story ID: story_1234567890
```

After selecting a story, you'll be prompted:

```
🎬 What should happen in this chapter?
```

**Example chapter directions:**
- `"Continue the story"` (let AI decide)
- `"Have Sarah and Marcus finally confront each other"`
- `"Introduce a new character who brings trouble"`
- `"Focus on the mystery of the missing artifact"`
- `"Show what happens after the big revelation"`

### 📋 Listing All Stories

Select option **3** to see detailed information about all your stories:

```
📚 All Stories:
═══════════════════════════════════════════════════════════
📖 The Missing Detective
   🎭 Genre: mystery
   📄 Chapters: 3
   📅 Created: 12/10/2023
   📝 Summary: Detective Sarah Chen investigates...
```

## 🧠 How It Works

### Intelligent Story Structure

The system uses advanced AI agents that understand story structure:

- **🔍 Prompt Analysis** - Understands what you want vs. what's missing
- **📈 Story Phase Detection** - Knows whether you're in setup, conflict, climax, or resolution
- **🎯 Smart Decision Making** - Chooses the right AI agents for each situation
- **🎭 Character Management** - Decides when to introduce new characters vs. develop existing ones
- **🌍 Scene Building** - Creates rich environments when your prompt is vague

### Story Phases

The AI adapts its writing style based on where you are in the story:

- **📖 Exposition** (Chapters 1-3): World-building, character introductions
- **⬆️ Rising Action** (Chapters 4-8): Conflict development, tension building  
- **🔥 Climax** (Peak tension): Major confrontations, turning points
- **⬇️ Falling Action** (After climax): Consequences, subplot resolution
- **✅ Resolution** (Ending): Character growth, loose ends tied up

## 🎨 Prompt Examples

### 🆕 New Story Prompts
- **Fantasy**: `"A blacksmith's apprentice discovers they can forge magical weapons"`
- **Sci-Fi**: `"The last human awakens from cryosleep on a ship full of aliens"`
- **Mystery**: `"A librarian finds coded messages hidden in returned books"`
- **Romance**: `"Two rival food truck owners are forced to share the same corner"`
- **Adventure**: `"A cartographer discovers their maps are coming to life"`

### 📖 Chapter Direction Prompts

#### 🎯 Specific Directions
- `"Have Emma finally confront her estranged sister"`
- `"The villain reveals their master plan"`
- `"Show how the magic system actually works"`
- `"Marcus makes a choice that changes everything"`

#### 🌟 General Directions  
- `"Continue the story"` (AI chooses direction)
- `"Increase the tension"`
- `"Focus on character development"`
- `"Move the plot forward"`
- `"Add a plot twist"`

#### 🎭 Character-Focused
- `"Introduce someone from Emma's past"`
- `"Have the characters work together for the first time"`
- `"Show the villain's perspective"`
- `"Develop the romantic subplot"`

## 🔧 Commands & Options

### During Story Selection
- `1-4` - Select menu option
- `1-N` - Select story number
- `back` - Return to previous menu

### During Prompting
- Enter any text prompt for story/chapter direction
- Press Enter with empty input to use defaults
- The system is conversational - be creative!

## 📁 Project Structure

```
StoryTellingAI/
├── src/
│   ├── agents/           # AI agents (story creation, analysis, etc.)
│   ├── core/            # Flow engine and orchestration
│   ├── flows/           # Story generation workflows
│   ├── models/          # Data schemas and validation
│   ├── services/        # Redis and external API connections
│   ├── utils/           # Helper functions and utilities
│   └── index.js         # Main application entry point
├── package.json
└── README.md
```

## 🎯 Tips for Great Stories

### 🌟 Starting New Stories
1. **Be specific about the core concept** - "A detective" vs "A psychic detective who solves cold cases"
2. **Include the main conflict** - What challenge will drive the story?
3. **Consider the genre** - This helps the AI set the right tone
4. **Think about scope** - Epic adventure vs intimate character study?

### 📖 Directing Chapters
1. **Specific is better** - "Sarah finds the missing key" vs "Something interesting happens"
2. **But vague is okay too** - The AI will fill in details intelligently
3. **Focus on what matters** - Characters, conflicts, revelations, emotions
4. **Trust the story structure** - The AI knows when to build tension vs resolve conflicts

## ⚙️ Configuration

### Environment Variables
Create a `.env` file for configuration:
```
REDIS_URL=redis://localhost:6379
OPENAI_API_KEY=your_api_key_here
LOG_LEVEL=info
```

### AI Model Settings
Edit `src/utils/llm.js` to configure:
- Model selection (GPT-4, Claude, etc.)
- Temperature and creativity settings
- Token limits and costs

## 🐛 Troubleshooting

### Common Issues

**🔴 Redis Connection Failed**
- Ensure Redis is running locally or check connection string
- Verify Redis service is accessible

**🔴 AI API Errors**  
- Check your API key configuration
- Verify API rate limits and quotas
- Check internet connectivity

**🔴 Story Not Saving**
- Confirm Redis connection is working
- Check available disk space
- Verify write permissions

### 📝 Logs
The system provides detailed logging:
- ✅ Successful operations in green
- ⚠️ Warnings in yellow  
- ❌ Errors in red
- 📊 Flow execution details

## 🤝 Contributing

This is an intelligent storytelling system built with modular AI agents. Feel free to:
- Add new story genres or themes
- Enhance existing AI agents  
- Create new specialized agents
- Improve story structure logic
- Add export/sharing features

## 📄 License

[Your license information here]

---

**🎭 Happy Storytelling!** Let your imagination run wild and watch as AI brings your ideas to life, chapter by chapter.