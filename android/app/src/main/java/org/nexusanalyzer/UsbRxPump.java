// SPDX-License-Identifier: AGPL-3.0-or-later
package org.nexusanalyzer;

import java.io.IOException;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/** USB completion owner; bounded handoff keeps DSP/audio/JSON off the USB reader. */
final class UsbRxPump {
 static final int CAPACITY=512;
 private final UsbRxPipeline pipeline;
 private final Runnable priority;
 private final ArrayBlockingQueue<UsbRxPipeline.Chunk> chunks=new ArrayBlockingQueue<>(CAPACITY);
 private final CountDownLatch primed=new CountDownLatch(1),done=new CountDownLatch(1);
 private final Thread reader;
 private volatile boolean canceled,drained;
 private volatile IOException failure;
 private volatile int highWater;
 private volatile long receivedBytes;
 UsbRxPump(UsbRxPipeline pipeline,Runnable priority){this.pipeline=pipeline;this.priority=priority;reader=new Thread(this::read,"NexusSDR-USB-completions");}
 void start(long timeoutMs)throws IOException,InterruptedException {
  reader.start();
  if(!primed.await(timeoutMs,TimeUnit.MILLISECONDS))throw new IOException("USB RX requests did not prime before START");
  if(failure!=null)throw failure;
  if(canceled)throw new IOException("USB RX start was canceled");
 }
 private void read(){
  try{
   priority.run();pipeline.start();primed.countDown();
   while(!canceled){
    UsbRxPipeline.Chunk chunk;
    try{chunk=pipeline.next(50);}catch(TimeoutException e){continue;}
    if(chunk==null)break;
    if(chunk.count==0){pipeline.release(chunk);continue;}
    receivedBytes+=chunk.count;
    if(!chunks.offer(chunk)){pipeline.release(chunk);throw new IOException("RX processing queue full ("+CAPACITY+" chunks, "+receivedBytes+" bytes received); IQ continuity lost");}
    highWater=Math.max(highWater,chunks.size());
   }
  }catch(Exception e){if(!canceled)failure=e instanceof IOException?(IOException)e:new IOException("USB RX completion owner failed",e);}
  finally{
   primed.countDown();
   try{drained=pipeline.finish(1000);}finally{done.countDown();}
  }
 }
 UsbRxPipeline.Chunk next(long timeoutMs)throws IOException,InterruptedException {
  if(failure!=null)throw failure;
  UsbRxPipeline.Chunk chunk=chunks.poll(timeoutMs,TimeUnit.MILLISECONDS);
  if(failure!=null){if(chunk!=null)pipeline.release(chunk);throw failure;}
  return chunk;
 }
 void release(UsbRxPipeline.Chunk chunk){pipeline.release(chunk);}
 int queued(){return chunks.size();}
 int highWater(){return highWater;}
 long receivedBytes(){return receivedBytes;}
 void cancel(){canceled=true;pipeline.cancel();}
 boolean awaitStopped(long timeoutMs)throws InterruptedException{return done.await(timeoutMs,TimeUnit.MILLISECONDS);}
 boolean finish(long timeoutMs){
  cancel();
  try{if(!awaitStopped(timeoutMs))return false;}
  catch(InterruptedException e){Thread.currentThread().interrupt();return false;}
  UsbRxPipeline.Chunk chunk;while((chunk=chunks.poll())!=null)pipeline.release(chunk);
  return drained;
 }
}
