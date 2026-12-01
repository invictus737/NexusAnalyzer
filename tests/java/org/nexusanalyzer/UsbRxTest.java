// SPDX-License-Identifier: AGPL-3.0-or-later
package org.nexusanalyzer;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/** Models a USB host controller independently of the DSP consumer. No SDR access. */
public final class UsbRxTest {
 static void check(boolean ok,String why){if(!ok)throw new AssertionError(why);}
 static final class Controller implements UsbRxPipeline.Driver {
  final ByteBuffer[] buffers=new ByteBuffer[UsbRxPipeline.DEPTH];
  final boolean[] active=new boolean[UsbRxPipeline.DEPTH],queued=new boolean[UsbRxPipeline.DEPTH],canceled=new boolean[UsbRxPipeline.DEPTH];
  final long[] ticket=new long[UsbRxPipeline.DEPTH];
  final LinkedBlockingQueue<Integer> ready=new LinkedBlockingQueue<>();
  int automatic;int submitted,failSlot=-1;boolean closed;
  Controller(int automatic){this.automatic=automatic;}
  public synchronized boolean submit(int slot,ByteBuffer b){
   if(slot==failSlot)return false;
   check(!active[slot],"requeued a buffer still owned by controller");
   buffers[slot]=b;active[slot]=true;canceled[slot]=false;ticket[slot]=submitted++;
   if(ticket[slot]<automatic)complete(slot);notifyAll();return true;
  }
  synchronized void enable(int count){automatic=count;for(int i=0;i<active.length;i++)if(active[i]&&!queued[i]&&ticket[i]<count)complete(i);}
  synchronized void complete(int slot){check(active[slot]&&!queued[slot],"duplicate controller completion");queued[slot]=true;ready.add(slot);}
  public int waitCompletion(long timeout)throws IOException,TimeoutException {
   Integer slot;try{slot=ready.poll(timeout,TimeUnit.MILLISECONDS);}catch(InterruptedException e){throw new IOException(e);}
   if(slot==null)throw new TimeoutException();
   synchronized(this){check(active[slot],"completion without controller owner");active[slot]=false;queued[slot]=false;if(!canceled[slot])buffers[slot].put((byte)ticket[slot]);return slot;}
  }
  public synchronized void cancel(int slot){if(active[slot]){canceled[slot]=true;if(!queued[slot])complete(slot);}}
  public synchronized void close(){for(boolean b:active)check(!b,"closed a live USB request");closed=true;}
  synchronized void awaitSubmitted(int n)throws Exception {long end=System.nanoTime()+2_000_000_000L;while(submitted<n){long ms=(end-System.nanoTime())/1_000_000L;if(ms<=0)throw new AssertionError("USB reader stalled behind consumer");wait(ms);}}
 }
 static void orderedAndCopied()throws Exception {
  Controller c=new Controller(0);UsbRxPipeline p=new UsbRxPipeline(c);p.start();check(c.submitted==UsbRxPipeline.DEPTH,"all requests must prime before START");
  c.complete(1);c.complete(0);UsbRxPipeline.Chunk a=p.next(100),b=p.next(100);
  check(a.ticket==0&&b.ticket==1&&a.bytes[0]==0&&b.bytes[0]==1,"completion order leaked into IQ order");
  check(c.submitted==UsbRxPipeline.DEPTH+2,"requests not requeued before processing");
  c.buffers[0].put(0,(byte)99);check(a.bytes[0]==0,"queued direct buffer reused before stable byte copy");
  p.release(a);p.release(b);try{p.release(a);throw new AssertionError("double release accepted");}catch(IllegalStateException expected){}
  check(p.finish(1000)&&c.closed,"ordered cancellation did not drain requests");
 }
 static void slowConsumer()throws Exception {
  int burst=300;Controller c=new Controller(burst);UsbRxPump pump=new UsbRxPump(new UsbRxPipeline(c),()->{});pump.start(1000);
  c.awaitSubmitted(UsbRxPipeline.DEPTH+burst); // No consumer has run; controller must still complete/requeue40 transfers.
  check(pump.highWater()>=burst-1,"USB reader ran only when DSP consumer polled");
  for(int i=0;i<burst;i++){UsbRxPipeline.Chunk x=pump.next(1000);check(x!=null&&x.ticket==i&&(x.bytes[0]&255)==(i&255),"slow DSP lost/reordered bytes");pump.release(x);}
  check(pump.receivedBytes()==burst,"byte accounting");check(pump.finish(1500)&&c.closed,"pump cancellation leaked ownership");
 }
 static void boundedOverflow()throws Exception {
  Controller c=new Controller(0);UsbRxPump pump=new UsbRxPump(new UsbRxPipeline(c),()->{});pump.start(1000);c.enable(UsbRxPump.CAPACITY+1);
  check(pump.awaitStopped(2000),"producer did not stop on bounded overflow");
  try{pump.next(0);throw new AssertionError("overflow silently discarded IQ");}catch(IOException e){check(e.getMessage().contains("queue full"),"wrong overflow fault");}
  check(pump.highWater()==UsbRxPump.CAPACITY,"queue exceeded its bound");check(pump.finish(1000)&&c.closed,"overflow did not drain USB");
 }
 static void stopBeforeData()throws Exception {
  Controller c=new Controller(0);UsbRxPump pump=new UsbRxPump(new UsbRxPipeline(c),()->{});pump.start(1000);
  check(pump.finish(1500)&&c.closed,"stop while requestWait blocked failed");
 }
 static void failedPriming()throws Exception {
  Controller c=new Controller(0);c.failSlot=3;UsbRxPump pump=new UsbRxPump(new UsbRxPipeline(c),()->{});
  try{pump.start(1000);throw new AssertionError("partial priming accepted");}catch(IOException expected){}
  check(pump.finish(1500)&&c.closed,"failed priming retained live requests");
 }
 public static void main(String[] args)throws Exception {orderedAndCopied();slowConsumer();boundedOverflow();stopBeforeData();failedPriming();if(args.length>0)System.out.println("SNAPSHOT_JSON:"+RxSnapshot.running(args[0],36,0,3,7,65536));System.out.println("PASS USB: pre-START priming, completion ordering, stable copies, stalled DSP handoff, bounded overflow and cancellation/partial-start ownership.");}
}
