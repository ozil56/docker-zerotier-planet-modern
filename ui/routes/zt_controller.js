/*
  ztncui - ZeroTier network controller UI
  Copyright (C) 2017-2021  Key Networks (https://key-networks.com)
  Licensed under GPLv3 - see LICENSE for details.
*/

'use strict';
const router=require('express').Router();
const A=require('../controllers/access');
const C=require('../controllers/networkController');
router.use(A.restrict);
router.get('/',(req,res,next)=>req.actor.full?next():res.redirect('/controller/networks'),A.wrap(C.index));
router.get('/networks',A.wrap(C.network_list));
router.get('/network/create',A.full,A.wrap(C.network_create_get));
router.post('/network/create',A.full,A.wrap(C.network_create_post));
const nw='/network/:nwid';
const mem=nw+'/member/:id';
const netViews=['routes','ipAssignmentPools','private','v4AssignMode','v6AssignMode','dns'];
router.get(nw+'/delete',A.full,A.network,A.wrap(C.network_delete_get));
router.post(nw+'/delete',A.full,A.network,A.wrap(C.network_delete_post));
router.get(nw,A.network,A.wrap(C.network_detail));
router.get(nw+'/easy',A.network,A.wrap(C.easy_get));
router.post(nw+'/easy',A.network,A.wrap(C.easy_post));
router.post(nw+'/ipAssignmentPools/:ipRangeStart/:ipRangeEnd/delete',A.network,A.wrap(C.ipAssignmentPool_delete));
router.post(nw+'/routes/:target_ip/:target_prefix/delete',A.network,A.wrap(C.route_delete));
for(const field of ['name',...netViews]) router.post(nw+'/'+field,A.network,A.wrap(C[field]));
router.post(nw+'/member-order',A.network,A.saveOrder);
router.get(nw+'/members',A.network,A.wrap(C.members));
router.post(nw+'/members',A.network,A.member,A.wrap(C.members));
router.get(mem,A.network,A.member,A.wrap(C.member_detail));
router.get(mem+'/delete',A.network,A.member,A.wrap(C.member_delete));
router.post(mem+'/delete',A.network,A.member,A.wrap(C.member_delete));
router.post(mem+'/ipAssignments/:index(\\d+)/delete',A.network,A.member,A.wrap(C.delete_ip));
router.post(mem+'/ipAssignments',A.network,A.member,A.wrap(C.assign_ip));
router.get(mem+'/:object',A.network,A.member,(req,res,next)=>req.params.object==='ipAssignments'?next():res.sendStatus(404),A.wrap(C.member_object));
router.get(nw+'/:object',A.network,(req,res,next)=>netViews.includes(req.params.object)?next():res.sendStatus(404),A.wrap(C.network_object));
module.exports=router;
