'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ecc = require('eosjs-ecc');
const { postgresOptions } = require('../postgres-config99');
test('wallet challenge dependency signs and verifies an offline fixture', async()=>{
  const testKey=await ecc.randomKey();
  const publicKey=ecc.privateToPublic(testKey);
  const challenge='Fictional verification fixture, not a transaction';
  const signature=ecc.sign(challenge,testKey);
  assert.equal(ecc.verify(signature,challenge,publicKey),true);
  assert.equal(ecc.verify(signature,challenge+' changed',publicKey),false);
});
test('database URL parameters cannot disable certificate verification',()=>{
  const options=postgresOptions({DATABASE_URL:'postgresql://test:abc%40xyz@localhost:5432/fpv?sslmode=disable'});
  assert.equal(options.ssl.rejectUnauthorized,true);
  assert.equal(options.password,'abc@xyz');
  assert.throws(()=>postgresOptions({DATABASE_URL:'https://example.org/'}),/Invalid/);
});
