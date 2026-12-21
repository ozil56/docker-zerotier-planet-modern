'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const assert = require('node:assert/strict');
const prepare = require('../runtime/prepare-ui');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'planet-test-'));
const at = name => path.join(dir, name);
function put(name, data) {
  fs.mkdirSync(path.dirname(at(name)), {recursive: true});
  fs.writeFileSync(at(name), JSON.stringify(data));
}
const read = name => JSON.parse(fs.readFileSync(at(name)));
const a = '1111111111111111', b = '2222222222222222', id = '123456789a';
const admin = {name:'admin', hash:'fixture', pass_set:true};
try {
  put('passwd', {admin, maintainer: {...admin, name:'maintainer'}});
  put('storage/entry', {key:id, value:'Shared'});
  put('storage/other', {key:'123456789b', value:'Absent'});
  for (const net of [a, b]) {
    put('controller.d/network/'+net+'.json', {});
    put('controller.d/network/'+net+'/member/'+id+'.json', {});
  }
  const run = () => prepare(dir, dir);
  run();
  assert.deepEqual(read('passwd'), {admin});
  assert.equal(read('network-admins.json').maintainer.scope, 'all');
  assert.deepEqual(read('network-notes.json'), {[a+':'+id]:'Shared', [b+':'+id]:'Shared'});
  put('network-notes.json', {[b+':'+id]:'New'});
  put('member-order.json', {['admin:'+a]:'ip-asc'});
  run();
  assert.deepEqual(read('network-notes.json'), {[b+':'+id]:'New'});
  assert.equal(read('member-order.json')['admin:'+a], 'ip-asc');
  fs.unlinkSync(at('network-notes.json'));
  assert.throws(run, /ENOENT/);
  console.log('Upgrade, independent labels, sorting and restart checks passed');
} finally { fs.rmSync(dir, {recursive:true, force:true}); }
