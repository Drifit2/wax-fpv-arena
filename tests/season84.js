'use strict';
// Replacement coverage: original season test was absent from source archive.
const a=require('node:assert/strict'),s=require('../season84');
const r={id:'fictional-race',reason:'completed',winner:'red',rows:[],at:'2026-01-15T00:00:00Z'};
const records=[];a.equal(s.seasonKey(r.at),'2026-01');a.equal(s.seasonKey('invalid'),null);a.ok(s.eligible(r));a.ok(!s.eligible({...r,reason:'server_restart'}));a.equal(s.add(records,r),true);a.equal(s.add(records,r),false);a.deepEqual(s.list(records),['2026-01']);a.deepEqual(s.pilotStandings(records,'2026-02'),[]);a.deepEqual(s.clubStandings([], '2026-01'),[]);console.log('Replacement season84 checks passed');
