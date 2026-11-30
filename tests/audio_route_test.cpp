// SPDX-License-Identifier: AGPL-3.0-or-later
#include "audio_route.h"
#include <stdexcept>
#include <iostream>
static void check(bool ok,const char* why){if(!ok)throw std::runtime_error(why);}
int main(){try{
 AudioRoute r;
 const unsigned allocation[4]={8,4,2,1};for(int tn=1;tn<=4;tn++){r.reset();r.resource(1,91,0,0,0,uint8_t(16|allocation[tn-1]));for(int candidate=1;candidate<=4;candidate++)check(r.permits(candidate,0,0)==(candidate==tn),"TETRA allocation bitmap order");}r.reset();r.resource(1,91,0,0,0,0x14);r.control(1,91,12,1,10000001,0,false);
 check(r.slots[1].group==91&&r.slots[1].source==10000001,"control-to-allocated TS2 association");
 check(!r.permits(1,0,0)&&r.permits(2,91,10000001),"TS1=8 allocation bitmap or group/source filter");
 check(!r.permits(2,9,0)&&!r.permits(2,91,10000002),"nonselected group/source audible");
 r.resource(1,91,0,0,0,0);r.control(1,91,12,-1,10000002,-1,false);
 check(r.slots[1].source==10000002&&r.permits(2,91,10000002),"grant must update known traffic slot, not control slot");
 r.control(1,91,12,-1,0,-1,false,true,false);check(r.slots[1].source==0,"ceased transmission retained old talker");
 r.control(1,91,12,-1,10000002,-1,false,false,true);
 r.control(1,91,12,-1,0,1,false);check(!r.permits(2,0,0),"end-to-end indicator accepted");
 r.resource(1,91,0,0,0,0x14);check(!r.permits(2,0,0),"clear MAC must not erase known E2E flag");
 r.control(1,91,12,-1,0,-1,true);check(!r.permits(2,0,0),"released call remains eligible");
 r.reset();r.resource(1,91,0,0,0,0x14);r.resource(1,91,0,0,1,0x10);check(!r.permits(2,0,0),"encrypted unreadable allocation left a clear route");
 r.reset();r.localCarrier=438237500;r.resource(1,91,0,0,0,0x10,438262500);r.control(1,91,12,1,10000001,0,false);check(!r.permits(1,0,0)&&!r.permits(2,0,0)&&r.calls[0].carrier==438262500,"remote carrier allocation admitted as local traffic");r.resource(2,91,0,0,0,0);check(r.slots[1].group==0&&r.slots[1].source==0,"local MAC inherited remote caller identity");
 r.reset();r.resource(1,3001,0,0,0,0x12);r.control(1,3001,8,0,2001,0,false);
 check(r.permits(3,0,2001)&&r.permits(3,0,3001)&&!r.permits(3,3001,0),"individual SSI mislabeled as TG");
 r.resource(1,3002,0,0,0,0x12);check(r.slots[2].source==0&&r.slots[2].group==0,"new address inherited old identities");
 r.reset();r.resource(1,91,0,0,1,0x18);check(!r.permits(1,0,0),"encrypted MAC admitted");
 r.reset();r.resource(1,91,0,0,0,0x10);check(!r.permits(1,0,0),"unreadable/uplink-only allocation became downlink voice");
 check(!r.permits(0,0,0)&&!r.permits(5,0,0),"invalid slot admitted");
 std::cout<<"PASS audio route: allocation bit order, control/traffic association, TG/SSI filters, unknown identity, release and sticky encryption rejection\n";
 }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}}
