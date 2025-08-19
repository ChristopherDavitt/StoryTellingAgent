const { logger } = require('./logger');

/**
 * Robust JSON parser for LLM responses
 * Handles incomplete JSON, extra text, and various formatting issues
 */
class JSONParser {
  /**
   * Parse JSON from LLM response with multiple fallback strategies
   * @param {string} response - Raw LLM response
   * @param {string} context - Context for logging (agent name)
   * @returns {Object|null} Parsed JSON object or null if all strategies fail
   */
  static parseResponse(response, context = 'unknown') {
    if (!response || typeof response !== 'string') {
      logger.warn(`${context}: Empty or invalid response`);
      return null;
    }

    // Strategy 1: Direct JSON parse (if response is pure JSON)
    try {
      return JSON.parse(response.trim());
    } catch (error) {
      // Continue to other strategies
    }

    // Strategy 2: Extract JSON block from markdown or text wrapper
    const strategies = [
      // JSON code block
      /```(?:json)?\s*(\{[\s\S]*?\})\s*```/i,
      // JSON within text
      /\{[\s\S]*\}/,
      // JSON at start of response
      /^[\s\S]*?(\{[\s\S]*?\})[\s\S]*$/,
      // JSON with trailing text removed
      /(\{[\s\S]*?\})\s*(?:\n|$)/
    ];

    for (const strategy of strategies) {
      try {
        const match = response.match(strategy);
        if (match) {
          const jsonStr = match[1] || match[0];
          const parsed = JSON.parse(jsonStr.trim());
          
          if (typeof parsed === 'object' && parsed !== null) {
            return parsed;
          }
        }
      } catch (error) {
        // Continue to next strategy
      }
    }

    // Strategy 3: Fix common JSON formatting issues
    try {
      const fixedJson = this.fixCommonJSONIssues(response);
      return JSON.parse(fixedJson);
    } catch (error) {
      // Continue
    }

    // Strategy 4: Attempt to complete incomplete JSON
    try {
      const completedJson = this.attemptJSONCompletion(response);
      if (completedJson) {
        return JSON.parse(completedJson);
      }
    } catch (error) {
      // Final failure
    }

    logger.error(`${context}: All JSON parsing strategies failed`, {
      responseStart: response.substring(0, 200),
      responseLength: response.length
    });
    
    return null;
  }

  /**
   * Fix common JSON formatting issues
   * @param {string} jsonStr - Potentially malformed JSON string
   * @returns {string} Fixed JSON string
   */
  static fixCommonJSONIssues(jsonStr) {
    let fixed = jsonStr.trim();
    
    // Remove any text before the first {
    const startIndex = fixed.indexOf('{');
    if (startIndex > 0) {
      fixed = fixed.substring(startIndex);
    }
    
    // Remove any text after the last }
    const endIndex = fixed.lastIndexOf('}');
    if (endIndex >= 0 && endIndex < fixed.length - 1) {
      fixed = fixed.substring(0, endIndex + 1);
    }
    
    // Fix trailing commas
    fixed = fixed.replace(/,(\s*[}\]])/g, '$1');
    
    // Fix unescaped quotes in strings (basic attempt)
    fixed = fixed.replace(/(".*?[^\\])"([^,:}\]]*)"(.*?")/g, '$1\\"$2\\"$3');
    
    return fixed;
  }

  /**
   * Attempt to complete incomplete JSON by adding missing closing braces
   * @param {string} jsonStr - Incomplete JSON string
   * @returns {string|null} Completed JSON or null if can't be fixed
   */
  static attemptJSONCompletion(jsonStr) {
    const trimmed = jsonStr.trim();
    
    // Only try to fix if it starts with {
    if (!trimmed.startsWith('{')) {
      return null;
    }
    
    let braceCount = 0;
    let bracketCount = 0;
    let inString = false;
    let escaped = false;
    
    for (let i = 0; i < trimmed.length; i++) {
      const char = trimmed[i];
      
      if (escaped) {
        escaped = false;
        continue;
      }
      
      if (char === '\\') {
        escaped = true;
        continue;
      }
      
      if (char === '"') {
        inString = !inString;
        continue;
      }
      
      if (!inString) {
        if (char === '{') braceCount++;
        else if (char === '}') braceCount--;
        else if (char === '[') bracketCount++;
        else if (char === ']') bracketCount--;
      }
    }
    
    // Add missing closing braces/brackets
    let completed = trimmed;
    while (bracketCount > 0) {
      completed += ']';
      bracketCount--;
    }
    while (braceCount > 0) {
      completed += '}';
      braceCount--;
    }
    
    return completed;
  }

  /**
   * Parse JSON with fallback to default value
   * @param {string} response - LLM response
   * @param {Object} defaultValue - Default value if parsing fails
   * @param {string} context - Context for logging
   * @returns {Object} Parsed JSON or default value
   */
  static parseWithFallback(response, defaultValue, context = 'unknown') {
    const parsed = this.parseResponse(response, context);
    return parsed !== null ? parsed : defaultValue;
  }
}

module.exports = JSONParser;