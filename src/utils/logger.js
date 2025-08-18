/**
 * FlowLogger - Enhanced console logging for tracking story generation flow execution
 * Provides colored, structured logging to visualize the orchestration process
 */
class FlowLogger {
  constructor(options = {}) {
    this.enabled = options.enabled !== false;
    this.showTimestamps = options.showTimestamps !== false;
    this.showContext = options.showContext || false;
    this.colors = {
      flow: '\x1b[36m',      // Cyan
      agent: '\x1b[32m',     // Green
      decision: '\x1b[33m',  // Yellow
      error: '\x1b[31m',     // Red
      success: '\x1b[92m',   // Bright green
      info: '\x1b[34m',      // Blue
      reset: '\x1b[0m'       // Reset
    };
  }

  /**
   * Log the start of a flow execution
   * @param {string} flowName - Name of the flow being executed
   * @param {Object} initialContext - Starting context
   */
  flowStart(flowName, initialContext = {}) {
    if (!this.enabled) return;
    
    console.log('\n' + '='.repeat(60));
    console.log(`${this.colors.flow}🚀 FLOW START: ${flowName}${this.colors.reset}`);
    console.log(`${this.timestamp()}`);
    
    if (this.showContext && Object.keys(initialContext).length > 0) {
      console.log(`${this.colors.info}📋 Initial Context:${this.colors.reset}`);
      console.log(this.formatContext(initialContext));
    }
    console.log('='.repeat(60));
  }

  /**
   * Log the completion of a flow execution
   * @param {string} flowName - Name of the completed flow
   * @param {Object} finalContext - Final execution context
   * @param {Array} results - Array of execution results
   */
  flowEnd(flowName, finalContext = {}, results = []) {
    if (!this.enabled) return;
    
    console.log('\n' + '='.repeat(60));
    console.log(`${this.colors.success}✅ FLOW COMPLETE: ${flowName}${this.colors.reset}`);
    console.log(`${this.timestamp()}`);
    console.log(`${this.colors.info}📊 Total Steps: ${results.length}${this.colors.reset}`);
    
    if (this.showContext && Object.keys(finalContext).length > 0) {
      console.log(`${this.colors.info}📋 Final Context:${this.colors.reset}`);
      console.log(this.formatContext(finalContext));
    }
    console.log('='.repeat(60) + '\n');
  }

  /**
   * Log the start of an agent execution
   * @param {string} agentName - Name of the agent being executed
   * @param {Object} context - Agent execution context
   */
  agentStart(agentName, context = {}) {
    if (!this.enabled) return;
    
    console.log(`\n${this.colors.agent}🤖 AGENT: ${agentName}${this.colors.reset}`);
    console.log(`${this.timestamp()}`);
    
    if (this.showContext) {
      const relevantContext = this.extractRelevantContext(context);
      if (Object.keys(relevantContext).length > 0) {
        console.log(`${this.colors.info}   Context: ${JSON.stringify(relevantContext)}${this.colors.reset}`);
      }
    }
  }

  /**
   * Log the completion of an agent execution
   * @param {string} agentName - Name of the completed agent
   * @param {any} result - Agent execution result
   * @param {number} duration - Execution time in milliseconds
   */
  agentEnd(agentName, result, duration = null) {
    if (!this.enabled) return;
    
    const durationStr = duration ? ` (${duration}ms)` : '';
    console.log(`${this.colors.success}   ✓ ${agentName} completed${durationStr}${this.colors.reset}`);
    
    if (result) {
      const summary = this.summarizeResult(result);
      console.log(`${this.colors.info}   Result: ${summary}${this.colors.reset}`);
    }
  }

  /**
   * Log a decision point evaluation
   * @param {string} decisionPoint - Decision point identifier
   * @param {Object} directorResponse - Story director response
   */
  decisionPoint(decisionPoint, directorResponse) {
    if (!this.enabled) return;
    
    console.log(`\n${this.colors.decision}🎯 DECISION: ${decisionPoint}${this.colors.reset}`);
    console.log(`${this.timestamp()}`);
    console.log(`${this.colors.info}   Continue Flow: ${directorResponse.continue_flow}${this.colors.reset}`);
    
    if (directorResponse.insert_agents && directorResponse.insert_agents.length > 0) {
      console.log(`${this.colors.decision}   Insert Agents: [${directorResponse.insert_agents.join(', ')}]${this.colors.reset}`);
    }
    
    if (directorResponse.reason) {
      console.log(`${this.colors.info}   Reason: ${directorResponse.reason}${this.colors.reset}`);
    }
  }

  /**
   * Log an error during execution
   * @param {string} context - Context where error occurred
   * @param {Error} error - Error object
   */
  error(context, error) {
    if (!this.enabled) return;
    
    console.log(`\n${this.colors.error}❌ ERROR in ${context}:${this.colors.reset}`);
    console.log(`${this.timestamp()}`);
    console.log(`${this.colors.error}   ${error.message}${this.colors.reset}`);
    
    if (error.stack) {
      console.log(`${this.colors.error}   Stack: ${error.stack}${this.colors.reset}`);
    }
  }

  /**
   * Log general information
   * @param {string} message - Info message
   * @param {Object} data - Optional data to display
   */
  info(message, data = null) {
    if (!this.enabled) return;
    
    console.log(`${this.colors.info}ℹ️  ${message}${this.colors.reset}`);
    
    if (data) {
      console.log(`${this.colors.info}   ${JSON.stringify(data, null, 2)}${this.colors.reset}`);
    }
  }

  /**
   * Generate timestamp string if enabled
   * @returns {string} Formatted timestamp
   */
  timestamp() {
    if (!this.showTimestamps) return '';
    return `🕒 ${new Date().toLocaleTimeString()}`;
  }

  /**
   * Format context object for display
   * @param {Object} context - Context to format
   * @returns {string} Formatted context string
   */
  formatContext(context) {
    const relevant = this.extractRelevantContext(context);
    return JSON.stringify(relevant, null, 2);
  }

  /**
   * Extract relevant context for logging (avoid noise)
   * @param {Object} context - Full context object
   * @returns {Object} Filtered context
   */
  extractRelevantContext(context) {
    const relevant = {};
    
    const importantKeys = [
      'story_id', 'current_chapter', 'last_agent', 
      'characters', 'plot_points', 'themes'
    ];
    
    importantKeys.forEach(key => {
      if (context[key] !== undefined) {
        relevant[key] = context[key];
      }
    });
    
    return relevant;
  }

  /**
   * Create a brief summary of agent results
   * @param {any} result - Agent result to summarize
   * @returns {string} Summary string
   */
  summarizeResult(result) {
    if (typeof result === 'string') {
      return result.length > 100 ? result.substring(0, 100) + '...' : result;
    }
    
    if (typeof result === 'object' && result !== null) {
      if (Array.isArray(result)) {
        return `Array[${result.length}]`;
      }
      return `{${Object.keys(result).join(', ')}}`;
    }
    
    return String(result);
  }

  /**
   * Enable or disable logging
   * @param {boolean} enabled - Whether logging should be enabled
   */
  setEnabled(enabled) {
    this.enabled = enabled;
  }

  /**
   * Toggle context display
   * @param {boolean} show - Whether to show context
   */
  setShowContext(show) {
    this.showContext = show;
  }
}

// Create default logger instance
const defaultLogger = new FlowLogger();

module.exports = {
  FlowLogger,
  logger: defaultLogger
};