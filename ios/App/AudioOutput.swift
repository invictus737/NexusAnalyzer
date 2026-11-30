// SPDX-License-Identifier: AGPL-3.0-or-later
import Foundation
import AVFoundation
final class AudioOutput {
 private let engine=AVAudioEngine(),lock=NSLock()
 private var ring=[Float](repeating:0,count:4096),read=0,count=0
 private var source:AVAudioSourceNode?
 func start()throws{
  let session=AVAudioSession.sharedInstance();try session.setCategory(.playback,mode:.default);try session.setActive(true)
  guard let format=AVAudioFormat(standardFormatWithSampleRate:8000,channels:1) else{throw NSError(domain:"Audio",code:1)}
  let node=AVAudioSourceNode(format:format){[weak self] _,_,frames,buffers in
   let list=UnsafeMutableAudioBufferListPointer(buffers)
   for b in list{if let p=b.mData{memset(p,0,Int(b.mDataByteSize))}}
   guard let self,self.lock.try() else{return noErr}
   defer{self.lock.unlock()}
   let n=min(Int(frames),self.count)
   if let p=list.first?.mData?.assumingMemoryBound(to:Float.self){for i in 0..<n{p[i]=self.ring[(self.read+i)%self.ring.count]}}
   self.read=(self.read+n)%self.ring.count;self.count-=n;return noErr
  }
  source=node;engine.attach(node);engine.connect(node,to:engine.mainMixerNode,format:format);try engine.start()
 }
 func enqueue(_ pcm:UnsafeBufferPointer<Int16>){
  lock.lock();defer{lock.unlock()}
  for sample in pcm{if count==ring.count{read=(read+1)%ring.count;count-=1};ring[(read+count)%ring.count]=Float(sample)/32768;count+=1}
 }
 func setMuted(_ muted:Bool){engine.mainMixerNode.outputVolume=muted ? 0:1}
 var volumePercent:Int{Int((AVAudioSession.sharedInstance().outputVolume*100).rounded())}
 var available:Bool{engine.isRunning}
 func stop(){engine.stop();if let source{engine.detach(source)};source=nil;try? AVAudioSession.sharedInstance().setActive(false,options:.notifyOthersOnDeactivation)}
}
