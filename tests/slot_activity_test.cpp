// SPDX-License-Identifier: AGPL-3.0-or-later
#include "slot_activity.h"
#include <stdexcept>
#include <iostream>
void check(bool b){if(!b)throw std::runtime_error("Slot freshness regression");}
int main(){for(int rate:{250000,500000}){SlotActivity s;check(s.value(0,0,true,0,rate)<0);s.update(0,1,true,100);s.update(1,1,true,100);check(s.value(0,0,true,100,rate)==0);check(s.value(1,4,true,100,rate)==4);check(s.value(0,0,false,100,rate)<0);check(s.value(0,0,true,99,rate)<0);check(s.value(0,0,true,100+rate/2,rate)==0);check(s.value(0,0,true,101+rate/2,rate)<0);s.update(0,1,true,100+rate);check(s.value(0,0,true,100+rate,rate)<0);s.update(0,2,true,100+rate);check(s.value(0,0,true,100+rate,rate)==0);check(s.value(1,4,true,100+rate,rate)<0);s.update(0,2,false,100+rate);check(s.value(0,0,true,100+rate,rate)<0);s.update(0,3,true,100+rate);s.clear();check(s.value(0,0,true,100+rate,rate)<0);}std::cout<<"PASS slots: independent freshness, duplicate snapshots do not refresh RF, loss of sync, expired/invalid observations\n";}
