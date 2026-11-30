// SPDX-License-Identifier: AGPL-3.0-or-later
package org.nexusanalyzer;
import android.app.Instrumentation;
import android.os.Bundle;
import org.json.JSONObject;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.zip.CRC32;
/** Explicit adb-only synthetic JNI timing probe. No USB, service, speaker or RF access. */
public final class CpuProbe extends Instrumentation {
 private boolean legacy;
 @Override public void onCreate(Bundle args){super.onCreate(args);legacy=args!=null&&"true".equals(args.getString("legacy"));start();}
 @Override public void onStart(){Bundle result=new Bundle();try{
  StringBuilder report=new StringBuilder();
  for(int rate:new int[]{250000,72000,500000}){
   long core=Native.create(rate,435009000,435000000,2048,10,true,false);if(core==0)throw new Exception("core creation failed");
   try{
    Native.setAudio(core,true,1);Native.expectEpoch(core,12);
    byte[] frame=new byte[1064];ByteBuffer b=ByteBuffer.wrap(frame).order(ByteOrder.LITTLE_ENDIAN);short[] audio=new short[960];CRC32 crc=new CRC32();
    b.putInt(0,0x5149324e);b.put(4,(byte)1);b.put(5,(byte)1);b.putInt(8,12);b.putInt(24,256);b.putShort(28,(short)2);b.putShort(30,(short)40);
    long samples=0,push=0,snapshot=0,nativeSnapshot=0,pcm=0,wall=System.nanoTime();int seq=0,seed=1;long next=0,maxPush=0,maxSnapshot=0;
    RxSnapshot.running(Native.snapshot(core),36,0,0,0,0);long warmNs=System.nanoTime()-wall;wall=System.nanoTime();
    while(samples<rate*4L){
     b.putInt(12,seq++);b.putLong(16,samples);
     for(int k=40;k<frame.length;k+=2){seed=1664525*seed+1013904223;b.putShort(k,(short)(seed>>18));}
     crc.reset();crc.update(frame,40,1024);b.putInt(32,(int)crc.getValue());crc.reset();crc.update(frame,0,36);b.putInt(36,(int)crc.getValue());
     long t=System.nanoTime();int code=Native.push(core,frame,frame.length);long dt=System.nanoTime()-t;push+=dt;maxPush=Math.max(maxPush,dt);if(code!=0)throw new Exception(Native.snapshot(core));
     t=System.nanoTime();Native.audio(core,audio);pcm+=System.nanoTime()-t;
     if(samples>=next){t=System.nanoTime();String raw=Native.snapshot(core);nativeSnapshot+=System.nanoTime()-t;if(legacy){JSONObject state=new JSONObject(raw);state.put("state","Synthetic CPU probe").put("running",true);state.toString();}else{RxSnapshot.running(raw,36,0,0,0,0);}dt=System.nanoTime()-t;snapshot+=dt;maxSnapshot=Math.max(maxSnapshot,dt);next=samples+rate/10;}
     samples+=256;
    }
    report.append("rate=").append(rate).append(" IQsec=").append(samples/(double)rate).append(" warmupMs=").append(warmNs/1e6).append(" wallMs=").append((System.nanoTime()-wall)/1e6).append(" pushMs=").append(push/1e6).append(" snapshotMs=").append(snapshot/1e6).append(" nativeSnapshotMs=").append(nativeSnapshot/1e6).append(" audioMs=").append(pcm/1e6).append(" maxPushMs=").append(maxPush/1e6).append(" maxSnapshotMs=").append(maxSnapshot/1e6).append("\n");
   }finally{Native.destroy(core);}
  }
  result.putString("stream",report.toString());finish(-1,result);
 }catch(Throwable e){result.putString("stream",android.util.Log.getStackTraceString(e));finish(0,result);}}
}
