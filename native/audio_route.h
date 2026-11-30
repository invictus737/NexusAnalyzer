// SPDX-License-Identifier: AGPL-3.0-or-later
#pragma once
#include <array>
#include <cstdint>

// Signaling-only call association. Unknown IDs stay unknown; no decryption.
struct AudioRoute {
 struct Call {uint32_t address=0,group=0,source=0,carrier=0;int id=-1,comm=-1,e2e=-1;bool active=false;uint64_t serial=0;};
 struct Slot {uint32_t address=0,group=0,source=0;int call=-1,comm=-1,e2e=-1,privacy=0;uint8_t usage=0;uint16_t label=0;};
 std::array<Slot,4> slots{};std::array<Call,16> calls{};
 uint64_t serial=0;uint32_t localCarrier=0,pendingAddress=0;int pendingTN=0;uint8_t pendingMask=0;uint32_t pendingCarrier=0;bool explicitMask=false;
 static unsigned bit(int tn){return tn>=1&&tn<=4?8u>>(tn-1):0;}
 void reset(){uint32_t carrier=localCarrier;*this=AudioRoute{};localCarrier=carrier;}
 bool local(const Call& c)const{return !localCarrier||!c.carrier||(c.carrier>localCarrier?c.carrier-localCarrier:localCarrier-c.carrier)<=2500;}
 void attach(Slot& s,const Call& c){s.group=c.group;s.source=c.source;s.call=c.id;s.comm=c.comm;s.e2e=c.e2e;}
 void resource(int tn,uint32_t address,uint8_t usage,uint16_t label,int encryption,uint8_t allocation,uint32_t carrier=0){
  pendingAddress=address;pendingTN=tn;pendingCarrier=carrier;explicitMask=(allocation&16)!=0;pendingMask=explicitMask?(allocation&15):uint8_t(bit(tn));
  if(explicitMask&&!pendingMask)for(auto& s:slots)if(address&&s.address==address)s=Slot{};
  for(int i=0;i<4;i++)if(pendingMask&bit(i+1)){
   Slot& s=slots[i];
   if((address&&s.address&&address!=s.address)||(label&&s.label&&label!=s.label)||(usage&&s.usage&&usage!=s.usage))s=Slot{};
   if(address)s.address=address;if(usage)s.usage=usage;if(label)s.label=label;
   s.privacy=encryption?2:1;
   const Call* latest=nullptr;for(const auto& c:calls)if(c.active&&local(c)&&c.address&&c.address==s.address&&(!latest||c.serial>latest->serial))latest=&c;
   if(latest)attach(s,*latest);
  }
 }
 void control(int tn,uint32_t address,int call,int comm,uint32_t source,int encrypted,bool released,bool ceased=false,bool granted=false){
  if(call<0)return;
  Call* c=nullptr;for(auto& known:calls)if(known.id==call&&(!address||known.address==address)){c=&known;break;}
  if(!c){c=&calls[0];for(auto& candidate:calls)if(candidate.serial<c->serial)c=&candidate;*c=Call{};c->id=call;c->address=address;}
  if(!c->active&&!released){*c=Call{};c->id=call;c->address=address;}
  if(address)c->address=address;if(comm>=0){c->comm=comm;c->group=comm>=1?c->address:0;}if(ceased||(granted&&!source))c->source=0;else if(source)c->source=source;if(encrypted>=0)c->e2e=encrypted;
  bool allocated=explicitMask&&pendingTN==tn&&pendingAddress==address;
  if(allocated)c->carrier=pendingCarrier;
  c->active=!released;c->serial=++serial;
  if(!local(*c))return;
  unsigned mask=0;
  if(allocated)mask=pendingMask;
  if(!allocated)for(int i=0;i<4;i++)if(slots[i].call==call&&(!address||slots[i].address==address))mask|=bit(i+1);
  if(!allocated&&!mask&&pendingTN==tn&&pendingAddress==address)mask=pendingMask;
  for(int i=0;i<4;i++)if(mask&bit(i+1)){
   if(released){slots[i]=Slot{};continue;}
   attach(slots[i],*c);if(c->address)slots[i].address=c->address;
  }
 }
 bool permits(int tn,uint32_t group,uint32_t id)const {
  if(tn<1||tn>4)return false;const auto& s=slots[tn-1];
  return s.privacy==1&&s.e2e!=1&&(!group||s.group==group)&&(!id||s.source==id||(s.comm==0&&s.address==id));
 }
};
