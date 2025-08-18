const _ = require('lodash');

function insertIntoTemplate(template, variables) {
  if (!template || typeof template !== 'string') {
    throw new Error('Template must be a non-empty string');
  }
  
  if (!variables || typeof variables !== 'object') {
    throw new Error('Variables must be an object');
  }

  return _.template(template, { interpolate: /\{\{(.+?)\}\}/g })(variables);
}

module.exports = {
  insertIntoTemplate
};