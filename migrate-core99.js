'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { keys, readCoreJson } = require('./core-records99');
const { hydrateCore } = require('./core-postgres99');
const { PgStorage } = require('./storage99-pg');
const { openPool } = require('./postgres-config99');

async function run([command, directory]) {
  if (!((command === 'seed-empty' && !directory) ||
    (['import-json', 'export-json'].includes(command) && directory))) {
    throw Error('Usage: seed-empty | import-json VERIFIED_JSON_DIRECTORY | export-json NEW_DIRECTORY');
  }
  const initial = command === 'import-json' ? readCoreJson(directory, { requireFiles: true }) :
    Object.fromEntries(keys.map(name => [name, {}]));
  const pool = openPool();
  try {
    if (command === 'export-json') {
      const { values } = await hydrateCore(pool);
      fs.mkdirSync(directory,{ mode: 0o700 });
      for (const name of keys) fs.writeFileSync(path.join(directory,name),JSON.stringify(values[name]),{ mode: 0o600, flag: 'wx' });
      console.log('Exported 3 PostgreSQL core records; keep the directory private.');
      return;
    }
    await pool.query(fs.readFileSync(path.join(__dirname,'storage99.sql'),'utf8'));
    const store = new PgStorage(pool);
    await store.writeBatch(keys.map(name => ({ name, expected: 0, bytes: Buffer.from(JSON.stringify(initial[name])) })));
    await hydrateCore(pool);
    console.log('Verified 3 PostgreSQL core records.');
  } finally { await pool.end(); }
}
if (require.main === module) run(process.argv.slice(2)).catch(e=>{
  console.error('Core migration stopped:', e.code || (e.cause ? 'Invalid or missing source data' : e.message));
  process.exitCode = 1;
});
module.exports = { run };
