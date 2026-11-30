#pragma once
// Portable scalar kernels for the small VOLK API subset used by upstream DSP.
// Compiler auto-vectorization is allowed; no unsupported ISA is enabled globally.
#include <complex>
#include <cstdlib>
#include <cstdint>
using lv_32fc_t=std::complex<float>;
inline size_t volk_get_alignment(){return 32;}
inline void* volk_malloc(size_t n,size_t a){void* p=nullptr;return posix_memalign(&p,a,n)?nullptr:p;}
inline void volk_free(void* p){free(p);}
inline void volk_32f_x2_dot_prod_32f(float* o,const float* a,const float* b,unsigned n){float v=0;for(unsigned i=0;i<n;i++)v+=a[i]*b[i];*o=v;}
inline void volk_32fc_32f_dot_prod_32fc(lv_32fc_t* o,const lv_32fc_t* a,const float* b,unsigned n){lv_32fc_t v{};for(unsigned i=0;i<n;i++)v+=a[i]*b[i];*o=v;}
inline void volk_32fc_x2_dot_prod_32fc(lv_32fc_t* o,const lv_32fc_t* a,const lv_32fc_t* b,unsigned n){lv_32fc_t v{};for(unsigned i=0;i<n;i++)v+=a[i]*b[i];*o=v;}
