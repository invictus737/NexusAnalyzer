// SPDX-License-Identifier: AGPL-3.0-or-later
// Offline N2IQ replay. No USB, network or audio device access.
#include "analyzer.h"
#include <json.hpp>
#include <array>
#include <fstream>
#include <iostream>
#include <vector>
#include <cstring>
#include <stdexcept>
using nlohmann::json;
static uint32_t le32(const uint8_t* b){return uint32_t(b[0])|uint32_t(b[1])<<8|uint32_t(b[2])<<16|uint32_t(b[3])<<24;}
static uint32_t crc(const uint8_t* b,size_t n){uint32_t c=~0u;for(size_t i=0;i<n;i++){c^=b[i];for(int k=0;k<8;k++)c=(c>>1)^((c&1)?0xedb88320u:0);}return ~c;}
static void le(std::ostream& out,uint32_t value,int bytes){for(int i=0;i<bytes;i++)out.put(char(value>>(8*i)));}
static void wavHeader(std::ostream& out,uint32_t bytes){out.seekp(0);out.write("RIFF",4);le(out,bytes+36,4);out.write("WAVEfmt ",8);le(out,16,4);le(out,1,2);le(out,1,2);le(out,8000,4);le(out,16000,4);le(out,2,2);le(out,16,2);out.write("data",4);le(out,bytes,4);}
struct Owner{void* p=nullptr;~Owner(){if(p)na_destroy(p);}};
int main(int argc,char**argv){try{
 if(argc!=7){std::cerr<<"Usage: replay_iq input.n2iq rate centerHz channelHz output.wav trace.jsonl\n";return 1;}
 std::ifstream input(argv[1],std::ios::binary);if(!input)throw std::runtime_error("Cannot open input");
 input.seekg(0,std::ios::end);auto length=input.tellg();if(length<40||length>128*1024*1024)throw std::runtime_error("Capture must be 40 bytes..128 MiB");input.seekg(0);
 std::vector<uint8_t> data(static_cast<size_t>(length));if(!input.read(reinterpret_cast<char*>(data.data()),length))throw std::runtime_error("Truncated input");
 size_t start=0;for(;start+40<=data.size();start++){const auto* h=data.data()+start;if(!memcmp(h,"N2IQ",4)&&h[4]==1&&h[5]==1&&crc(h,36)==le32(h+36))break;}
 if(start+40>data.size())throw std::runtime_error("No CRC-valid N2IQ header");
 Owner owner;owner.p=na_create(std::stoi(argv[2]),std::stod(argv[3]),std::stod(argv[4]),2048,10,1,0);if(!owner.p)throw std::runtime_error("Invalid configuration or decoder busy");
 std::ofstream wav(argv[5],std::ios::binary),trace(argv[6]);if(!wav||!trace)throw std::runtime_error("Cannot open outputs");wavHeader(wav,0);
 std::array<int16_t,4096> pcm{};uint64_t eventId=0,audio=0;json state;
 for(size_t at=start;at<data.size();at+=4096){size_t n=std::min<size_t>(4096,data.size()-at);if(na_push(owner.p,data.data()+at,n)!=0)throw std::runtime_error(na_snapshot(owner.p));
  size_t count=na_audio(owner.p,pcm.data(),pcm.size());for(size_t i=0;i<count;i++)le(wav,static_cast<uint16_t>(pcm[i]),2);audio+=count;
  state=json::parse(na_snapshot(owner.p));for(const auto& event:state["trace"]){auto id=event["id"].get<uint64_t>();if(id>eventId){if(id>eventId+1)throw std::runtime_error("Replay Tracer overflow");trace<<event.dump()<<'\n';eventId=id;}}
 }
 if(audio>UINT32_MAX/2-36)throw std::runtime_error("WAV length overflow");wavHeader(wav,uint32_t(audio*2));
 state.erase("spectrum");state.erase("constellation");state.erase("trace");state["replayPCMSamples"]=audio;state["leadingBytesSkipped"]=start;
 std::cout<<state.dump(2)<<'\n';return 0;
 }catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 2;}}
