'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');
const zt = require('./zt');

const ROOT = 'etc/passwd', USERS = 'etc/network-admins.json', NOTES = 'etc/network-notes.json';
const parse = path => JSON.parse(fs.readFileSync(path, 'utf8'));
function replace(path, data) {
  const temp = path + '.' + crypto.randomUUID();
  try {
    fs.writeFileSync(temp, JSON.stringify(data), {flag:'wx', mode:0o600, flush:true});
    fs.renameSync(temp, path);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}
const validName = n => typeof n === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(n) && !Object.hasOwn(Object.prototype,n);
const validNetwork = n => typeof n === 'string' && /^[0-9a-f]{16}$/.test(n);
const validMember = n => typeof n === 'string' && /^[0-9a-f]{10}$/.test(n);
function accounts() {
  const roots = parse(ROOT), extra = parse(USERS);
  if (!Object.hasOwn(roots,'admin') || Object.keys(roots).length !== 1) throw Error('Unexpected root accounts');
  const list = new Map([['admin',{...roots.admin,name:'admin',full:true,root:true,networks:[]}]]);
  for (const [name, item] of Object.entries(extra)) {
    if (!validName(name) || name.toLowerCase()==='admin' || name !== item.name ||
        !['all','selected'].includes(item.scope) || !Array.isArray(item.networks) ||
        !item.networks.every(validNetwork) || typeof item.hash !== 'string') throw Error('Invalid account data');
    list.set(name,{...item,full:item.scope==='all',root:false});
  }
  return list;
}
function stamp(u) {
  return crypto.createHash('sha256').update((u.root?'root':'managed')+u.hash).digest('hex');
}
function current(req) {
  const s=req.session.user, u=s && accounts().get(s.name);
  return u && stamp(u)===s.stamp ? u : null;
}
function allowed(u,id) { return validNetwork(id) && (u.full || u.networks.includes(id)); }
function setSession(req,u) {
  req.session.user={name:u.name, stamp:stamp(u)};
  req.session.csrf=crypto.randomBytes(32).toString('hex');
}
const wrap = fn => (req,res,next) => Promise.resolve().then(()=>fn(req,res,next)).catch(next);
function restrict(req,res,next) {
  res.set('Cache-Control','private, no-store');
  const u=current(req);
  if (!u) return req.session.destroy(()=>res.redirect('/login'));
  if (req.method!=='GET' && req.method!=='HEAD' &&
     (!req.session.csrf || (req.get('X-CSRF-Token') || req.body._csrf)!==req.session.csrf))
    return res.status(403).send('Please reload this page.');
  req.actor=u;
  Object.assign(res.locals,{full:u.full, actor:u.name, csrf:req.session.csrf});
  const pass='/users/'+u.name+'/password';
  if (!u.pass_set && req.baseUrl+req.path!==pass) return res.redirect(pass);
  next();
}
function full(req,res,next) { return req.actor.full ? next() : res.sendStatus(403); }
function network(req,res,next) { return allowed(req.actor,req.params.nwid) ? next() : res.sendStatus(404); }
const member=wrap(async (req,res,next)=>{
  const {nwid}=req.params;
  const id=req.params.id ?? req.body.id;
  if (!validMember(id) || !allowed(req.actor,nwid)) return res.sendStatus(404);
  const members=await zt.members(nwid);
  const present=Array.isArray(members) ? members.some(m=>Object.hasOwn(m,id)) : Object.hasOwn(members,id);
  const fresh=current(req);
  if (!present || !fresh || !allowed(fresh,nwid)) return res.sendStatus(404);
  next();
});
const ORDER='etc/member-order.json';
const sortMode=require('./memberOrder');
function loadOrder() {
  try {return parse(ORDER);}
  catch(err){if(err.code==='ENOENT') return {};throw err;}
}
function readOrder(user,nwid) {
  const value=loadOrder()[user.name+':'+nwid];
  return sortMode.valid(value)?value:'default';
}
function saveOrder(req,res) {
  const {nwid}=req.params;
  const {order}=req.body;
  if (!sortMode.valid(order) || Object.keys(req.body).some(k=>k!=='order'&&k!=='_csrf'))
    return res.sendStatus(400);
  const actor=current(req);
  if(!actor || !allowed(actor,nwid)) return res.sendStatus(403);
  const data=loadOrder(),key=actor.name+':'+nwid;
  if(order==='default') delete data[key];else data[key]=order;
  replace(ORDER,data);
  res.sendStatus(204);
}
function discardOrders(match) {
  const data=loadOrder(), removed=Object.keys(data).filter(match);
  if(removed.length) {
    for (const key of removed) delete data[key];
    replace(ORDER,data);
  }
}
function updateUser(name,item) {
  const path=name==='admin'?ROOT:USERS;
  const db=parse(path);
  if (item===null) {
    if (name==='admin') throw Error('Protected administrator');
    discardOrders(key=>key.startsWith(name+':'));
    delete db[name];
  } else {
    const {hash,pass_set,scope,networks}=item;
    db[name]=name==='admin'?{name,hash,pass_set}:{name,hash,pass_set,scope,networks};
  }
  replace(path,db);
}
function noteKey(n,id) {
  if (!validNetwork(n) || !validMember(id)) throw Error('Invalid note key');
  return n+':'+id;
}
function notes() {return parse(NOTES);}
function setNote(n,id,value) {
  const data=notes(), key=noteKey(n,id);
  if (value) data[key]=value; else delete data[key];
  replace(NOTES,data);
}
function forgetNetwork(id) {
  discardOrders(key=>key.endsWith(':'+id));
  const users=parse(USERS), data=notes();
  for (const u of Object.values(users)) u.networks=u.networks.filter(n=>n!==id);
  for (const k of Object.keys(data)) if (k.startsWith(id+':')) delete data[k];
  replace(USERS,users);
  replace(NOTES,data);
}
module.exports={readOrder,saveOrder,accounts,stamp,current,validName,validNetwork,allowed,setSession,wrap,restrict,full,network,member,updateUser,noteKey,notes,setNote,forgetNetwork};
