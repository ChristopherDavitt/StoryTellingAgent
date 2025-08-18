const _ = require('lodash');

/**
 * FlowEngine - Orchestrates the execution of story generation flows
 * Supports hybrid linear/dynamic routing with decision points
 */
class FlowEngine {
  /**
   * Initialize the flow engine
   * @param {AgentRegistry} agentRegistry - Registry containing all available agents
   * @param {StoryDirector} storyDirector - Director agent for making flow decisions
   */
  constructor(agentRegistry, storyDirector) {
    this.agentRegistry = agentRegistry;
    this.storyDirector = storyDirector;
    this.executionContext = {};
  }

  /**
   * Execute a complete flow definition with linear steps and decision points
   * @param {Object} flowDefinition - Flow configuration with steps array
   * @param {Object} initialContext - Starting context for the flow
   * @returns {Object} { results: Array, finalContext: Object }
   */
  async executeFlow(flowDefinition, initialContext = {}) {
    this.executionContext = { ...initialContext };
    const results = [];

    for (let i = 0; i < flowDefinition.steps.length; i++) {
      const step = flowDefinition.steps[i];
      
      if (this.isDecisionPoint(step)) {
        const insertedSteps = await this.handleDecisionPoint(step, i);
        if (insertedSteps.length > 0) {
          // Execute inserted agents dynamically
          for (const insertedStep of insertedSteps) {
            const result = await this.executeAgent(insertedStep);
            results.push(result);
          }
        }
      } else {
        const result = await this.executeAgent(step);
        results.push(result);
      }
    }

    return {
      results,
      finalContext: this.executionContext
    };
  }

  /**
   * Check if a step is a decision point
   * @param {string} step - Step name to check
   * @returns {boolean} True if step is a decision point
   */
  isDecisionPoint(step) {
    return typeof step === 'string' && step.startsWith('DECISION_POINT_');
  }

  /**
   * Handle decision point by calling story director
   * @param {string} decisionPoint - Decision point identifier
   * @param {number} currentStepIndex - Current position in flow
   * @returns {Array<string>} Array of agent names to insert
   */
  async handleDecisionPoint(decisionPoint, currentStepIndex) {
    const directorInput = {
      decision_point: decisionPoint,
      current_context: this.executionContext,
      step_index: currentStepIndex,
      executed_results: this.executionContext.results || []
    };

    const directorResponse = await this.storyDirector.evaluate(directorInput);
    
    if (directorResponse.continue_flow && directorResponse.insert_agents) {
      console.log(`Decision Point ${decisionPoint}: Inserting agents:`, directorResponse.insert_agents);
      return directorResponse.insert_agents;
    }

    return [];
  }

  /**
   * Execute a single agent with context
   * @param {string} agentName - Name of agent to execute
   * @param {Object} additionalContext - Extra context to merge
   * @returns {Object} { agent: string, result: any, timestamp: string }
   */
  async executeAgent(agentName, additionalContext = {}) {
    if (!this.agentRegistry.hasAgent(agentName)) {
      throw new Error(`Agent '${agentName}' not found in registry`);
    }

    const agent = this.agentRegistry.getAgent(agentName);
    const agentContext = {
      ...this.executionContext,
      ...additionalContext
    };

    console.log(`Executing agent: ${agentName}`);
    
    try {
      const result = await agent.execute(agentContext);
      
      // Update execution context with result
      this.executionContext = {
        ...this.executionContext,
        [`${agentName}_result`]: result,
        last_agent: agentName,
        last_result: result
      };

      return {
        agent: agentName,
        result: result,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error(`Agent '${agentName}' execution failed:`, error.message);
      throw new Error(`Agent execution failed: ${agentName} - ${error.message}`);
    }
  }

  /**
   * Execute multiple agents in parallel
   * @param {Array<string>} agentNames - Array of agent names to execute
   * @param {Object} additionalContext - Extra context to merge
   * @returns {Array<Object>} Array of execution results
   */
  async executeParallel(agentNames, additionalContext = {}) {
    const promises = agentNames.map(agentName => 
      this.executeAgent(agentName, additionalContext)
    );

    try {
      const results = await Promise.all(promises);
      return results;
    } catch (error) {
      console.error('Parallel execution failed:', error.message);
      throw error;
    }
  }

  /**
   * Get a copy of the current execution context
   * @returns {Object} Copy of execution context
   */
  getExecutionContext() {
    return { ...this.executionContext };
  }

  /**
   * Update the execution context with new data
   * @param {Object} updates - Data to merge into context
   */
  updateContext(updates) {
    this.executionContext = {
      ...this.executionContext,
      ...updates
    };
  }
}

module.exports = FlowEngine;