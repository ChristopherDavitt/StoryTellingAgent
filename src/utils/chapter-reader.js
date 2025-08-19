const { logger } = require('./logger');
const redisService = require('../services/redis-client');

/**
 * ChapterReader - Utility for displaying and managing story chapters
 * Provides formatted terminal output for reading generated chapters
 */
class ChapterReader {
  constructor() {
    this.terminalWidth = process.stdout.columns || 80;
    this.maxLineLength = Math.min(this.terminalWidth - 4, 120);
  }

  /**
   * Display a chapter in beautifully formatted terminal output
   * @param {Object} chapter - Chapter data
   * @param {Object} options - Display options
   */
  displayChapter(chapter, options = {}) {
    const {
      showMetadata = true,
      showSummary = true,
      showEvents = false,
      clearScreen = true
    } = options;

    if (clearScreen) {
      console.clear();
    }

    this.printHeader();
    this.printChapterTitle(chapter);
    
    if (showMetadata) {
      this.printMetadata(chapter);
    }

    this.printSeparator();
    this.printChapterContent(chapter.content);
    this.printSeparator();

    if (showSummary && chapter.summary) {
      this.printSummary(chapter);
    }

    if (showEvents && chapter.key_events?.length > 0) {
      this.printKeyEvents(chapter);
    }

    this.printFooter(chapter);
  }

  /**
   * Display a list of available chapters for a story
   * @param {string} storyId - Story identifier
   */
  async listChapters(storyId) {
    try {
      const chapterKeys = await redisService.keys(`story:${storyId}:chapter:*`);
      
      if (chapterKeys.length === 0) {
        console.log('\n📚 No chapters found for this story.\n');
        return;
      }

      console.log('\n📚 Available Chapters:');
      console.log('─'.repeat(50));

      for (const key of chapterKeys.sort()) {
        const chapterData = await redisService.get(key);
        if (chapterData) {
          const chapterNum = key.split(':').pop();
          console.log(`📖 Chapter ${chapterNum}: ${chapterData.title}`);
          console.log(`   ${chapterData.word_count || 0} words`);
          if (chapterData.summary) {
            console.log(`   ${this.truncateText(chapterData.summary, 60)}`);
          }
          console.log('');
        }
      }
    } catch (error) {
      logger.error('Failed to list chapters', error);
      console.log('\n❌ Failed to retrieve chapter list.\n');
    }
  }

  /**
   * Read a specific chapter from Redis and display it
   * @param {string} storyId - Story identifier
   * @param {string} chapterNumber - Chapter number to read
   * @param {Object} options - Display options
   */
  async readChapter(storyId, chapterNumber, options = {}) {
    try {
      const chapterKey = `story:${storyId}:chapter:${chapterNumber}`;
      const chapter = await redisService.get(chapterKey);

      if (!chapter) {
        console.log(`\n📚 Chapter ${chapterNumber} not found for story "${storyId}".\n`);
        console.log('💡 Use the list command to see available chapters.\n');
        return false;
      }

      this.displayChapter(chapter, options);
      return true;
    } catch (error) {
      logger.error('Failed to read chapter', error);
      console.log(`\n❌ Failed to read Chapter ${chapterNumber}.\n`);
      return false;
    }
  }

  /**
   * Save a chapter to Redis for later reading
   * @param {string} storyId - Story identifier
   * @param {Object} chapter - Chapter data
   */
  async saveChapter(storyId, chapter) {
    try {
      const chapterKey = `story:${storyId}:chapter:${chapter.chapter_number}`;
      await redisService.set(chapterKey, chapter);
      
      // Also save story metadata
      const storyKey = `story:${storyId}:metadata`;
      const existing = await redisService.get(storyKey) || {};
      const updatedMetadata = {
        ...existing,
        last_chapter: chapter.chapter_number,
        last_updated: new Date().toISOString(),
        total_chapters: Math.max(existing.total_chapters || 0, parseInt(chapter.chapter_number))
      };
      await redisService.set(storyKey, updatedMetadata);
      
      logger.info(`Chapter ${chapter.chapter_number} saved for story ${storyId}`);
      return true;
    } catch (error) {
      logger.error('Failed to save chapter', error);
      return false;
    }
  }

  /**
   * Print formatted header
   */
  printHeader() {
    console.log('\n' + '═'.repeat(this.maxLineLength));
    console.log('📖  STORYTELLING AI - CHAPTER READER  📖'.padStart(this.maxLineLength / 2 + 20));
    console.log('═'.repeat(this.maxLineLength));
  }

  /**
   * Print chapter title
   * @param {Object} chapter - Chapter data
   */
  printChapterTitle(chapter) {
    const title = chapter.title || `Chapter ${chapter.chapter_number}`;
    console.log('\n' + title.toUpperCase().padStart(this.maxLineLength / 2 + title.length / 2));
    console.log('─'.repeat(title.length).padStart(this.maxLineLength / 2 + title.length / 2));
  }

  /**
   * Print chapter metadata
   * @param {Object} chapter - Chapter data
   */
  printMetadata(chapter) {
    const metadata = [];
    if (chapter.chapter_number) metadata.push(`Chapter: ${chapter.chapter_number}`);
    if (chapter.word_count) metadata.push(`Words: ${chapter.word_count.toLocaleString()}`);
    
    if (metadata.length > 0) {
      console.log('\n' + metadata.join(' • ').padStart(this.maxLineLength / 2 + metadata.join(' • ').length / 2));
    }
  }

  /**
   * Print chapter content with proper formatting
   * @param {string} content - Chapter content
   */
  printChapterContent(content) {
    if (!content) {
      console.log('\n[No content available]\n');
      return;
    }

    const paragraphs = content.split('\n\n');
    
    paragraphs.forEach(paragraph => {
      if (paragraph.trim()) {
        console.log('');
        const lines = this.wrapText(paragraph.trim(), this.maxLineLength);
        lines.forEach(line => {
          console.log('  ' + line);
        });
      }
    });
  }

  /**
   * Print chapter summary
   * @param {Object} chapter - Chapter data
   */
  printSummary(chapter) {
    console.log('\n📋 CHAPTER SUMMARY:');
    console.log('─'.repeat(20));
    const summaryLines = this.wrapText(chapter.summary, this.maxLineLength - 4);
    summaryLines.forEach(line => {
      console.log('  ' + line);
    });
  }

  /**
   * Print key events
   * @param {Object} chapter - Chapter data
   */
  printKeyEvents(chapter) {
    console.log('\n🎯 KEY EVENTS:');
    console.log('─'.repeat(15));
    chapter.key_events.forEach((event, index) => {
      console.log(`  ${index + 1}. ${event}`);
    });
  }

  /**
   * Print footer with navigation options
   * @param {Object} chapter - Chapter data
   */
  printFooter(chapter) {
    console.log('\n' + '═'.repeat(this.maxLineLength));
    console.log('💡 Commands: read <chapter> | list | summary | events');
    console.log('═'.repeat(this.maxLineLength) + '\n');
  }

  /**
   * Print separator line
   */
  printSeparator() {
    console.log('\n' + '─'.repeat(this.maxLineLength));
  }

  /**
   * Wrap text to specified line length
   * @param {string} text - Text to wrap
   * @param {number} maxLength - Maximum line length
   * @returns {Array} Array of wrapped lines
   */
  wrapText(text, maxLength) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = '';

    for (const word of words) {
      if ((currentLine + ' ' + word).length <= maxLength) {
        currentLine = currentLine ? currentLine + ' ' + word : word;
      } else {
        if (currentLine) {
          lines.push(currentLine);
        }
        currentLine = word;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }

    return lines;
  }

  /**
   * Truncate text to specified length
   * @param {string} text - Text to truncate
   * @param {number} maxLength - Maximum length
   * @returns {string} Truncated text
   */
  truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 3) + '...';
  }
}

module.exports = new ChapterReader();