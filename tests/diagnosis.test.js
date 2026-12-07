const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
function validHash(v) { return /^(0x)?[0-9a-fA-F]{64}$/.test(v.trim()); }
function classify(raw, included=true) {
  if (/vesting.locked|vesting locked/i.test(raw)) return null;
  const records = [
    ['min-gas-fee', /insufficient fees; got:.*required:/i],
    ['simulation-oog', /out of gas.*simulation/i],
    ['included-oog', /out of gas/i],
    ['storage-deposit', /storage deposit.*not enough deposit|not enough deposit.*storage/i],
    ['gnoswap-pool-014', /\[GNOSWAP-POOL-014\]/i],
    ['gnoswap-pool-015', /\[GNOSWAP-POOL-015\]/i],
    ['gnoswap-pool-027', /\[GNOSWAP-POOL-027\]/i],
  ];
  for (const [id, re] of records) if (re.test(raw) && (id !== 'included-oog' || included)) return id;
  return null;
}
test('accepts valid 64-hex hash with optional prefix',()=>{assert.equal(validHash('a'.repeat(64)),true);assert.equal(validHash('0x'+'A'.repeat(64)),true);});
test('rejects malformed hash',()=>{assert.equal(validHash('a'.repeat(63)),false);assert.equal(validHash('z'.repeat(64)),false);});
test('matches known Gno error fingerprints',()=>{assert.equal(classify('insufficient fees; got: 1 required: 2'),'min-gas-fee');assert.equal(classify('out of gas in simulation'),'simulation-oog');assert.equal(classify('out of gas'),'included-oog');assert.equal(classify('storage deposit: not enough deposit'),'storage-deposit');assert.equal(classify('[GNOSWAP-POOL-014] cannot modify pool while locked'),'gnoswap-pool-014');assert.equal(classify('[GNOSWAP-POOL-015] swap price out of range'),'gnoswap-pool-015');assert.equal(classify('[GNOSWAP-POOL-027] insufficient pool balance'),'gnoswap-pool-027');});
test('does not classify compound vesting-locked storage-deposit error',()=>{assert.equal(classify('storage deposit processing failed because source coins are vesting-locked'),null);});
test('simulation out-of-gas is not treated as included out-of-gas',()=>{assert.equal(classify('out of gas',false),null);});
test('frontend keeps broadcast disabled and labels realm pending',()=>{assert.match(html,/Realm deployment is pending/);assert.match(html,/No wallet connection/);});

test('RPC proxy rejects broadcast methods and invalid hashes', async()=>{
  const handler = require('../api/rpc');
  const call = async body => {
    const response = { statusCode: 200, headers: {}, body: null, setHeader(k,v){this.headers[k]=v}, status(n){this.statusCode=n;return this}, json(v){this.body=v;return this}, end(){return this} };
    await handler({method:'POST',body},response);
    return response;
  };
  const broadcast = await call({network:'onyx',method:'broadcast_tx_commit',params:[]});
  assert.equal(broadcast.statusCode,400);
  const invalid = await call({network:'onyx',method:'tx',params:['not-a-hash',true]});
  assert.equal(invalid.statusCode,400);
});
