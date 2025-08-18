/**
 * AgentRegistry - Manages registration and retrieval of story generation agents
 * Provides a centralized registry for all available agents in the system
 */
class AgentRegistry {
  constructor() {
    this.agents = new Map();
  }

  /**
   * Register a new agent in the registry
   * @param {string} name - Unique identifier for the agent
   * @param {Object} agentInstance - Agent object with execute() method
   * @throws {Error} If name is invalid or agent missing execute method
   */
  registerAgent(name, agentInstance) {
    if (!name || typeof name !== 'string') {
      throw new Error('Agent name must be a non-empty string');
    }
    
    if (!agentInstance || typeof agentInstance.execute !== 'function') {
      throw new Error('Agent must have an execute method');
    }

    this.agents.set(name, agentInstance);
    console.log(`Registered agent: ${name}`);
  }

  /**
   * Retrieve an agent by name
   * @param {string} name - Name of the agent to retrieve
   * @returns {Object} Agent instance
   * @throws {Error} If agent not found
   */
  getAgent(name) {
    const agent = this.agents.get(name);
    if (!agent) {
      throw new Error(`Agent '${name}' not found in registry`);
    }
    return agent;
  }

  /**
   * Check if an agent is registered
   * @param {string} name - Name of the agent to check
   * @returns {boolean} True if agent exists
   */
  hasAgent(name) {
    return this.agents.has(name);
  }

  /**
   * Get list of all registered agent names
   * @returns {Array<string>} Array of agent names
   */
  listAgents() {
    return Array.from(this.agents.keys());
  }

  /**
   * Remove an agent from the registry
   * @param {string} name - Name of the agent to remove
   * @returns {boolean} True if agent was removed
   */
  unregisterAgent(name) {
    return this.agents.delete(name);
  }

  /**
   * Remove all agents from the registry
   */
  clear() {
    this.agents.clear();
  }
}

module.exports = AgentRegistry;