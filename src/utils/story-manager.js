const { logger } = require('./logger');
const redisService = require('../services/redis-client');
const readline = require('readline');

/**
 * StoryManager - Handles story selection, continuation, and management
 * Provides interface for users to start new stories or continue existing ones
 */
class StoryManager {
  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
  }

  /**
   * Main story selection interface
   * @returns {Object} Story selection result
   */
  async selectStoryOption() {
    try {
      console.log('\n' + '═'.repeat(60));
      console.log('🎭 STORYTELLING AI - STORY MANAGER 🎭'.padStart(45));
      console.log('═'.repeat(60));
      
      const existingStories = await this.getExistingStories();
      
      if (existingStories.length === 0) {
        console.log('\n📚 No existing stories found. Let\'s create a new one!');
        const storyPrompt = await this.promptForNewStory();
        return {
          action: 'new_story',
          story_prompt: storyPrompt,
          story_id: this.generateStoryId()
        };
      }
      
      // Show options
      console.log('\nWhat would you like to do?');
      console.log('1. 📖 Continue an existing story');
      console.log('2. ✨ Start a new story');
      console.log('3. 📋 List all stories');
      console.log('4. 🚪 Exit');
      
      const choice = await this.promptUser('\nEnter your choice (1-4): ');
      
      switch (choice.trim()) {
        case '1':
          return await this.selectExistingStory(existingStories);
        case '2':
          const storyPrompt = await this.promptForNewStory();
          return {
            action: 'new_story',
            story_prompt: storyPrompt,
            story_id: this.generateStoryId()
          };
        case '3':
          await this.listAllStories(existingStories);
          return await this.selectStoryOption(); // Recurse back to menu
        case '4':
          return { action: 'exit' };
        default:
          console.log('❌ Invalid choice. Please try again.');
          return await this.selectStoryOption();
      }
    } catch (error) {
      logger.error('Story selection error', error);
      console.log('❌ An error occurred. Starting with new story...');
      const storyPrompt = await this.promptForNewStory();
      return {
        action: 'new_story',
        story_prompt: storyPrompt,
        story_id: this.generateStoryId()
      };
    }
  }

  /**
   * Get all existing stories from Redis
   * @returns {Array} Array of story objects
   */
  async getExistingStories() {
    try {
      if (!redisService.isConnected) {
        return [];
      }

      const storyKeys = await redisService.keys('story:*:metadata');
      const stories = [];

      for (const key of storyKeys) {
        const storyId = key.split(':')[1];
        const metadata = await redisService.get(key);
        
        if (metadata) {
          stories.push({
            story_id: storyId,
            title: metadata.title || 'Untitled Story',
            genre: metadata.genre || 'Unknown',
            last_updated: metadata.last_updated || 'Unknown',
            total_chapters: metadata.total_chapters || 0,
            last_chapter: metadata.last_chapter || '0'
          });
        }
      }

      // Sort by last updated (most recent first)
      stories.sort((a, b) => new Date(b.last_updated) - new Date(a.last_updated));
      
      return stories;
    } catch (error) {
      logger.error('Failed to get existing stories', error);
      return [];
    }
  }

  /**
   * Allow user to select from existing stories
   * @param {Array} stories - Available stories
   * @returns {Object} Story selection result
   */
  async selectExistingStory(stories) {
    console.log('\n📚 Available Stories:');
    console.log('─'.repeat(50));
    
    stories.forEach((story, index) => {
      const lastUpdated = new Date(story.last_updated).toLocaleDateString();
      console.log(`${index + 1}. ${story.title} (${story.genre})`);
      console.log(`   📄 ${story.total_chapters} chapter(s) | Last updated: ${lastUpdated}`);
      console.log(`   🆔 Story ID: ${story.story_id}`);
      console.log('');
    });

    const choice = await this.promptUser(`Select a story (1-${stories.length}) or 'back' to return: `);
    
    if (choice.toLowerCase() === 'back') {
      return await this.selectStoryOption();
    }

    const storyIndex = parseInt(choice) - 1;
    if (storyIndex >= 0 && storyIndex < stories.length) {
      const selectedStory = stories[storyIndex];
      
      console.log(`\n✅ Selected: ${selectedStory.title}`);
      console.log(`📖 Will continue from Chapter ${parseInt(selectedStory.last_chapter) + 1}`);
      
      // Get user direction for the next chapter
      const chapterPrompt = await this.promptForChapterDirection(selectedStory);
      
      return {
        action: 'continue_story',
        story_id: selectedStory.story_id,
        story_metadata: selectedStory,
        next_chapter: (parseInt(selectedStory.last_chapter) + 1).toString(),
        user_prompt: chapterPrompt
      };
    } else {
      console.log('❌ Invalid selection. Please try again.');
      return await this.selectExistingStory(stories);
    }
  }

  /**
   * List all stories with detailed information
   * @param {Array} stories - Available stories
   */
  async listAllStories(stories) {
    console.log('\n📚 All Stories:');
    console.log('═'.repeat(60));
    
    for (const story of stories) {
      console.log(`📖 ${story.title}`);
      console.log(`   🎭 Genre: ${story.genre}`);
      console.log(`   📄 Chapters: ${story.total_chapters}`);
      console.log(`   🕒 Last Updated: ${new Date(story.last_updated).toLocaleString()}`);
      console.log(`   🆔 ID: ${story.story_id}`);
      
      // Show recent chapters
      try {
        const recentChapters = await this.getRecentChapters(story.story_id, 3);
        if (recentChapters.length > 0) {
          console.log('   📚 Recent Chapters:');
          recentChapters.forEach(chapter => {
            console.log(`     • Chapter ${chapter.chapter_number}: ${chapter.title}`);
          });
        }
      } catch (error) {
        // Ignore errors in listing recent chapters
      }
      
      console.log('');
    }
    
    await this.promptUser('Press Enter to continue...');
  }

  /**
   * Get recent chapters for a story
   * @param {string} storyId - Story identifier
   * @param {number} limit - Number of recent chapters to get
   * @returns {Array} Recent chapters
   */
  async getRecentChapters(storyId, limit = 3) {
    try {
      const chapterKeys = await redisService.keys(`story:${storyId}:chapter:*`);
      const chapters = [];

      for (const key of chapterKeys) {
        const chapter = await redisService.get(key);
        if (chapter) {
          chapters.push(chapter);
        }
      }

      // Sort by chapter number (descending) and take the most recent
      chapters.sort((a, b) => parseInt(b.chapter_number) - parseInt(a.chapter_number));
      return chapters.slice(0, limit);
    } catch (error) {
      logger.error('Failed to get recent chapters', error);
      return [];
    }
  }

  /**
   * Prompt user for new story details
   * @returns {string} Story prompt
   */
  async promptForNewStory() {
    console.log('\n✨ Starting a New Story!');
    console.log('─'.repeat(50));
    
    console.log('\n💡 Examples of great story prompts:');
    console.log('   • "A detective investigating a mysterious disappearance"');
    console.log('   • "Two rival siblings who must work together to save their family"');
    console.log('   • "A young wizard discovering they have forbidden magic"');
    console.log('   • "A space explorer finding a lost civilization"');
    console.log('   • "A chef who can taste emotions in food"');
    console.log('\n📝 Your story can be any genre: fantasy, sci-fi, mystery, romance, adventure, etc.');
    
    const storyPrompt = await this.promptUser('\n📖 What story would you like me to tell? ');
    
    if (!storyPrompt.trim()) {
      console.log('❌ Story prompt cannot be empty. Please try again.');
      return await this.promptForNewStory();
    }
    
    console.log(`\n🎯 Great! I'll create a story about: "${storyPrompt.trim()}"`);
    return storyPrompt.trim();
  }

  /**
   * Generate unique story ID
   * @returns {string} Unique story ID
   */
  generateStoryId() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 5);
    return `story_${timestamp}_${random}`;
  }

  /**
   * Prompt user for input
   * @param {string} question - Question to ask
   * @returns {Promise<string>} User response
   */
  promptUser(question) {
    return new Promise((resolve) => {
      this.rl.question(question, (answer) => {
        resolve(answer);
      });
    });
  }

  /**
   * Get story context for continuation
   * @param {string} storyId - Story identifier
   * @returns {Object} Story context for continuation
   */
  async getStoryContext(storyId) {
    try {
      const context = {
        story_id: storyId,
        retrieval_type: 'all'
      };

      // Get story metadata
      const metaKey = `story:${storyId}:metadata`;
      const metadata = await redisService.get(metaKey);
      if (metadata) {
        context.story_metadata = metadata;
        context.current_chapter = (parseInt(metadata.last_chapter || '0') + 1).toString();
      }

      // Get the most recent chapter for context
      const recentChapters = await this.getRecentChapters(storyId, 1);
      if (recentChapters.length > 0) {
        context.previous_chapter = recentChapters[0];
      }

      logger.info(`Retrieved story context for ${storyId}, continuing with chapter ${context.current_chapter}`);
      
      return context;
    } catch (error) {
      logger.error('Failed to get story context', error);
      throw error;
    }
  }

  /**
   * Prompt user for chapter direction/continuation
   * @param {Object} story - Selected story metadata
   * @returns {string} User's prompt for next chapter
   */
  async promptForChapterDirection(story) {
    console.log('\n' + '─'.repeat(50));
    console.log('📝 CHAPTER DIRECTION');
    console.log('─'.repeat(50));
    console.log(`\n📖 Story: ${story.title}`);
    console.log(`📄 Next Chapter: ${parseInt(story.last_chapter) + 1}`);
    console.log(`🎭 Genre: ${story.genre || 'Unknown'}`);
    
    if (story.summary) {
      console.log(`\n📝 Story Summary:`);
      console.log(`   ${story.summary}`);
    }
    
    console.log('\n💡 Examples of chapter directions:');
    console.log('   • "Continue the story"');
    console.log('   • "Have Sarah and Marcus finally confront each other"');
    console.log('   • "Introduce a new character who brings trouble"');
    console.log('   • "Focus on the mystery of the missing artifact"');
    console.log('   • "Show what happens after the big revelation"');
    
    const prompt = await this.promptUser('\n🎬 What should happen in this chapter? ');
    
    if (!prompt.trim()) {
      console.log('🤖 No specific direction given. Using "Continue the story"');
      return 'Continue the story';
    }
    
    return prompt.trim();
  }

  /**
   * Clean up resources
   */
  close() {
    this.rl.close();
  }
}

module.exports = StoryManager;