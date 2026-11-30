// SPDX-License-Identifier: AGPL-3.0-or-later
#include <stdexcept>
#include <iostream>
extern "C" {
#include "lower_mac/tetra_rm3014.h"
}
void check(bool b){if(!b)throw std::runtime_error("AACH Reed-Muller regression");}
int main(){try{tetra_rm3014_init();for(unsigned value=0;value<16384;value++){auto word=tetra_rm3014_compute(value);uint16_t out=0;check(tetra_rm3014_decode(word,&out)==0&&out==value);for(unsigned bit=0;bit<30;bit++)check(tetra_rm3014_decode(word^(1u<<bit),&out)==1&&out==value);}
 for(unsigned value:{0u,0x0104u,0x3000u,0x3104u,0x3fffu}){auto word=tetra_rm3014_compute(value);uint16_t out=0;for(unsigned a=0;a<30;a++)for(unsigned b=a+1;b<30;b++){auto two=(1u<<a)|(1u<<b);check(tetra_rm3014_decode(word^two,&out)==2&&out==value);for(unsigned c=b+1;c<30;c++)check(tetra_rm3014_decode(word^two^(1u<<c),&out)==3&&out==value);}check(tetra_rm3014_decode(word^15u,&out)<0);}
 std::cout<<"PASS AACH: all 16384 codewords and single-bit errors; all two/three-bit errors for five control/traffic words; four-bit rejection\n";
 }catch(const std::exception&e){std::cerr<<e.what()<<'\n';return 1;}}
