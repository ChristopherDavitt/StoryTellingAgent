const _ = require('lodash');
const { logger } = require('../utils/logger');

/**
 * FlowEngine - Orchestrates the execution of story generation flows
 * Supports hybrid linear/dynamic routing with decision points
 */
class FlowEngine {
  /**
   * Initialize the flow engine
   * @param {AgentRegistry} agentRegistry - Registry containing all available agents
   * @param {StoryDirector} storyDirector - Director agent for making flow decisions
   * @param {Object} options - Configuration options
   */
  constructor(agentRegistry, storyDirector, options = {}) {
    this.agentRegistry = agentRegistry;
    this.storyDirector = storyDirector;
    this.executionContext = {};
    this.logger = options.logger || logger;
  }

  /**
   * Execute a complete flow definition - supports both step-based and intelligent flows
   * @param {Object} flowDefinition - Flow configuration
   * @param {Object} initialContext - Starting context for the flow
   * @returns {Object} { results: Array, finalContext: Object }
   */
  async executeFlow(flowDefinition, initialContext = {}) {
    this.executionContext = { ...initialContext };
    const startTime = Date.now();

    // Log flow start
    this.logger.flowStart(flowDefinition.name || 'unknown-flow', initialContext);

    try {
      // Handle intelligent flows with dedicated handler
      if (flowDefinition.type === 'intelligent' && flowDefinition.handler) {
        this.logger.info('Executing intelligent flow');
        const IntelligentFlow = flowDefinition.handler;
        const intelligentFlow = new IntelligentFlow();
        
        const result = await intelligentFlow.execute(this.executionContext);
        
        const executionTime = Date.now() - startTime;
        this.logger.flowComplete(flowDefinition.name, executionTime, result.success);
        
        return {
          success: result.success,
          results: [result],
          finalContext: result.updated_context,
          executionTime,
          flowType: 'intelligent',
          flowSummary: intelligentFlow.getFlowSummary(result.updated_context)
        };
      }
      
      // Handle traditional step-based flows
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

      const executionTime = Date.now() - startTime;
      this.logger.flowComplete(flowDefinition.name || 'unknown-flow', executionTime, true);

      return {
        success: true,
        results,
        finalContext: this.executionContext,
        executionTime,
        flowType: 'step-based'
      };
    } catch (error) {
      this.logger.error(`Flow execution: ${flowDefinition.name}`, error);
      throw error;
    }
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
      executed_results: this.executionContext.results || [],
      available_agents: this.agentRegistry.listAgents()
    };

    try {
      const directorResponse = await this.storyDirector.evaluate(directorInput);
      
      // Log decision point evaluation
      this.logger.decisionPoint(decisionPoint, directorResponse);
      
      if (directorResponse.continue_flow && directorResponse.insert_agents) {
        return directorResponse.insert_agents;
      }

      return [];
    } catch (error) {
      this.logger.error(`Decision point ${decisionPoint}`, error);
      return [];
    }
  }

  /**
   * Execute a single agent with context
   * @param {string} agentName - Name of agent to execute
   * @param {Object} additionalContext - Extra context to merge
   * @returns {Object} { agent: string, result: any, timestamp: string }
   */
  async executeAgent(agentName, additionalContext = {}) {
    if (!this.agentRegistry.hasAgent(agentName)) {
      const error = new Error(`Agent '${agentName}' not found in registry`);
      this.logger.error(`Agent execution`, error);
      throw error;
    }

    const agent = this.agentRegistry.getAgent(agentName);
    const agentContext = {
      ...this.executionContext,
      ...additionalContext
    };

    // Log agent start
    this.logger.agentStart(agentName, agentContext);
    const startTime = Date.now();
    
    try {
      const result = await agent.execute(agentContext);
      const duration = Date.now() - startTime;
      
      // Update execution context with result
      this.executionContext = {
        ...this.executionContext,
        [`${agentName}_result`]: result,
        last_agent: agentName,
        last_result: result
      };

      // Log agent completion
      this.logger.agentEnd(agentName, result, duration);

      return {
        agent: agentName,
        result: result,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      this.logger.error(`Agent '${agentName}' execution`, error);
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
    this.logger.info(`Starting parallel execution of ${agentNames.length} agents`, agentNames);
    
    const promises = agentNames.map(agentName => 
      this.executeAgent(agentName, additionalContext)
    );

    try {
      const results = await Promise.all(promises);
      this.logger.info(`Parallel execution completed successfully`);
      return results;
    } catch (error) {
      this.logger.error('Parallel execution', error);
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