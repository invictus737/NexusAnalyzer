#include "analyzer.h"
#include <json.hpp>
#include <dsp/multirate/polyphase_resampler.h>
#include <dsp/taps/low_pass.h>
#include <fstream>
#include <vector>
#include <iostream>
#include <stdexcept>
#include <cmath>
using nlohmann::json;
void check(bool yes,const char* msg){if(!yes)throw std::runtime_error(msg);}
uint32_t u32(const uint8_t* p){return uint32_t(p[0])|uint32_t(p[1])<<8|uint32_t(p[2])<<16|uint32_t(p[3])<<24;}
uint32_t crc(const uint8_t* p,size_t n){uint32_t c=~0u;for(size_t i=0;i<n;i++){c^=p[i];for(int j=0;j<8;j++)c=(c>>1)^((c&1)?0xedb88320u:0);}return ~c;}
void put(std::vector<uint8_t>& b,int at,uint32_t v){for(int j=0;j<4;j++)b[at+j]=uint8_t(v>>(j*8));}
std::vector<uint8_t> frame(uint32_t seq,uint64_t first){std::vector<uint8_t>b(40+256*4);memcpy(b.data(),"N2IQ",4);b[4]=1;b[5]=1;put(b,8,12);put(b,12,seq);put(b,16,uint32_t(first));put(b,20,uint32_t(first>>32));put(b,24,256);b[28]=2;b[30]=40;put(b,32,crc(b.data()+40,1024));put(b,36,crc(b.data(),36));return b;}
void transport(){
 check(!na_create(123,0,0,2048,10,1,0),"invalid rate accepted");
 void* h=na_create(250000,435050000,435000000,2048,10,1,0);check(h,"create failed");check(!na_create(250000,435050000,435000000,2048,10,1,0),"multiple owners accepted");
 auto b=frame(0,0);check(na_push(h,b.data(),17)==0,"fragment1");check(na_push(h,b.data()+17,b.size()-17)==0,"fragment2");
 check(json::parse(na_snapshot(h))["samples"]==256,"fragment sample loss");
 auto gap=frame(2,512);check(na_push(h,gap.data(),gap.size())<0,"gap accepted");check(json::parse(na_snapshot(h))["fault"]==true,"fault absent");na_destroy(h);
 h=na_create(250000,435050000,435000000,1024,5,1,0);b=frame(0,0);b.back()^=1;check(na_push(h,b.data(),b.size())<0,"bad CRC accepted");na_destroy(h);
 h=na_create(250000,435050000,435000000,1024,5,1,0);b=frame(0,0);check(na_push(h,b.data(),b.size())==0,"frame rejected");auto next=frame(1,256);put(next,8,13);put(next,36,crc(next.data(),36));check(na_push(h,next.data(),next.size())<0,"epoch accepted");na_destroy(h);
 std::cout<<"PASS transport fragments, CRC, gap, epoch, single ownership\n";
}
void adc(){void* h=na_create(250000,435000000,435000000,1024,10,1,0);check(h,"ADC test create");std::array<int16_t,1024> iq{};iq[0]=32767;check(na_push_iq(h,iq.data(),512)==0,"ADC test feed");auto j=json::parse(na_snapshot(h));check(j["adcRailSamples"]==1,"raw ADC near-rail count");check(j["peakDbfs"].get<double>()>-.01,"raw ADC peak lost after filtering");check(json::parse(na_snapshot(h))["peakDbfs"].is_null(),"stale ADC peak presented as fresh");na_destroy(h);std::cout<<"PASS raw ADC peak/near-rail diagnostics and stale-peak validity\n";}
void spectrum(){void* h=na_create(250000,435050000,435000000,2048,10,0,0);check(h,"tone create");std::vector<int16_t> iq(8192);uint64_t t=0;
 for(int block=0;block<20;block++){for(int i=0;i<4096;i++,t++){double a=2*3.141592653589793*25000*t/250000;iq[2*i]=int16_t(16000*cos(a));iq[2*i+1]=int16_t(16000*sin(a));}check(na_push_iq(h,iq.data(),4096)==0,"tone feed");}
 auto j=json::parse(na_snapshot(h));auto p=j["spectrum"].get<std::vector<double>>();int k=int(std::max_element(p.begin(),p.end())-p.begin());double hz=(k-1024)*250000./2048;check(abs(hz-25000)<125,"spectrum axis error");double power=0;for(double db:p)power+=pow(10,db/10);check(abs(10*log10(power)-20*log10(16000./32768))<.15,"dBFS normalization");check(j["merDb"].is_null(),"unsynced MER shown");na_destroy(h);std::cout<<"PASS spectrum FFT shift, tone frequency, dBFS normalization, metric validity\n";}
void fixture(const char* path,int fs,bool speech,bool viaWire=false,bool zeroIF=false,uint32_t filter=0){
 std::ifstream f(path,std::ios::binary);check(bool(f),"fixture absent");std::vector<uint8_t> wav((std::istreambuf_iterator<char>(f)),{});size_t at=12,offset=0,length=0;for(;at+8<=wav.size();){uint32_t n=u32(wav.data()+at+4);if(!memcmp(wav.data()+at,"data",4)){offset=at+8;length=n;break;}at+=8+n+(n&1);}check(offset&&offset+length<=wav.size(),"bad WAV");
 // Upstream fixture: stereo CS16 at 32 kS/s, carrier -3 kHz.
 int gcd=std::gcd(32000,fs),interp=fs/gcd,decim=32000/gcd;
 auto taps=dsp::taps::lowPass(12500,3000,32000.*interp);for(unsigned j=0;j<taps.size;j++)taps.taps[j]*=interp;
 dsp::multirate::PolyphaseResampler<dsp::complex_t> up;up.init(nullptr,interp,decim,taps);
 void* h=na_create(fs,zeroIF?438237500:438240500,438237500,2048,10,zeroIF?1:0,0);check(h,"fixture create");check(na_set_audio(h,1,0)==0,"audio config");check(na_set_audio_filter(h,filter,0)==0,"audio filter config");if(viaWire)check(na_expect_epoch(h,12)==0,"expected epoch rejected");
 std::array<dsp::complex_t,128> in;std::array<dsp::complex_t,4096> out;std::array<int16_t,8192> iq;std::array<int16_t,960> pcm;
 std::vector<int16_t> captured;
 std::array<int16_t,512> wireIQ{};size_t wireCount=0;uint64_t wireSample=0;uint32_t wireSequence=0;
 uint64_t audio=0,nonzero=0,locked=0,traces=0;bool cell=false,l3seen=false;uint64_t samples=0;uint32_t sequence=0;
 // Six seconds cover several synthetic TDMA multiframes and call PDUs.
 size_t ninput=std::min<size_t>(length/4,32000*8);
 for(size_t i=0;i<ninput;i+=in.size()){
  size_t n=std::min(in.size(),ninput-i);for(size_t j=0;j<n;j++){auto* b=wav.data()+offset+(i+j)*4;in[j]={int16_t(b[0]|b[1]<<8)/32768.f,int16_t(b[2]|b[3]<<8)/32768.f};}
  if(zeroIF)for(size_t j=0;j<n;j++){double a=2*3.141592653589793*3000*(i+j)/32000.;float re=in[j].re,im=in[j].im;in[j]={float(re*cos(a)-im*sin(a)),float(re*sin(a)+im*cos(a))};}
  int no=up.process(int(n),in.data(),out.data());for(int j=0;j<no;j++){iq[2*j]=int16_t(std::clamp(out[j].re,-.999f,.999f)*32768);iq[2*j+1]=int16_t(std::clamp(out[j].im,-.999f,.999f)*32768);}
  if(viaWire){for(int j=0;j<no;j++){wireIQ[wireCount*2]=iq[j*2];wireIQ[wireCount*2+1]=iq[j*2+1];if(++wireCount==256){auto packet=frame(wireSequence++,wireSample);for(int k=0;k<512;k++){packet[40+k*2]=uint8_t(wireIQ[k]);packet[41+k*2]=uint8_t(uint16_t(wireIQ[k])>>8);}put(packet,32,crc(packet.data()+40,1024));put(packet,36,crc(packet.data(),36));check(na_push(h,packet.data(),13)==0,"wire fragment1");check(na_push(h,packet.data()+13,packet.size()-13)==0,"wire fragment2");wireSample+=256;wireCount=0;}}}
  else check(na_push_iq(h,iq.data(),no)==0,"fixture feed failed");samples+=no;
  size_t np=na_audio(h,pcm.data(),pcm.size());audio+=np;captured.insert(captured.end(),pcm.begin(),pcm.begin()+np);for(size_t j=0;j<np;j++)if(pcm[j])nonzero++;
  if(i%(128*25)==0){auto j=json::parse(na_snapshot(h));if(j["locked"]==true)locked++;if(j["mcc"]==901&&j["mnc"]==9999)cell=true;traces=std::max(traces,j["traceCount"].get<uint64_t>());for(const auto& e:j["trace"])if(e["pdu"].get<std::string>().rfind("D-",0)==0)l3seen=true;}
 }
 auto j=json::parse(na_snapshot(h));std::cout<<"fixture "<<fs<<" samples="<<samples<<" locked="<<locked<<" crc="<<j["crcOK"]<<" traces="<<traces<<" PCM="<<audio<<" nonzero="<<nonzero<<" cell="<<cell<<"\n";
 check(j["berKnownBits"].get<uint32_t>()>0,"training bit denominator absent");
 if(!j["berWindowBits"].is_null()&&j["berWindowBits"].get<uint32_t>()){
  double expected=100.*j["berWindowErrors"].get<uint32_t>()/j["berWindowBits"].get<uint32_t>();
  check(std::abs(j["berRecentPct"].get<double>()-expected)<1e-10,"recent BER does not match error/bit counts");
 }
 std::array<int,8> angularBins{};
 for(const auto& point:j["constellation"]){double x=point[0],y=point[1];if(x*x+y*y>.05){int bin=int(std::llround(std::atan2(y,x)/(3.141592653589793/4)));angularBins[(bin+16)%8]++;}}
 for(int bin:angularBins)check(bin>=3,"constellation is missing a pi/4-DQPSK state");
 check(j["constellationView"]=="pi/4-DQPSK before symbol derotation","wrong constellation observation point");
 std::cout<<"PASS eight-state constellation (before pi/4 derotation)\n";
 uint64_t channelOK=0,channelBad=0;
 for(const auto& ch:j["crcChannels"]){channelOK+=ch["ok"].get<uint32_t>();channelBad+=ch["fail"].get<uint32_t>();}
 check(j["crcChannels"].size()==4&&channelOK==j["crcOK"]&&channelBad==j["crcFail"],"CRC totals do not match channel breakdown");
 auto compact=json::parse(na_view_snapshot(h,2));
 check(!compact.contains("spectrum")&&!compact["constellation"].empty(),"TETRA view mask");
 na_display(h,0);check(!json::parse(na_snapshot(h))["spectrumValid"].get<bool>(),"background retained a valid old FFT");
 check(locked>10,"TETRA never locked");check(cell,"synthetic cell not decoded");check(j["crcOK"].get<uint64_t>()>20,"CRC signaling absent");check(j["aachOK"].get<uint64_t>()>20,"AACH code validation absent");check(j["receivedBlocks"][0].get<uint64_t>()>0&&j["receivedBlocks"][3].get<uint64_t>()>0,"raw SYNC/AACH Tracer absent");check(traces>10,"Tracer absent");if(!strstr(path,"encrypted"))check(l3seen,"semantic L3 decode absent behind raw Tracer");if(strstr(path,"aach_errors")){check(j["aachBad"].get<unsigned>()>0&&j["aachCorrectedBits"].get<unsigned>()>0,"AACH corruption not exercised");}if(strstr(path,"slot2")){check(j["audioSelectedSlot"]==2,"allocated speech was not selected on TS2");check(j["audioFilterGroup"]==91,"TS2 test lost TG filter");}if(speech&&audio==0){auto dbg=j;dbg.erase("spectrum");dbg.erase("constellation");std::cerr<<"NO AUDIO "<<dbg.dump()<<"\n";}if(speech)check(audio>8000&&nonzero>0&&j["voiceCRCOK"].get<uint64_t>()>5,"clear speech PCM/CRC absent");else check(audio==0,"signaling invented PCM");
 if(speech){
  double energy=0,re=0,im=0;size_t first=std::min<size_t>(2400,captured.size()/2),n=captured.size()-first;
  for(size_t k=0;k<n;k++){double v=captured[first+k],a=2*3.141592653589793*1000*k/8000.;energy+=v*v;re+=v*cos(a);im+=v*sin(a);}
  double ratio=2*(re*re+im*im)/std::max(1.,n*energy);std::cout<<"audio 1kHz energy ratio="<<ratio<<"\n";check(ratio>.05,"decoded audio lost 1 kHz reference");
 }
 na_set_audio(h,0,1);check(na_audio(h,pcm.data(),pcm.size())==0,"mute did not drain audio");na_destroy(h);dsp::taps::free(taps);std::cout<<"PASS synthetic TETRA signaling, Tracer, audio policy, mute @ "<<fs<<"\n";
}
int main(int argc,char** argv){try{transport();adc();spectrum();check(argc>=4&&argc<=6,"fixture paths required");fixture(argv[1],250000,false);fixture(argv[1],500000,false);fixture(argv[2],250000,true);fixture(argv[2],500000,true);fixture(argv[3],250000,false);fixture(argv[2],250000,true,true);fixture(argv[2],250000,true,true,true);fixture(argv[2],500000,true,false,true);fixture(argv[2],250000,false,true,false,0xffffff);if(argc>=5){fixture(argv[4],250000,true,true,true,91);fixture(argv[4],500000,true,true,true,91);}if(argc==6)fixture(argv[5],250000,true,true,true,91);}catch(const std::exception& e){std::cerr<<"FAIL "<<e.what()<<"\n";return 1;}}
