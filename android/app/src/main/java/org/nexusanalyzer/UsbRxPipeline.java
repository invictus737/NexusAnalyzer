/* SPDX-License-Identifier: GPL-2.0-or-later */
package org.nexusanalyzer;

import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbRequest;
import android.os.Build;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.ArrayDeque;
import java.util.concurrent.TimeoutException;

/** One completion owner; fixed IN requests and bounded ordered staging. */
final class UsbRxPipeline {
    static final int DEPTH=64, BYTES=2048, STAGING=UsbRxPump.CAPACITY+DEPTH+2;
    interface Driver {
        boolean submit(int slot,ByteBuffer buffer)throws IOException;
        int waitCompletion(long timeoutMs)throws IOException,TimeoutException;
        void cancel(int slot);
        void close();
    }
    static final class Chunk {
        final byte[] bytes=new byte[BYTES];int count;long ticket;
        private boolean leased;
    }
    private final Driver driver;
    private final ByteBuffer[] buffers=new ByteBuffer[DEPTH];
    private final boolean[] active=new boolean[DEPTH];
    private final long[] tickets=new long[DEPTH];
    private final Chunk[] completed=new Chunk[DEPTH];
    private final ArrayDeque<Chunk> free=new ArrayDeque<>(STAGING);
    private volatile boolean canceled,drained;
    private long submitted,next;
    private int outstanding;
    UsbRxPipeline(Driver driver){this.driver=driver;for(int i=0;i<DEPTH;i++)buffers[i]=ByteBuffer.allocateDirect(BYTES);for(int i=0;i<STAGING;i++)free.add(new Chunk());}
    static UsbRxPipeline open(UsbDeviceConnection connection,UsbEndpoint endpoint)throws IOException {
        return new UsbRxPipeline(new AndroidDriver(connection,endpoint));
    }
    /** Submit only after CONFIG's synchronous stale-byte drain is complete. */
    synchronized void start()throws IOException {
        if(canceled||submitted!=0)throw new IOException("RX pipeline cannot be restarted");
        for(int i=0;i<DEPTH;i++)submit(i);
    }
    private void submit(int slot)throws IOException {
        if(submitted==Long.MAX_VALUE)throw new IOException("RX request ticket exhausted");
        ((java.nio.Buffer)buffers[slot]).clear();
        if(!driver.submit(slot,buffers[slot]))throw new IOException("RX request submission failed");
        tickets[slot]=submitted++;active[slot]=true;outstanding++;
    }
    /** Copy and requeue a completion BEFORE returning any payload to JNI. */
    Chunk next(long timeoutMs)throws IOException,TimeoutException {
        for(;;){
            synchronized(this){if(canceled)return null;for(int i=0;i<DEPTH;i++){Chunk ready=completed[i];if(ready!=null&&ready.ticket==next){completed[i]=null;next++;ready.leased=true;return ready;}}}
            int slot=driver.waitCompletion(timeoutMs);
            synchronized(this){
                if(slot<0||slot>=DEPTH||!active[slot])throw new IOException("Unknown/duplicate RX completion");
                active[slot]=false;outstanding--;
                if(canceled)return null;
                int count=buffers[slot].position();
                if(count<0||count>BYTES)throw new IOException("Invalid RX completion length");
                Chunk chunk=free.pollFirst();if(chunk==null)throw new IOException("RX staging pool exhausted ("+(STAGING*BYTES)+" bytes)");
                chunk.count=count;chunk.ticket=tickets[slot];
                ((java.nio.Buffer)buffers[slot]).flip();buffers[slot].get(chunk.bytes,0,count);
                // Reusing the direct buffer is safe only after copying its bytes.
                submit(slot);
                int empty=-1;for(int i=0;i<DEPTH;i++){if(completed[i]==null)empty=i;else if(completed[i].ticket==chunk.ticket)throw new IOException("Duplicate RX ticket");}
                if(empty<0)throw new IOException("RX ordering staging is full");completed[empty]=chunk;
            }
        }
    }
    synchronized void release(Chunk chunk){if(chunk==null||!chunk.leased)throw new IllegalStateException("RX chunk is not leased");chunk.leased=false;free.addLast(chunk);}
    /** May be called by control while the sole owner is in requestWait(). */
    synchronized void cancel(){canceled=true;for(int i=0;i<DEPTH;i++)if(active[i])driver.cancel(i);}
    /** Sole completion owner only. Failure retains requests/connection ownership. */
    boolean finish(long timeoutMs){
        cancel();long deadline=System.nanoTime()+timeoutMs*1_000_000L;
        for(;;){
            synchronized(this){if(outstanding==0){driver.close();for(int i=0;i<DEPTH;i++)completed[i]=null;drained=true;return true;}}
            long left=(deadline-System.nanoTime())/1_000_000L;if(left<=0)return false;
            try{
                int slot=driver.waitCompletion(Math.min(left,50));
                synchronized(this){if(slot<0||slot>=DEPTH||!active[slot])return false;active[slot]=false;outstanding--;}
            }catch(TimeoutException e){/* API26 bounded cancellation polling. */}
            catch(IOException|RuntimeException e){return false;}
        }
    }
    boolean isDrained(){return drained;}
    private static final class AndroidDriver implements Driver {
        private final UsbDeviceConnection connection;private final UsbRequest[] requests=new UsbRequest[DEPTH];
        AndroidDriver(UsbDeviceConnection connection,UsbEndpoint endpoint)throws IOException {
            this.connection=connection;
            try{for(int i=0;i<DEPTH;i++){UsbRequest request=new UsbRequest();requests[i]=request;if(!request.initialize(connection,endpoint))throw new IOException("RX request initialization failed");request.setClientData(Integer.valueOf(i));}}
            catch(IOException|RuntimeException e){close();throw e;}
        }
        @SuppressWarnings("deprecation") public boolean submit(int slot,ByteBuffer buffer){return Build.VERSION.SDK_INT>=26?requests[slot].queue(buffer):requests[slot].queue(buffer,BYTES);}
        public int waitCompletion(long timeoutMs)throws IOException,TimeoutException {
            UsbRequest request=Build.VERSION.SDK_INT>=26?connection.requestWait(timeoutMs):connection.requestWait();
            if(request==null)throw new IOException("USB requestWait failed; cancellation not confirmed");
            Object value=request.getClientData();if(!(value instanceof Integer))throw new IOException("Foreign USB completion");int slot=((Integer)value).intValue();
            if(slot<0||slot>=DEPTH||requests[slot]!=request)throw new IOException("Foreign USB request owner");return slot;
        }
        public void cancel(int slot){requests[slot].cancel();}
        public void close(){for(UsbRequest request:requests)if(request!=null)request.close();}
    }
}
