/*
  ztncui - ZeroTier network controller UI
  Copyright (C) 2017-2021  Key Networks (https://key-networks.com)
  Licensed under GPLv3 - see LICENSE for details.
*/

'use strict';
const router=require('express').Router();
const argon2=require('argon2');
const A=require('../controllers/access');
const zt=require('../controllers/zt');
router.use(A.restrict);
const nav={active:'users'};
function target(req,res,next) {
  if (req.params.name!==req.actor.name && !req.actor.full) return res.sendStatus(403);
  const u=A.accounts().get(req.params.name);
  if (!u) return res.sendStatus(404);
  if (u.root && !req.actor.root) return res.sendStatus(403);
  req.target=u;
  next();
}
function other(req,res,next) {
  if(req.target.root || req.actor.name===req.target.name) return res.sendStatus(403);
  next();
}
function scope(body, networks) {
  const ids=[...new Set([].concat(body.networks??[]))];
  if (!['all','selected'].includes(body.scope) || !ids.every(id=>A.validNetwork(id)&&networks.some(n=>n.nwid===id))) return null;
  return {scope:body.scope,networks:body.scope==='all'?[]:ids};
}
function safe(u) {
  return {name:u.name,root:u.root,full:u.full,networks:u.networks};
}
router.get('/',A.full,A.wrap(async(req,res)=>{
  const networks=await zt.network_list();
  res.render('users',{title:'Users',navigate:nav,users:[...A.accounts().values()].map(safe),networks});
}));
async function password(req,res) {
  const create=!req.target, name=create?req.body.username:req.target.name;
  const networks=create?await zt.network_list():[];
  const input=create?scope(req.body,networks):null;
  function form(msg='') {
    res.status(msg?400:200).render('password',{title:create?'Create user':'Set password',
      navigate:{active:create?'create_user':'users'},user:create?{name:typeof name==='string'?name:'',full:input?.scope==='all',networks:input?.networks||[]}:safe(req.target),
      readonly:!create,message:msg,networks});
  }
  if(req.method!=='POST') return form();
  if(!A.validName(name) || (create && name.toLowerCase()==='admin')) return form('用户名请使用字母、数字、点、下划线或短横线，最长 48 位，首位为字母或数字。');
  if(create && !input) return form('请选择有效的管理范围。');
  if(!create && (req.body.username!==name || 'scope' in req.body || 'networks' in req.body)) return res.sendStatus(403);
  const {password1:p,password2:again}=req.body;
  if(typeof p!=='string' || p.length<10 || p.length>160 || p!==again) return form('两次密码必须相同，长度 10 至 160 位。');
  const hash=await argon2.hash(p);
  const me=A.current(req), existing=A.accounts().get(name);
  if (!me || ((!me.full||name==='admin') && name!==me.name)) return res.sendStatus(403);
  if (create && (!me.full || existing)) return form('用户名已存在或不可用。');
  if(!create && (!existing || A.stamp(existing)!==A.stamp(req.target))) return res.sendStatus(409);
  A.updateUser(name,{...(create?input:existing),hash,pass_set:me.name===name||req.body.pass_set!=='check'});
  if(!create && name===me.name) return req.session.destroy(()=>res.redirect('/login'));
  res.redirect('/users');
}
router.get('/create',A.full,A.wrap(password));
router.post('/create',A.full,A.wrap(password));
router.get('/:name/password',target,A.wrap(password));
router.post('/:name/password',target,A.wrap(password));
router.get('/:name/scope',A.full,target,other,A.wrap(async(req,res)=>{
  const networks=await zt.network_list();
  res.render('scope',{title:'管理范围',navigate:nav,user:safe(req.target),networks});
}));
router.post('/:name/scope',A.full,target,other,A.wrap(async(req,res)=>{
  const input=scope(req.body,await zt.network_list());
  if (!input) return res.sendStatus(400);
  if(!A.current(req)?.full) return res.sendStatus(403);
  const old=A.accounts().get(req.target.name);
  if(!old || A.stamp(old)!==A.stamp(req.target)) return res.sendStatus(409);
  A.updateUser(old.name,{...old,...input});
  res.redirect('/users');
}));
router.get('/:name/delete',A.full,target,other,(req,res)=>{
  res.render('user_delete',{title:'Delete user',navigate:nav,user:safe(req.target)});
});
router.post('/:name/delete',A.full,target,other,(req,res)=>{
  if(req.body.delete!=='delete') return res.sendStatus(400);
  A.updateUser(req.target.name,null);
  res.redirect('/users');
});
module.exports=router;
