'use strict';
// SPDX-License-Identifier: GPL-3.0-only
// Called before the Controller and UI start. The single writer owns both mounts.
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {isDeepStrictEqual} = require('node:util');

function read(file) {
  const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error('Invalid UI state file');
  return obj;
}
function write(file, obj) {
  const tmp = file + '.' + randomUUID();
  try {
    fs.writeFileSync(tmp, JSON.stringify(obj), {mode: 0o600, flag: 'wx', flush: true});
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, {force: true});
  }
}
function entries(dir) {
  try { return fs.readdirSync(dir, {withFileTypes: true}); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
function migrateNames(dir, state) {
  const old = new Map(), notes = {};
  for (const file of entries(dir)) {
    if (!file.isFile() || file.name.startsWith('.')) continue;
    const {key, value} = read(path.join(dir, file.name));
    if (/^[0-9a-f]{10}$/.test(key) && typeof value === 'string' && value) old.set(key, value);
  }
  if (!old.size) return notes;
  const root = path.join(state, 'controller.d', 'network');
  for (const file of entries(root)) {
    if (!file.isFile() || !/^[0-9a-f]{16}\.json$/.test(file.name)) continue;
    const net = file.name.slice(0, 16);
    for (const member of entries(path.join(root, net, 'member'))) {
      if (!member.isFile() || !/^[0-9a-f]{10}\.json$/.test(member.name)) continue;
      const id = member.name.slice(0, 10);
      if (old.has(id)) notes[net + ':' + id] = old.get(id);
    }
  }
  return notes;
}
module.exports = function prepare(dir, state) {
  const file = name => path.join(dir, name);
  const passwd = file('passwd'), users = file('network-admins.json');
  const notes = file('network-notes.json'), order = file('member-order.json');
  const marker = file('network-state-v1.json');
  const legacy = read(passwd);
  if (!legacy.admin?.hash) throw Error('Expected the original admin account. See upgrade instructions.');
  const existing = fs.existsSync(marker);
  if (existing) {
    if (read(marker).version !== 1 || Object.keys(legacy).length !== 1) throw Error('Unexpected UI account state');
    for (const p of [users, notes, order]) read(p);
    return;
  }
  const extra = fs.existsSync(users) ? read(users) : {};
  const {admin, ...others} = legacy;
  for (const [name, item] of Object.entries(others)) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(name) || name.toLowerCase() === 'admin' ||
        Object.hasOwn(Object.prototype, name) || item.name !== name || !item.hash || 'scope' in item) {
      throw Error('Unsupported legacy account. Review account names and scope before upgrading.');
    }
    // All accounts in v2026.10.22 were unrestricted. Resume safely after an interrupted rename.
    const entry = {name, hash:item.hash, pass_set:!!item.pass_set, scope:'all', networks:[]};
    if (Object.hasOwn(extra, name) && !isDeepStrictEqual(extra[name], entry)) throw Error('Conflicting UI accounts');
    extra[name] = entry;
  }
  if (fs.existsSync(notes)) read(notes);
  else write(notes, migrateNames(file('storage'), state));
  if (fs.existsSync(order)) read(order);
  else write(order, {});
  if (!fs.existsSync(users) || Object.keys(others).length) write(users, extra);
  if (Object.keys(others).length) write(passwd, {admin});
  write(marker, {version:1});
};
