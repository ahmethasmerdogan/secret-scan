'use strict';

module.exports = {
  ...require('./scanner'),
  ...require('./rules'),
  ...require('./entropy'),
  ui: require('./ui'),
  colors: require('./colors'),
};
