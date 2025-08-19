#!/usr/bin/env node

const { logger } = require('./utils/logger');
const redisService = require('./services/redis-client');
const chapterReader = require('./utils/chapter-reader');
const readline = require('readline');

/**
 * Interactive Chapter Reader - Standalone script for reading story chapters
 * Usage: node src/read-chapter.js [storyId] [chapterNumber]
 */

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function startInteractiveReader() {
  console.log('\n📖 Welcome to the StoryTelling AI Chapter Reader!');
  console.log('═'.repeat(60));
  console.log('Commands:');
  console.log('  read <storyId> <chapter>  - Read a specific chapter');
  console.log('  list <storyId>            - List all chapters for a story');
  console.log('  stories                   - List all available stories');
  console.log('  help                      - Show this help message');
  console.log('  exit                      - Exit the reader');
  console.log('═'.repeat(60));

  const askCommand = () => {
    rl.question('\n📚 Enter command: ', async (input) => {
      await handleCommand(input.trim());
      if (input.trim().toLowerCase() !== 'exit') {
        askCommand();
      }
    });
  };

  askCommand();
}

async function handleCommand(input) {
  const parts = input.split(' ');
  const command = parts[0].toLowerCase();

  try {
    switch (command) {
      case 'read':
        if (parts.length < 3) {
          console.log('❌ Usage: read <storyId> <chapter>');
          console.log('   Example: read demo_story_001 1');
          return;
        }
        await chapterReader.readChapter(parts[1], parts[2], {
          showMetadata: true,
          showSummary: true,
          showEvents: false,
          clearScreen: false
        });
        break;

      case 'list':
        if (parts.length < 2) {
          console.log('❌ Usage: list <storyId>');
          console.log('   Example: list demo_story_001');
          return;
        }
        await chapterReader.listChapters(parts[1]);
        break;

      case 'stories':
        await listAllStories();
        break;

      case 'summary':
        if (parts.length < 3) {
          console.log('❌ Usage: summary <storyId> <chapter>');
          return;
        }
        await showChapterSummary(parts[1], parts[2]);
        break;

      case 'events':
        if (parts.length < 3) {
          console.log('❌ Usage: events <storyId> <chapter>');
          return;
        }
        await showChapterEvents(parts[1], parts[2]);
        break;

      case 'help':
        showHelp();
        break;

      case 'exit':
        console.log('\n👋 Goodbye! Happy reading!');
        await redisService.disconnect();
        process.exit(0);
        break;

      default:
        console.log('❌ Unknown command. Type "help" for available commands.');
        break;
    }
  } catch (error) {
    logger.error('Command execution error', error);
    console.log('❌ An error occurred while executing the command.');
  }
}

async function listAllStories() {
  try {
    const storyKeys = await redisService.keys('story:*:metadata');
    
    if (storyKeys.length === 0) {
      console.log('\n📚 No stories found in the database.\n');
      return;
    }

    console.log('\n📚 Available Stories:');
    console.log('═'.repeat(50));

    for (const key of storyKeys) {
      const storyId = key.split(':')[1];
      const metadata = await redisService.get(key);
      
      console.log(`📖 Story ID: ${storyId}`);
      if (metadata) {
        if (metadata.total_chapters) {
          console.log(`   📄 ${metadata.total_chapters} chapter(s) available`);
        }
        if (metadata.last_updated) {
          const date = new Date(metadata.last_updated).toLocaleDateString();
          console.log(`   🕒 Last updated: ${date}`);
        }
      }
      console.log('');
    }
  } catch (error) {
    logger.error('Failed to list stories', error);
    console.log('\n❌ Failed to retrieve story list.\n');
  }
}

async function showChapterSummary(storyId, chapterNumber) {
  try {
    const chapterKey = `story:${storyId}:chapter:${chapterNumber}`;
    const chapter = await redisService.get(chapterKey);

    if (!chapter) {
      console.log(`\n📚 Chapter ${chapterNumber} not found for story "${storyId}".\n`);
      return;
    }

    console.log(`\n📋 SUMMARY - Chapter ${chapterNumber}: ${chapter.title}`);
    console.log('─'.repeat(50));
    console.log(chapter.summary || 'No summary available');
    
    if (chapter.plot_advancement) {
      console.log(`\n🎯 Plot Advancement: ${chapter.plot_advancement}`);
    }
    console.log('');
  } catch (error) {
    logger.error('Failed to show chapter summary', error);
    console.log('\n❌ Failed to retrieve chapter summary.\n');
  }
}

async function showChapterEvents(storyId, chapterNumber) {
  try {
    const chapterKey = `story:${storyId}:chapter:${chapterNumber}`;
    const chapter = await redisService.get(chapterKey);

    if (!chapter) {
      console.log(`\n📚 Chapter ${chapterNumber} not found for story "${storyId}".\n`);
      return;
    }

    console.log(`\n🎯 KEY EVENTS - Chapter ${chapterNumber}: ${chapter.title}`);
    console.log('─'.repeat(50));
    
    if (chapter.key_events && chapter.key_events.length > 0) {
      chapter.key_events.forEach((event, index) => {
        console.log(`  ${index + 1}. ${event}`);
      });
    } else {
      console.log('  No key events recorded for this chapter');
    }

    if (chapter.character_development && chapter.character_development.length > 0) {
      console.log('\n👥 Character Development:');
      chapter.character_development.forEach((dev, index) => {
        console.log(`  ${index + 1}. ${dev}`);
      });
    }
    console.log('');
  } catch (error) {
    logger.error('Failed to show chapter events', error);
    console.log('\n❌ Failed to retrieve chapter events.\n');
  }
}

function showHelp() {
  console.log('\n📖 StoryTelling AI Chapter Reader Commands:');
  console.log('═'.repeat(60));
  console.log('🔸 read <storyId> <chapter>  - Read a full chapter');
  console.log('   Example: read demo_story_001 1');
  console.log('');
  console.log('🔸 list <storyId>            - List all chapters for a story');
  console.log('   Example: list demo_story_001');
  console.log('');
  console.log('🔸 stories                   - Show all available stories');
  console.log('');
  console.log('🔸 summary <storyId> <chapter> - Show chapter summary only');
  console.log('   Example: summary demo_story_001 1');
  console.log('');
  console.log('🔸 events <storyId> <chapter>  - Show key events and character development');
  console.log('   Example: events demo_story_001 1');
  console.log('');
  console.log('🔸 help                      - Show this help message');
  console.log('🔸 exit                      - Exit the reader');
  console.log('═'.repeat(60));
}

async function main() {
  // Handle command line arguments
  const args = process.argv.slice(2);
  
  try {
    // Connect to Redis
    await redisService.connect();
    
    if (args.length === 0) {
      // Start interactive mode
      await startInteractiveReader();
    } else if (args.length === 1) {
      // List chapters for a story
      await chapterReader.listChapters(args[0]);
      await redisService.disconnect();
    } else if (args.length === 2) {
      // Read specific chapter
      const success = await chapterReader.readChapter(args[0], args[1], {
        showMetadata: true,
        showSummary: true,
        showEvents: false,
        clearScreen: true
      });
      if (!success) {
        console.log('\n💡 Use: node src/read-chapter.js to start interactive mode');
      }
      await redisService.disconnect();
    } else {
      console.log('Usage:');
      console.log('  node src/read-chapter.js                    - Interactive mode');
      console.log('  node src/read-chapter.js <storyId>          - List chapters');
      console.log('  node src/read-chapter.js <storyId> <chapter> - Read chapter');
    }
  } catch (error) {
    logger.error('Chapter reader startup error', error);
    console.log('❌ Failed to start chapter reader. Check your Redis connection.');
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n\n👋 Goodbye!');
  await redisService.disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await redisService.disconnect();
  process.exit(0);
});

main();