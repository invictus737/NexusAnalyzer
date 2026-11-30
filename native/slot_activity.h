// SPDX-License-Identifier: AGPL-3.0-or-later
#pragma once
#include <array>
#include <cstdint>
// Freshness follows received IQ time; no wall-clock RF state is invented.
struct SlotActivity {
 std::array<uint32_t,4> sequence{};
 std::array<uint64_t,4> sample{};
 std::array<bool,4> observed{};
 void update(int slot,uint32_t next,bool valid,uint64_t now){if(!valid){observed[slot]=false;sequence[slot]=next;return;}if(next!=sequence[slot]){sequence[slot]=next;sample[slot]=now;observed[slot]=true;}}
 void clear(){observed.fill(false);}
 int value(int slot,int usage,bool locked,uint64_t now,int rate)const{return slot>=0&&slot<4&&usage>=0&&usage<=63&&locked&&observed[slot]&&now>=sample[slot]&&now-sample[slot]<=uint64_t(rate/2)?usage:-1;}
};
