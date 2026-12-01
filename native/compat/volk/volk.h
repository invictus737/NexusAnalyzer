#pragma once
// Portable scalar kernels for the small VOLK API subset used by upstream DSP.
// Compiler auto-vectorization is allowed; no unsupported ISA is enabled globally.
#if defined(__aarch64__)
#include <arm_neon.h>
#endif
#include <complex>
#include <cstdlib>
#include <cstdint>
using lv_32fc_t=std::complex<float>;
inline size_t volk_get_alignment(){return 32;}
inline void* volk_malloc(size_t n,size_t a){void* p=nullptr;return posix_memalign(&p,a,n)?nullptr:p;}
inline void volk_free(void* p){free(p);}
inline void volk_32f_x2_dot_prod_32f(float* o,const float* a,const float* b,unsigned n){float v=0;for(unsigned i=0;i<n;i++)v+=a[i]*b[i];*o=v;}
inline void volk_32fc_32f_dot_prod_32fc(lv_32fc_t* o,const lv_32fc_t* a,const float* b,unsigned n){unsigned i=0;lv_32fc_t v{};
#if defined(__aarch64__)
 float32x4_t re=vdupq_n_f32(0),im=vdupq_n_f32(0);
 for(;i+4<=n;i+=4){
  auto iq=vld2q_f32(reinterpret_cast<const float*>(a+i));
  auto taps=vld1q_f32(b+i);
  re=vfmaq_f32(re,iq.val[0],taps);im=vfmaq_f32(im,iq.val[1],taps);
 }
 v={vaddvq_f32(re),vaddvq_f32(im)};
#endif
 for(;i<n;i++)v+=a[i]*b[i];
 *o=v;}
inline void volk_32fc_x2_dot_prod_32fc(lv_32fc_t* o,const lv_32fc_t* a,const lv_32fc_t* b,unsigned n){lv_32fc_t v{};for(unsigned i=0;i<n;i++)v+=a[i]*b[i];*o=v;}
