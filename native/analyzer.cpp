// SPDX-License-Identifier: AGPL-3.0-or-later
#include "analyzer.h"
#include "audio_route.h"
#include "slot_activity.h"
#include "dsp/pi4dqpsk.h"
#include "dsp/dqpsk_sym_extr.h"
#include <dsp/multirate/polyphase_resampler.h>
#include <dsp/taps/low_pass.h>
#include "tx_analysis_math.h"
#include <json.hpp>
#include <array>
#include <atomic>
#include <mutex>
#include <numeric>
#include <memory>
#include <stdexcept>
extern "C" {
#include "tetra_common.h"
#include "tetra_l3.h"
#include "c-code/source.h"
#include "tetra_upper_mac.h"
#include "phy/tetra_burst_sync.h"
#include "phy/tetra_burst.h"
#include "lower_mac/tetra_rm3014.h"
void nexus_decoder_reset(void);
void cleanup_fragslot(struct fragslot*);
}
void logDebugMessage(const char*) {}
namespace {
std::atomic<bool> owned{false};
uint32_t u32(const uint8_t* p){return uint32_t(p[0])|uint32_t(p[1])<<8|uint32_t(p[2])<<16|uint32_t(p[3])<<24;}
uint16_t u16(const uint8_t* p){return uint16_t(p[0])|uint16_t(p[1])<<8;}
constexpr std::array<uint32_t,256> crcTable(){
 std::array<uint32_t,256> table{};
 for(unsigned i=0;i<table.size();i++){
  uint32_t v=i;
  for(unsigned bit=0;bit<8;bit++)v=(v>>1)^((v&1)?0xedb88320u:0);
  table[i]=v;
 }
 return table;
}
constexpr auto ieeeCrc32=crcTable();
uint32_t crc(const uint8_t* p,size_t n){
 uint32_t v=~0u;for(size_t i=0;i<n;i++)v=(v>>8)^ieeeCrc32[(v^p[i])&255];
 return ~v;
}
struct Analyzer {
 std::mutex mutex;
 int rate,fftSize,fps;double center,channel;bool dcRemove,invert;
 dsp::demod::PI4DQPSK demod;
 dsp::DQPSKSymbolExtractor extractor;
 dsp::multirate::PolyphaseResampler<dsp::complex_t> resampler;
 dsp::tap<float> rtaps{};
 tetra_mac_state mac{};tetra_rx_state rx{};tetra_display_state display{};
 std::array<fragslot,FRAGSLOT_NR_SLOTS> fragments{};
 std::array<dsp::complex_t,4096> input{},resampled{},symbols{};
 std::array<uint8_t,8192> bits{};std::array<uint8_t,4096> dibits{};
 std::vector<uint8_t> pending;
 std::vector<std::complex<float>> spectrumRing;
 std::vector<double> spectrum,channelWeights;
 std::vector<float> window;
 std::vector<std::complex<float>> fftWork;
 double fftNorm=0,channelPower=0;
 bool displayEnabled=true;
 uint64_t crcWindowStart=0;
 std::array<uint32_t,4> previousOK{},previousBad{},windowOK{},windowBad{};
 size_t spectrumPos=0;uint64_t total=0,sinceFFT=0,packets=0,errors=0,adcRailSamples=0;double adcPeak=0;
 uint64_t berWindowStart=0;uint32_t berPreviousBits=0,berPreviousErrors=0,berWindowBits=0,berWindowErrors=0;bool berWindowReady=false;
 bool framed=false,fault=false,epochExpected=false,spectrumReady=false;uint32_t configuredEpoch=0;uint32_t epoch=0,nextSequence=0;uint64_t nextSample=0;
 std::complex<double> oscillator{1,0},rotation,dc{};
 std::string json,lastError;
 struct TraceEvent{uint64_t id,sample;int tn,encrypted,call;uint32_t address,party;char pdu[32],text[320];};
 std::array<TraceEvent,256> trace{};uint64_t traceCount=0;
 std::array<int16_t,4096> audio{};size_t audioRead=0,audioCount=0;uint64_t audioDropped=0,audioProduced=0;
 bool audioEnabled=true,audioHasRecent=false;int requestedSlot=0,selectedAudioSlot=0;uint32_t filterGroup=0,filterId=0;uint64_t lastVoiceCandidate=0,lastAudioSample=0;
 AudioRoute routing;SlotActivity activity;
 std::array<uint64_t,4> voiceCandidates{},voiceEligible{};std::array<uint64_t,6> receivedBlocks{};uint64_t routeResets=0;
 void resetCodec(){audioRead=audioCount=0;Init_Decod_Tetra();memset(mac.voice_reordered,0,sizeof(mac.voice_reordered));mac.codec_first_pass=true;}
 void resetSelection(){audioHasRecent=false;selectedAudioSlot=0;lastVoiceCandidate=0;resetCodec();}
 void event(const char* pdu,const char* text,int tn,int encrypted,uint32_t address,uint32_t party,int call){
  auto& e=trace[traceCount%trace.size()];e={};e.id=++traceCount;e.sample=total;e.tn=tn;e.encrypted=encrypted;e.address=address;e.party=party;e.call=call;
  snprintf(e.pdu,sizeof(e.pdu),"%s",pdu);snprintf(e.text,sizeof(e.text),"%s",text);
 }
 static void block(void* ctx,int type,int tn,int fn,const uint8_t* bits,int len){
  auto& a=*static_cast<Analyzer*>(ctx);if(type<0||type>=6||tn<1||tn>4||len<2||len>432)return;a.receivedBlocks[type]++;
  char hex[109]={};for(int i=0;i<len;i+=4){unsigned nibble=0;for(int b=0;b<4;b++)nibble=nibble*2+(i+b<len?(bits[i+b]&1):0);hex[i/4]="0123456789ABCDEF"[nibble];}
  char text[256];const char* pdu="MAC-RAW";
  if(type==TPSAP_T_SB1){pdu="MAC-SYNC";snprintf(text,sizeof(text),"BSCH · FN %d · %d bits · %s",fn,len,hex);}
  else if(type==TPSAP_T_BBK){pdu="MAC-ACCESS";unsigned hdr=0,dl=0,ul=0;for(int i=0;i<2;i++)hdr=hdr*2+bits[i];for(int i=2;i<8;i++)dl=dl*2+bits[i];for(int i=8;i<14;i++)ul=ul*2+bits[i];snprintf(text,sizeof(text),"AACH · FN %d · header %u · field1 %u · field2 %u · %s",fn,hdr,dl,ul,hex);}
  else{unsigned mt=bits[0]*2+bits[1];pdu=mt==0?"MAC-RESOURCE-RAW":mt==1?"MAC-FRAG-END-RAW":mt==2?"MAC-BROADCAST":"MAC-SUPPLEMENTARY";snprintf(text,sizeof(text),"CRC-valid · FN %d · %d bits · %s",fn,len,hex);}
  a.event(pdu,text,tn,-1,0,0,-1);
 }
 static void l3(void* ctx,const tetra_l3_event* ev){auto& a=*static_cast<Analyzer*>(ctx);
  auto old=a.selectedAudioSlot?a.routing.slots[a.selectedAudioSlot-1]:AudioRoute::Slot{};
  if(!strstr(ev->text,"(truncated)"))a.routing.control(ev->tn,ev->addr_ssi,ev->call_id,ev->comm_type,ev->party_ssi,ev->encrypted_call,ev->type==TETRA_L3_CALL_RELEASE,ev->type==TETRA_L3_TX_CEASED,ev->type==TETRA_L3_TX_GRANTED);
  if(a.selectedAudioSlot){const auto& now=a.routing.slots[a.selectedAudioSlot-1];if(now.source!=old.source||now.call!=old.call||now.address!=old.address||!a.routing.permits(a.selectedAudioSlot,a.filterGroup,a.filterId))a.resetSelection();}
  a.event(ev->pdu,ev->text,ev->tn,ev->encrypted_call,ev->addr_ssi,ev->party_ssi,ev->call_id);
 }
 static void address(void* ctx,uint8_t type,uint32_t ssi,uint8_t usage,uint16_t label,uint8_t tn,uint8_t encryption,uint8_t alloc,uint32_t allocationHz){auto& a=*static_cast<Analyzer*>(ctx);
  char text[160];snprintf(text,sizeof(text),"MAC address type %u · usage %u · label %u · allocation 0x%02x",type,usage,label,alloc);
  a.event("MAC-RESOURCE",text,tn,encryption?1:0,ssi,0,-1);
  auto old=a.selectedAudioSlot?a.routing.slots[a.selectedAudioSlot-1]:AudioRoute::Slot{};
  a.routing.resource(tn,ssi,usage,label,encryption,(alloc&16)&&(!allocationHz||std::abs(double(allocationHz)-a.channel)>2500)?uint8_t(16):alloc,allocationHz);
  if(a.selectedAudioSlot){const auto& now=a.routing.slots[a.selectedAudioSlot-1];if(now.address!=old.address||now.call!=old.call||!a.routing.permits(a.selectedAudioSlot,a.filterGroup,a.filterId))a.resetSelection();}
 }
 static int allowed(void* ctx,int tn){auto& a=*static_cast<Analyzer*>(ctx);
  if(tn<1||tn>4)return 0;a.voiceCandidates[tn-1]++;
  if(!a.audioEnabled||a.rx.state!=RX_S_LOCKED||!a.routing.permits(tn,a.filterGroup,a.filterId))return 0;
  a.voiceEligible[tn-1]++;if(a.requestedSlot&&tn!=a.requestedSlot)return 0;
  bool oldValid=a.selectedAudioSlot&&a.routing.permits(a.selectedAudioSlot,a.filterGroup,a.filterId);
  if(!a.selectedAudioSlot||!oldValid||a.total-a.lastVoiceCandidate>uint64_t(a.rate)){
   if(a.selectedAudioSlot!=tn){a.resetCodec();a.selectedAudioSlot=tn;}
  }
  if(tn!=a.selectedAudioSlot)return 0;a.lastVoiceCandidate=a.total;return 1;
 }
 static void voice(void* ctx,int count,int16_t* pcm){auto& a=*static_cast<Analyzer*>(ctx);if(!a.audioEnabled)return;
  for(int j=0;j<count;j++){if(a.audioCount==a.audio.size()){a.audioRead=(a.audioRead+1)%a.audio.size();a.audioCount--;a.audioDropped++;}a.audio[(a.audioRead+a.audioCount)%a.audio.size()]=pcm[j];a.audioCount++;}a.audioProduced+=count;if(count){a.lastAudioSample=a.total;a.audioHasRecent=true;const auto& route=a.routing.slots[std::max(1,a.selectedAudioSlot)-1];char message[128];snprintf(message,sizeof(message),"TCH/S · %d PCM samples · GSSI %u · talker %u",count,route.group,route.source);a.event("TCH-SPEECH",message,a.selectedAudioSlot,0,route.address,route.source,route.call);}
 }

 Analyzer(int fs,double c,double ch,int n,int f,bool d,bool i):rate(fs),fftSize(n),fps(f),center(c),channel(ch),dcRemove(d),invert(i){
  if((fs!=72000&&fs!=250000&&fs!=500000)||!std::isfinite(c)||!std::isfinite(ch)||std::abs(ch-c)>fs/2.0-15000||n<512||n>4096||(n&(n-1))||f<1||f>20)throw std::invalid_argument("invalid configuration");
  routing.localCarrier=ch>=0&&ch<=4294967295.0?uint32_t(std::llround(ch)):0;
  window.resize(n);fftWork.resize(n);channelWeights.resize(n);
  double sumSquares=0;
  for(int k=0;k<n;k++){
   double t=2*TxMath::PI*k/(n-1);
   window[k]=float(.35875-.48829*cos(t)+.14128*cos(2*t)-.01168*cos(3*t));
   sumSquares+=double(window[k])*window[k];
   channelWeights[k]=TxMath::rcWeight((k-n/2)*double(fs)/n-(ch-c));
  }
  fftNorm=1./(n*sumSquares);
  spectrumRing.assign(n,{});spectrum.assign(n,-200);pending.reserve(65536);
  double angle=-2*TxMath::PI*(ch-c)/fs;rotation=std::polar(1.,angle);
  double bw=.025,damp=sqrt(2.)/2,den=1+2*damp*bw+bw*bw;
  demod.init(nullptr,18000,72000,65,.35,.05,.04,.02,4*bw*bw/den,4*damp*bw/den,.05);
  extractor.init(nullptr);
  int g=std::gcd(fs,72000),interp=72000/g,decim=fs/g;
  rtaps=dsp::taps::lowPass(12500,5000,fs*double(interp));
  for(unsigned j=0;j<rtaps.size;j++)rtaps.taps[j]*=interp;
  resampler.init(nullptr,interp,decim,rtaps);
  mac.t_display_st=&display;mac.fragslots=fragments.data();tetra_mac_state_init(&mac);
  rx.burst_cb_priv=&mac;tetra_rm3014_init();nexus_decoder_reset();Init_Decod_Tetra();
  mac.put_voice_data=voice;mac.put_voice_data_ctx=this;mac.listen_mask=15;
  mac.l3_cb=l3;mac.l3_cb_ctx=this;mac.addr_cb=address;mac.addr_cb_ctx=this;
  mac.block_cb=block;mac.block_cb_ctx=this;
  mac.voice_allowed=allowed;mac.voice_allowed_ctx=this;
 }
 ~Analyzer(){for(auto& f:fragments)cleanup_fragslot(&f);dsp::taps::free(rtaps);}
 int fail(const char* s){fault=true;lastError=s;errors++;return -1;}
 int feed(const int16_t* iq,size_t count){
  if(fault)return -1;
  for(size_t start=0;start<count;start+=4096){
   size_t n=std::min<size_t>(4096,count-start);
   for(size_t j=0;j<n;j++){
    std::complex<double> x(iq[2*(start+j)]/32768.,iq[2*(start+j)+1]/32768.);
    adcPeak=std::max(adcPeak,std::max(std::abs(x.real()),std::abs(x.imag())));if(std::abs(int(iq[2*(start+j)]))>=32760||std::abs(int(iq[2*(start+j)+1]))>=32760)adcRailSamples++;
    if(invert)x=std::conj(x);
    if(dcRemove){dc+=.00001*(x-dc);x-=dc;}
    spectrumRing[spectrumPos]=std::complex<float>(x);spectrumPos=(spectrumPos+1)&(fftSize-1);
    x*=oscillator;oscillator*=rotation;
    input[j]={float(x.real()),float(x.imag())};
   }
   oscillator/=std::max(1e-30,std::abs(oscillator));
   int nr=resampler.process(int(n),input.data(),resampled.data());
   int ns=demod.process(nr,resampled.data(),symbols.data());
   int nb=extractor.process(ns,symbols.data(),dibits.data());
   for(int j=0;j<nb;j++){bits[2*j]=dibits[j]>>1&1;bits[2*j+1]=dibits[j]&1;}
   for(int j=0;j<2*nb;j+=510)tetra_burst_sync_in(&rx,bits.data()+j,std::min(510,2*nb-j));
   demod.setTracking(rx.state==RX_S_LOCKED);
   if(rx.state!=RX_S_LOCKED){activity.clear();display.dl_usage_seen=0;routeResets++;routing.reset();audioHasRecent=false;selectedAudioSlot=0;audioRead=audioCount=0;}
   total+=n;sinceFFT+=n;for(int slot=0;slot<4;slot++)activity.update(slot,display.dl_usage_updates[slot],(display.dl_usage_seen&(1u<<slot))!=0,total);
   if(rx.state!=RX_S_LOCKED){berWindowReady=false;berWindowStart=total;berPreviousBits=rx.stat_known_bits;berPreviousErrors=rx.stat_known_err;}
   else if(total-berWindowStart>=uint64_t(rate)){
    berWindowBits=uint32_t(rx.stat_known_bits-berPreviousBits);berWindowErrors=uint32_t(rx.stat_known_err-berPreviousErrors);
    berWindowReady=true;berWindowStart=total;berPreviousBits=rx.stat_known_bits;berPreviousErrors=rx.stat_known_err;
   }
   if(total-crcWindowStart>=uint64_t(rate)){
    for(int k=0;k<4;k++){
     windowOK[k]=display.crc_ok[k]-previousOK[k];previousOK[k]=display.crc_ok[k];
     windowBad[k]=display.crc_fail[k]-previousBad[k];previousBad[k]=display.crc_fail[k];
    }
    crcWindowStart=total;
   }
   if(displayEnabled&&sinceFFT>=uint64_t(rate/fps)&&total>=uint64_t(fftSize)){
    sinceFFT=0;spectrumReady=true;
    for(int j=0;j<fftSize;j++)fftWork[j]=spectrumRing[(spectrumPos+j)&(fftSize-1)]*window[j];
    TxMath::fft(fftWork);
    channelPower=0;
    for(int k=0;k<fftSize;k++){
     double power=double(std::norm(fftWork[(k+fftSize/2)&(fftSize-1)]))*fftNorm;
     channelPower+=power*channelWeights[k];
     spectrum[k]=10*log10(std::max(power,1e-20));
    }
   }
  }
  return 0;
 }
 int push(const uint8_t* p,size_t n){
  if(fault)return -1;
  if(n==0)return 0;
  if(n>16384||pending.size()+n>65536)return fail("USB stream buffer overflow");
  pending.insert(pending.end(),p,p+n);
  size_t used=0;
  while(pending.size()-used>=40){
   const uint8_t* b=pending.data()+used;
   if(memcmp(b,"N2IQ",4)||b[4]!=1||b[5]!=1||u16(b+6)&~3||u16(b+28)!=2||u16(b+30)!=40||crc(b,36)!=u32(b+36))return fail("Invalid N2IQ header/CRC");
   uint32_t ns=u32(b+24);if(ns==0||ns>256)return fail("Invalid N2IQ sample count");
   size_t length=40+4*ns;if(pending.size()-used<length)break;
   if(crc(b+40,4*ns)!=u32(b+32))return fail("N2IQ payload CRC failed");
   uint32_t ep=u32(b+8),seq=u32(b+12);uint64_t first=uint64_t(u32(b+16))|uint64_t(u32(b+20))<<32;
   if(first>UINT64_MAX-ns)return fail("N2IQ sample index overflow");
   if(epochExpected&&ep!=configuredEpoch)return fail("Unexpected configured N2IQ epoch");
   if(framed&&(ep!=epoch||seq!=nextSequence||first!=nextSample)){
    char detail[256];snprintf(detail,sizeof(detail),"N2IQ discontinuity: epoch %u/%u, seq %u/%u, sample %llu/%llu (actual/expected)",ep,epoch,seq,nextSequence,(unsigned long long)first,(unsigned long long)nextSample);return fail(detail);
   }
   framed=true;epoch=ep;nextSequence=seq+1;nextSample=first+ns;
   std::array<int16_t,512> iq;for(unsigned j=0;j<ns*2;j++)iq[j]=int16_t(u16(b+40+j*2));
   feed(iq.data(),ns);packets++;used+=length;
  }
  pending.erase(pending.begin(),pending.begin()+used);return 0;
 }
 const char* snapshot(int views=3){
  using nlohmann::json;bool lock=rx.state==RX_S_LOCKED&&!fault;
  uint64_t ok=0,bad=0;for(int i=0;i<4;i++){ok+=display.crc_ok[i];bad+=display.crc_fail[i];}

  json j={{"channelPowerDbfs",10*log10(std::max(channelPower,1e-20))},{"sampleRate",rate},{"centerHz",center},{"channelHz",channel},{"samples",total},{"packets",packets},{"errors",errors},{"fault",fault},{"error",lastError},{"locked",lock},{"bursts",rx.stat_bursts},{"levelDbfs",demod.getLevelDbfs()},{"peakDbfs",adcPeak>0?json(20*log10(adcPeak)):json(nullptr)},{"channelPeakDbfs",demod.getPeakDbfs()},{"adcRailSamples",adcRailSamples},{"crcOK",ok},{"crcFail",bad},{"fftSize",fftSize},{"spectrumUnit","dBFS/bin"},{"calibrated",false}};
  if(views&1)j["spectrum"]=spectrum;
  for(int k=0;k<4;k++)j["crcChannels"].push_back({{"ok",display.crc_ok[k]},{"fail",display.crc_fail[k]},
      {"recentOK",windowOK[k]},{"recentFail",windowBad[k]}});
  std::array<dsp::complex_t,256> points;
  int pointCount=(views&2)?demod.copyConstellation(points.data(),int(points.size())):0;
  j["constellation"]=json::array();
  for(int i=0;i<pointCount;i++)j["constellation"].push_back({points[i].re,points[i].im});
  j["constellationView"]="pi/4-DQPSK before symbol derotation";
  j["merDb"]=lock?json(extractor.getMerDb()):json(nullptr);j["evmPct"]=lock?json(extractor.getEvmPct()):json(nullptr);
  j["carrierOffsetHz"]=lock?json(demod.getCarrierOffsetHz()):json(nullptr);
  j["symbolPpm"]=lock?json(demod.getSymbolRatePpm()):json(nullptr);
  j["berPct"]=lock&&rx.stat_known_bits?json(100.*rx.stat_known_err/rx.stat_known_bits):json(nullptr);
  j["berKnownBits"]=rx.stat_known_bits;j["berKnownErrors"]=rx.stat_known_err;
  j["berWindowBits"]=lock&&berWindowReady?json(berWindowBits):json(nullptr);
  j["berWindowErrors"]=lock&&berWindowReady?json(berWindowErrors):json(nullptr);
  j["berRecentPct"]=lock&&berWindowReady&&berWindowBits?json(100.*berWindowErrors/berWindowBits):json(nullptr);
  j["mcc"]=lock&&display.crc_ok[0]?json(display.mcc):json(nullptr);j["mnc"]=lock&&display.crc_ok[0]?json(display.mnc):json(nullptr);
  j["cc"]=lock&&display.crc_ok[0]?json(display.cc):json(nullptr);j["la"]=lock&&display.sysinfo_valid?json(display.la):json(nullptr);
  j["encrypted"]=lock?json(display.air_encryption):json(nullptr);
  j["slots"]=json::array();for(int i=0;i<4;i++)j["slots"].push_back(display.timeslot_content[i]);
  j["spectrumValid"]=spectrumReady;if(!spectrumReady)j["channelPowerDbfs"]=nullptr;
  j["aachOK"]=display.aach_ok;j["aachBad"]=display.aach_bad;j["aachCorrectedBits"]=display.aach_corrected;j["slotUsage"]=json::array();for(int slot=0;slot<4;slot++){int usage=activity.value(slot,display.last_dl_usage[slot],lock,total,rate);j["slotUsage"].push_back(usage>=0?json(usage):json(nullptr));}j["receivedBlocks"]=receivedBlocks;j["downlinkUsage"]=json::array();for(int slot=0;slot<4;slot++){json row=json::array();for(int usage=0;usage<4;usage++)row.push_back(display.dl_use_cnt[slot][usage]);j["downlinkUsage"].push_back(row);}
  j["cellDownlinkHz"]=display.sysinfo_valid?json(display.dl_freq):json(nullptr);j["cellUplinkHz"]=display.sysinfo_valid?json(display.ul_freq):json(nullptr);
  j["voiceCandidates"]=voiceCandidates;j["voiceEligible"]=voiceEligible;j["routeResets"]=routeResets;j["syncLosses"]=rx.stat_sync_lost;
  j["audioSelectedSlot"]=selectedAudioSlot;j["audioRecent"]=audioHasRecent&&audioProduced&&total-lastAudioSample<uint64_t(rate);j["audioEnabled"]=audioEnabled;j["audioFilterGroup"]=filterGroup;j["audioFilterId"]=filterId;
  j["calls"]=json::array();for(int i=0;i<4;i++){const auto& c=routing.slots[i];j["calls"].push_back({{"slot",i+1},{"address",c.address},{"group",c.group},{"source",c.source},{"callId",c.call},{"commType",c.comm},{"privacy",c.privacy},{"e2e",c.e2e}});}
  j["knownCalls"]=json::array();for(const auto& c:routing.calls)if(c.id>=0)j["knownCalls"].push_back({{"address",c.address},{"group",c.group},{"source",c.source},{"callId",c.id},{"commType",c.comm},{"e2e",c.e2e},{"carrierHz",c.carrier},{"active",c.active}});
  j["audioSamples"]=audioProduced;j["audioDropped"]=audioDropped;j["voiceCRCOK"]=mac.voice_bursts_ok;j["voiceCRCFail"]=mac.voice_bursts_bad;
  j["traceCount"]=traceCount;j["trace"]=json::array();
  uint64_t first=traceCount>64?traceCount-64:0;
  for(uint64_t i=first;i<traceCount;i++){const auto& e=trace[i%trace.size()];j["trace"].push_back({{"id",e.id},{"sample",e.sample},{"seconds",e.sample/double(rate)},{"tn",e.tn},{"pdu",e.pdu},{"text",e.text},{"encrypted",e.encrypted},{"address",e.address},{"party",e.party},{"call",e.call}});}
  adcPeak=0;this->json=j.dump(-1,' ',false,json::error_handler_t::replace);return this->json.c_str();
 }
};
}
extern "C" void* na_create(int r,double c,double ch,int n,int fps,int dc,int inv){bool expected=false;if(!owned.compare_exchange_strong(expected,true))return nullptr;try{return new Analyzer(r,c,ch,n,fps,dc,inv);}catch(...){owned=false;return nullptr;}}
extern "C" void na_destroy(void* p){if(p){delete static_cast<Analyzer*>(p);owned=false;}}
extern "C" int na_push(void* p,const uint8_t* b,size_t n){if(!p||(!b&&n))return -1;try{auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);return a.push(b,n);}catch(...){return -1;}}
extern "C" int na_push_iq(void* p,const int16_t* iq,size_t n){if(!p||!iq||n>4096)return -1;try{auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);return a.feed(iq,n);}catch(...){return -1;}}
extern "C" void na_rx_counters(void* p,uint64_t counters[6]){
 auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);
 counters[0]=a.total;counters[1]=a.packets;counters[2]=a.errors;
 counters[3]=a.rx.state==RX_S_LOCKED&&!a.fault;counters[4]=a.rx.stat_sync_lost;
 counters[5]=a.audioProduced;
}
extern "C" void na_display(void* p,int enabled){
 if(!p)return;
 auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);
 a.displayEnabled=enabled!=0;if(!enabled)a.spectrumReady=false;
}
extern "C" const char* na_snapshot(void* p){return na_view_snapshot(p,3);}
extern "C" const char* na_view_snapshot(void* p,int views){if(!p)return "{}";try{auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);return a.snapshot(views);}catch(...){return "{}";}}

extern "C" int na_set_audio(void* p,int enabled,int slot){if(!p||slot<0||slot>4)return -1;auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);if(a.audioEnabled==(enabled!=0)&&a.requestedSlot==slot)return 0;a.audioEnabled=enabled!=0;a.requestedSlot=slot;a.mac.listen_mask=slot?1<<(slot-1):15;a.resetSelection();return 0;}
extern "C" int na_set_audio_filter(void* p,uint32_t group,uint32_t id){if(!p||group>0xffffff||id>0xffffff)return -1;auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);if(a.filterGroup==group&&a.filterId==id)return 0;a.filterGroup=group;a.filterId=id;a.resetSelection();return 0;}
extern "C" size_t na_audio(void* p,int16_t* pcm,size_t n){if(!p||!pcm||n>4096)return 0;auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);size_t count=std::min(n,a.audioCount);for(size_t i=0;i<count;i++)pcm[i]=a.audio[(a.audioRead+i)%a.audio.size()];a.audioRead=(a.audioRead+count)%a.audio.size();a.audioCount-=count;return count;}

extern "C" int na_expect_epoch(void* p,uint32_t epoch){if(!p)return -1;auto& a=*static_cast<Analyzer*>(p);std::lock_guard<std::mutex> g(a.mutex);if(a.total||a.framed)return -1;a.epochExpected=true;a.configuredEpoch=epoch;return 0;}
