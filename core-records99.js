'use strict';
const fs = require('node:fs');
const path = require('node:path');
const keys = Object.freeze(['leaderboards.json', 'pilot_profiles.json', 'combat_stats.json']);
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function validateCore(name, value) {
  if (!keys.includes(name) || !isObject(value)) throw Error('Invalid core record: ' + name);
  for (const row of Object.values(value)) {
    if (name === 'leaderboards.json' && (!Array.isArray(row) || row.some(item => !isObject(item) || !Number.isFinite(item.time)))) {
      throw Error('Invalid leaderboard record');
    }
    if (name === 'pilot_profiles.json' && (!isObject(row) || !/^[a-f0-9]{64}$/.test(row.tokenHash))) {
      throw Error('Invalid guest profile record');
    }
    if (name === 'combat_stats.json' && (!isObject(row) || ['kills','deaths','wins'].some(k => !Number.isSafeInteger(row[k]) || row[k]<0))) {
      throw Error('Invalid combat statistics record');
    }
  }
  return value;
}
function readCoreJson(root, { requireFiles = false } = {}) {
  return Object.fromEntries(keys.map(name => {
    const file = path.join(root, name);
    try {
      if (!fs.lstatSync(file).isFile()) throw Error('Core record must be a regular file: ' + name);
      return [name, validateCore(name, JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file))))];
    } catch (e) {
      if (e.code === 'ENOENT' && !requireFiles) return [name, {}];
      if (e.code === 'ENOENT') throw Error('Missing core record: ' + name);
      throw Error('Cannot read core record: ' + name, { cause: e });
    }
  }));
}
module.exports = { keys, readCoreJson, validateCore };
