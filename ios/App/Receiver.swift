// SPDX-License-Identifier: AGPL-3.0-or-later
import Foundation
import NexusUSBNetwork

private struct AnalyzerError: LocalizedError {let message:String;var errorDescription:String?{message}}
private extension Data {
 func u32(_ i:Int)->UInt32 {self.withUnsafeBytes{p in let b=p.bindMemory(to:UInt8.self);return UInt32(b[i])|UInt32(b[i+1])<<8|UInt32(b[i+2])<<16|UInt32(b[i+3])<<24}}
}
final class Receiver {
 private let owner=DispatchQueue(label:"org.nexusanalyzer.iphone.owner",qos:.userInitiated)
 private let lock=NSLock()
 private var audioOutput:AudioOutput?
 private var audioMuted=false
 private var pcm=[Int16](repeating:0,count:960)
 private var core:UnsafeMutableRawPointer?
 private var link:USBNetworkSession?
 private var token:UInt64=0
 private var cancelled=true
 private var running=false
 private var cached="{\"state\":\"Stopped · connect NexusSDR USB Ethernet\",\"running\":false}"
 private var lastSnapshot=DispatchTime.now().uptimeNanoseconds
 private var watchdog:DispatchSourceTimer?
 private var lastIQ=DispatchTime.now().uptimeNanoseconds
 var snapshot:String {lock.lock();defer{lock.unlock()};return cached}
 private func status(_ text:String,active:Bool=false){
  let data=try? JSONSerialization.data(withJSONObject:["state":text,"running":active]);lock.lock();cached=data.flatMap{String(data:$0,encoding:.utf8)} ?? "{}";lock.unlock()
 }
 func start(_ config:[String:Any]) {
  owner.async {[self] in
   guard link == nil else{return}
   lock.lock();token &+= 1;let generation=token;cancelled=false;lock.unlock()
   status("Connecting to NexusSDR USB Ethernet…",active:true)
   do {
    func number(_ key:String,_ fallback:Double)->Double{(config[key] as? NSNumber)?.doubleValue ?? fallback}
    let frequency=number("frequency",435),gain=number("gain",36),ppm=number("ppm",0)
    let rate=Int(number("rate",250000)),fft=Int(number("fft",2048)),fps=Int(number("fps",10))
    guard frequency.isFinite,(400.1...509.9).contains(frequency),gain.isFinite,(0...78).contains(gain),ppm.isFinite,abs(ppm)<=100,[250000,500000].contains(rate),[1024,2048,4096].contains(fft),[5,10,15].contains(fps) else{throw AnalyzerError(message:"Invalid RF settings")}
    let channel=frequency*1e6,center=channel,lo=center*(1+ppm/1e6)
    let session=try USBNetworkSession(address:"192.168.7.1");link=session
    let ready=DispatchSemaphore(value:0)
    session.onState={if $0{ready.signal()}}
    session.onFailure={[weak self] error in ready.signal();self?.fail(error.localizedDescription,generation:generation)}
    session.onIQData={[weak self] data in self?.consume(data,generation:generation,gain:gain,ppm:ppm,fps:fps)}
    session.onRejectedDatagram={[weak self] in self?.fail("Invalid USB Ethernet datagram",generation:generation)}
    session.open()
    guard ready.wait(timeout:.now()+16) == .success else{throw AnalyzerError(message:"NexusSDR USB Ethernet is not responding")}
    try check(generation)
    let caps=try command(1,bytes:64)
    guard caps.u32(0)==0x5043324e,caps[4]==1,caps[5]==0,caps[6]==64,caps[7]==0,caps.u32(12)==32000000,caps.u32(8)&16 != 0,caps.u32(16)&(rate==250000 ? 1:2) != 0,caps.u32(20)&1 != 0,caps.u32(28)==40 else{throw AnalyzerError(message:"Incompatible NexusSDR capabilities")}
    var cf=Data();for v:UInt32 in [0x4643324e,0x00200001,32000000,UInt32(rate),2,256,0,0]{var x=v.littleEndian;withUnsafeBytes(of:&x){cf.append(contentsOf:$0)}}
    _=try command(4)
    _=try command(2,payload:cf) // CONFIG claims the UDP owner before SPI writes.
    try spi(0x00,1)
    let version=try read(0x07);guard version != 0 && version != 255 else{throw AnalyzerError(message:"SX1255 is not responding")}
    let word=UInt32((lo*1048576/32000000).rounded())
    for j in 0..<3{try spi(UInt8(1+j),UInt8(truncatingIfNeeded:word>>UInt32(16-8*j)))}
    let actual=UInt32(try read(1))<<16|UInt32(try read(2))<<8|UInt32(try read(3))
    guard actual==word else{throw AnalyzerError(message:"Invalid LO readback")}
    let lna=[48.0,42,36,24,12,0];var best=(error:Double.infinity,lna:0,pga:0)
    for a in 0..<6{for b in 0...15{let e=abs(lna[a]+Double(b)*2-gain);if e<best.error{best=(e,a+1,b)}}}
    let impedance=try read(0x0c)&1;try verified(0x0c,UInt8(best.lna<<5|best.pga<<1)|impedance)
    let filter=try read(0x0d);try verified(0x0d,(filter & ~0x1c)|(6<<2))
    try verified(0,3) // RX enabled; PA and TX stay disabled.
    var locked=false
    for _ in 0..<50 {if try read(0x11)&2 != 0{locked=true;break};Thread.sleep(forTimeInterval:0.002)}
    guard locked else{throw AnalyzerError(message:"RX PLL did not lock")}
    // CONFIG above resets SX1255. Do not issue another CONFIG after RF setup.
    try check(generation)
    let configured=try command(1,bytes:64)
    guard let created=na_create(Int32(rate),center,channel,Int32(fft),Int32(fps),(config["dc"] as? Bool ?? true) ? 1:0,(config["invert"] as? Bool ?? false) ? 1:0) else{throw AnalyzerError(message:"The TETRA core could not start")}
    guard configured.u32(0)==0x5043324e,configured.u32(36)==UInt32(rate),na_expect_epoch(created,configured.u32(40))==0 else{na_destroy(created);throw AnalyzerError(message:"Invalid configured epoch or sample rate")}
    let enabled=config["audio"] as? Bool ?? true,slot=(config["slot"] as? NSNumber)?.intValue ?? 0
    guard na_set_audio(created,enabled ? 1:0,Int32(slot))==0 else{na_destroy(created);throw AnalyzerError(message:"Invalid audio timeslot")}
    let group=(config["talkgroup"] as? NSNumber)?.int64Value ?? 0,id=(config["listenId"] as? NSNumber)?.int64Value ?? 0
    guard (0...0xffffff).contains(group),(0...0xffffff).contains(id),na_set_audio_filter(created,UInt32(group),UInt32(id))==0 else{na_destroy(created);throw AnalyzerError(message:"Invalid audio selection")}
    var output:AudioOutput?=AudioOutput();let muted=config["muted"] as? Bool ?? false
    do{try output?.start();output?.setMuted(muted || !enabled)}catch{output?.stop();output=nil} // Output failure must not stop RF analysis.
    lock.lock();audioOutput=output;audioMuted=muted;core=created;running=true;lastIQ=DispatchTime.now().uptimeNanoseconds;lock.unlock()
    _=try command(3)
    try check(generation)
    let timer=DispatchSource.makeTimerSource(queue:owner)
    timer.schedule(deadline:.now()+1,repeating:1)
    timer.setEventHandler{[weak self] in self?.checkStatus(generation)};watchdog=timer;timer.resume()
   }catch{status(error.localizedDescription);cleanup()}
  }
 }
 func updateAudio(_ config:[String:Any]){
  owner.async{[self] in
   let enabled=config["audio"] as? Bool ?? true,muted=config["muted"] as? Bool ?? false,slot=(config["slot"] as? NSNumber)?.intValue ?? 0
   let group=(config["talkgroup"] as? NSNumber)?.int64Value ?? 0,id=(config["listenId"] as? NSNumber)?.int64Value ?? 0
   guard (0...4).contains(slot),(0...0xffffff).contains(group),(0...0xffffff).contains(id) else{return}
   lock.lock();defer{lock.unlock()};audioMuted=muted
   if let core{_=na_set_audio(core,enabled ? 1:0,Int32(slot));_=na_set_audio_filter(core,UInt32(group),UInt32(id))}
   audioOutput?.setMuted(muted || !enabled)
  }
 }
 private func check(_ generation:UInt64)throws{lock.lock();defer{lock.unlock()};if cancelled||generation != token{throw AnalyzerError(message:"Reception stopped")}}
 private func command(_ op:UInt8,value:UInt8=0,payload:Data=Data(),bytes:Int=0)throws->Data {
  guard let link else{throw AnalyzerError(message:"The USB Ethernet link is closed")}
  let request=try ControlRequest(operation:op,value:value,token:link.nextControlToken(),payload:payload,responseBytes:bytes)
  let wait=DispatchSemaphore(value:0),box=ReplyBox()
  link.request(request,timeoutSeconds:0.6){result in box.put(result);wait.signal()}
  guard wait.wait(timeout:.now()+1) == .success else{throw AnalyzerError(message:"NexusSDR command timed out")}
  return try box.get().get()
 }
 private func read(_ address:UInt8)throws->UInt8{try command(0x10,value:address,bytes:1)[0]}
 private func spi(_ address:UInt8,_ value:UInt8)throws{_=try command(0x11,value:address,payload:Data([value]))}
 private func verified(_ address:UInt8,_ value:UInt8)throws{try spi(address,value);guard try read(address)==value else{throw AnalyzerError(message:"Invalid SX1255 readback")}}
 private func consume(_ data:Data,generation:UInt64,gain:Double,ppm:Double,fps:Int){
  lock.lock()
  guard !cancelled,generation==token,running,let core else{lock.unlock();return}
  let result=data.withUnsafeBytes{na_push(core,$0.bindMemory(to:UInt8.self).baseAddress,data.count)}
  if let output=audioOutput{let n=pcm.withUnsafeMutableBufferPointer{na_audio(core,$0.baseAddress,$0.count)};if n>0{pcm.withUnsafeBufferPointer{output.enqueue(UnsafeBufferPointer(start:$0.baseAddress,count:n))}}}
  let now=DispatchTime.now().uptimeNanoseconds;lastIQ=now
  if result==0 && now-lastSnapshot>=UInt64(1_000_000_000/fps){
   if let p=na_snapshot(core),var state=(try? JSONSerialization.jsonObject(with:Data(String(cString:p).utf8))) as? [String:Any]{
    state["running"]=true;state["state"]="NexusSDR USB Ethernet · RX";state["gainDb"]=gain;state["ppm"]=ppm;state["audioMuted"]=audioMuted;state["audioOutputAvailable"]=audioOutput?.available ?? false;state["audioMediaVolume"]=audioOutput?.volumePercent ?? 0;state["audioMediaMax"]=100;state["audioRoute"]="System output"
    if let json=try? JSONSerialization.data(withJSONObject:state),let text=String(data:json,encoding:.utf8){cached=text}
   };lastSnapshot=now
  }
  lock.unlock()
  if result != 0{fail("N2IQ: invalid CRC, epoch or continuity",generation:generation)}
 }
 private func checkStatus(_ generation:UInt64){
  do{try check(generation);lock.lock();let age=DispatchTime.now().uptimeNanoseconds-lastIQ;lock.unlock();guard age<1_500_000_000 else{throw AnalyzerError(message:"IQ stream lost")}
   let state=try command(5,bytes:64);guard state.u32(0)==0x5453324e,state.u32(8)==2,state.u32(12)==0 else{throw AnalyzerError(message:"NexusSDR STATUS fault [state=\(state.u32(8)), error=\(state.u32(12)), rate=\(state.u32(20)), epoch=\(state.u32(16))]")}
  }catch{fail(error.localizedDescription,generation:generation)}
 }
 private func fail(_ text:String,generation:UInt64){lock.lock();guard generation==token && !cancelled else{lock.unlock();return};cancelled=true;lock.unlock();status(text);owner.async{[self] in cleanup()}}
 func stop(completion:(()->Void)?=nil){lock.lock();cancelled=true;token &+= 1;lock.unlock();status("Stopping RX…");owner.async{[self] in let confirmed=cleanup();status(confirmed ? "Stopped · STOP/IDLE confirmed":"Hardware stop was not confirmed");completion?()}}
 @discardableResult private func cleanup()->Bool{
  watchdog?.cancel();watchdog=nil
  lock.lock();cancelled=true;running=false;let old=core,output=audioOutput;core=nil;audioOutput=nil;lock.unlock()
  output?.stop()
  var confirmed=link == nil
  if link != nil{
   do{_=try command(4);let state=try command(5,bytes:64);confirmed=state.u32(0)==0x5453324e&&state.u32(8)==0&&state.u32(12)==0}catch{confirmed=false}
   link?.close();link=nil
  } // STOP powers off RF; no SPI after STOP.
  if let old{na_destroy(old)}
  return confirmed
 }
}
private final class ReplyBox {
 private let lock=NSLock();private var value:Result<Data,Error> = .failure(AnalyzerError(message:"No response"))
 func put(_ x:Result<Data,Error>){lock.lock();value=x;lock.unlock()}
 func get()->Result<Data,Error>{lock.lock();defer{lock.unlock()};return value}
}
