'use strict';
const {Address4,Address6}=require('ip-address');

// Sort canonical, fixed-width keys, leaving displayed addresses untouched.
function ipKey(addresses) {
  const keys=[];
  for (const input of addresses || []) {
    if (typeof input!=='string') continue;
    const ip=input.split('/')[0];
    if (Address4.isValid(ip)) {
      keys.push('4:'+new Address4(ip).toArray().map(o=>String(o).padStart(3,'0')).join('.'));
    } else if (Address6.isValid(ip)) {
      keys.push('6:'+new Address6(ip).canonicalForm());
    }
  }
  return keys.sort()[0] || '';
}
exports.ipKey=ipKey;
exports.valid=value=>['default','name-asc','name-desc','ip-asc','ip-desc'].includes(value);
