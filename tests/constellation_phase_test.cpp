// SPDX-License-Identifier: AGPL-3.0-or-later
#include "dsp/pi4dqpsk_costas.h"
#include <array>
#include <cmath>
#include <cstdio>
int main(){
 dsp::loop::PI4DQPSK_COSTAS loop;loop.init(nullptr,.04);
 std::array<dsp::complex_t,1024> in,out;
 constexpr double pi=3.14159265358979323846;
 for(int i=0;i<1024;i++){double a=(i%8)*pi/4;in[i]={float(cos(a)),float(sin(a))};}
 // 15 minutes at 18 ksymbols/s: catches accumulated float derotation drift.
 int remaining=18000*900;
 while(remaining){int n=std::min(remaining,1024);loop.process(n,in.data(),out.data());remaining-=n;}
 std::array<dsp::complex_t,256> points;int n=loop.copyConstellation(points.data(),256);double worst=0;
 for(int i=0;i<n;i++){double a=atan2(points[i].im,points[i].re);worst=std::max(worst,std::abs(std::remainder(a,pi/4)));}
 printf("15-minute constellation phase error: %.8f degrees\n",worst*180/pi);
 loop.reset();bool cleared=loop.copyConstellation(points.data(),256)==0;
 loop.out.free();return n==256&&worst<.003&&cleared?0:1;
}
