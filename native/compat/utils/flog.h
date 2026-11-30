#pragma once
#include <cstdio>
namespace flog {
template<class... T> void error(const char* s,T...){std::fprintf(stderr,"DSP error: %s\n",s);}
template<class... T> void warn(const char* s,T...){std::fprintf(stderr,"DSP warning: %s\n",s);}
template<class... T> void info(const char*,T...){}
template<class... T> void debug(const char*,T...){}
}
