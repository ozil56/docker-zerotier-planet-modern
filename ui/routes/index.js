/*
  ztncui - ZeroTier network controller UI
  Copyright (C) 2017-2021  Key Networks (https://key-networks.com)
  Licensed under GPLv3 - see LICENSE for details.
*/

'use strict';
const router=require('express').Router();
const argon2=require('argon2');
const A=require('../controllers/access');
function guest(req,res,next) {
  const u=A.current(req);
  if (u) return res.redirect(u.full?'/controller':'/controller/networks');
  res.set('Cache-Control','no-store');
  next();
}
router.get('/',guest,(req,res)=>res.render('front_door',{title:'ztncui'}));
router.get('/logout',(req,res)=>req.session.destroy(()=>res.redirect('/')));
router.get('/login',guest,(req,res)=>{
  const message=req.session.error; delete req.session.error;
  res.render('login',{title:'Login',message});
});
router.post('/login',guest,A.wrap(async(req,res,next)=>{
  const {username,password}=req.body;
  const u=A.validName(username) && A.accounts().get(username);
  if (!u || typeof password!=='string' || password.length>160 || !(await argon2.verify(u.hash,password))) {
    req.session.error='Authentication failed, please check your username and password.';
    return res.redirect('/login');
  }
  req.session.regenerate(err=>{
    if(err) return next(err);
    A.setSession(req,u);
    res.redirect(!u.pass_set?'/users/'+u.name+'/password':u.full?'/controller':'/controller/networks');
  });
}));
module.exports=router;
