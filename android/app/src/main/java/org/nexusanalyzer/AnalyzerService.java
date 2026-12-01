package org.nexusanalyzer;
import android.app.*;
import android.media.*;
import android.os.*;
import android.content.*;
import android.hardware.usb.*;
import org.json.*;
import java.io.IOException;
import java.nio.*;
public final class AnalyzerService extends Service {
 static volatile String snapshot="{\"state\":\"Stopped · connect NexusSDR\",\"running\":false}";
 static volatile boolean running=false;
 static volatile boolean visible;
 static volatile int plotMask=1;
 private static volatile AnalyzerService owner;
 private volatile String health="Waiting for RX";
 @Override protected void dump(java.io.FileDescriptor fd, java.io.PrintWriter out, String[] args){out.println(health);}
 static void requestStop(){AnalyzerService service=owner;if(service!=null)service.cancelRx();}
 private void cancelRx(){stop=true;UsbRxPump input=activeInput;if(input!=null)input.cancel();}
 private static volatile AudioPrefs requestedAudio;
 private static volatile IqCapture requestedCapture;
 static synchronized boolean captureIQ(java.io.File dir){if(!BuildConfig.DEBUG||!running||requestedCapture!=null)return false;requestedCapture=new IqCapture(dir);return true;}
 static void updateAudio(String json)throws Exception{requestedAudio=new AudioPrefs(new JSONObject(json));}
 private volatile boolean stop; private Thread worker; private volatile UsbRxPump activeInput;
 static void setStatus(String text,boolean active){try{snapshot=new JSONObject().put("state",text).put("running",active).toString();}catch(Exception ignored){}}
 public IBinder onBind(Intent i){return null;}
 public int onStartCommand(Intent intent,int flags,int id){
  if(worker!=null)return START_NOT_STICKY;
  String config=intent==null?null:intent.getStringExtra("config");
  if(config==null){stopSelf();return START_NOT_STICKY;}
  NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
  if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("rx","NexusSDR reception",NotificationManager.IMPORTANCE_LOW));
  Intent open=new Intent(this,MainActivity.class);
  PendingIntent pi=PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  Notification.Builder n=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,"rx"):new Notification.Builder(this);
  startForeground(1,n.setSmallIcon(android.R.drawable.ic_menu_view).setContentTitle("Nexus Analyzer · RX only").setContentText("TETRA and spectrum · open the app to stop RX").setContentIntent(pi).setOngoing(true).build());
  owner=this;running=true;setStatus("Connecting USB…",true);
  worker=new Thread(()->receive(config),"NexusSDR-RX-owner");worker.start();return START_NOT_STICKY;
 }
 private static void command(UsbDeviceConnection c,int op,int value,byte[] data,int expected)throws IOException {
  int n=c.controlTransfer((op==1||op==5)?0xc1:0x41,op,value,0,data,data==null?0:data.length,500);
  if(n!=expected)throw new IOException("USB control "+op+": "+n+" / "+expected);
 }
 // One status request at a time. A slow EP0 reply must never block draining bulk IQ.
 private static final class StatusMonitor extends Thread {
  final UsbDeviceConnection connection;
  volatile IOException failure;
  volatile boolean closing;
  StatusMonitor(UsbDeviceConnection connection){super("NexusSDR-status");this.connection=connection;}
  @Override public void run(){
   byte[] status=new byte[64];ByteBuffer fields=ByteBuffer.wrap(status).order(ByteOrder.LITTLE_ENDIAN);
   try{
    while(!closing){
     Thread.sleep(500);
     if(closing)return;
     command(connection,5,0,status,64);
     if(fields.getInt(0)!=0x5453324e||fields.getInt(8)!=2||fields.getInt(12)!=0)
      throw new IOException("NexusSDR STATUS fault [state="+fields.getInt(8)+", error="+fields.getInt(12)+"]");
    }
   }catch(InterruptedException stopped){/* Owner requested shutdown. */}
    catch(Exception e){failure=new IOException("RX status: "+e.getMessage(),e);}
  }
  void finish(){
   closing=true;interrupt();boolean interrupted=false;
   while(isAlive())try{join();}catch(InterruptedException e){interrupted=true;}
   if(interrupted)Thread.currentThread().interrupt();
  }
 }
 private void receive(String settings){
  StatusMonitor monitor=null;
  try{android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_DISPLAY);}catch(SecurityException ignored){}
  UsbDeviceConnection c=null;UsbInterface iface=null;long core=0;PowerManager.WakeLock wake=null;AudioPlayback audio=null;UsbRxPump input=null;AudioPrefs appliedAudio=null;IqCapture capture=null;
  try{
   JSONObject cfg=new JSONObject(settings);requestedAudio=new AudioPrefs(cfg);int rate=cfg.optInt("rate",250000),fft=cfg.optInt("fft",2048),fps=cfg.optInt("fps",10);
   double mhz=cfg.optDouble("frequency",435),gain=cfg.optDouble("gain",36),ppm=cfg.optDouble("ppm",0);
   if(!Double.isFinite(mhz)||mhz<400.1||mhz>509.9||!Double.isFinite(ppm)||Math.abs(ppm)>100||!Double.isFinite(gain)||gain<0||gain>78)throw new IOException("Invalid RF settings");
   if(rate!=250000)throw new IOException("Nexus Analyzer supports 250 kS/s");
   double channel=mhz*1e6,center=channel,lo=center*(1+ppm/1e6);
   UsbManager m=(UsbManager)getSystemService(USB_SERVICE);UsbDevice device=null;
   for(UsbDevice d:m.getDeviceList().values())if(d.getVendorId()==0x1209&&d.getProductId()==0x4e58){if(device!=null)throw new IOException("Multiple NexusSDR devices connected");device=d;}
   if(device==null||!m.hasPermission(device))throw new IOException("NexusSDR or USB permission is missing");
   UsbEndpoint ep=null;
   for(int j=0;j<device.getInterfaceCount();j++){UsbInterface f=device.getInterface(j);if(f.getId()!=0||f.getInterfaceClass()!=255)continue;for(int k=0;k<f.getEndpointCount();k++){UsbEndpoint e=f.getEndpoint(k);if(e.getAddress()==0x81&&e.getType()==2){iface=f;ep=e;}}}
   if(iface==null||ep==null||ep.getMaxPacketSize()!=512)throw new IOException("NexusSDR requires High Speed USB runtime and EP81");
   c=m.openDevice(device);if(c==null||!c.claimInterface(iface,true))throw new IOException("Could not open the USB interface");
   byte[] caps=new byte[64];command(c,1,0,caps,64);ByteBuffer cp=ByteBuffer.wrap(caps).order(ByteOrder.LITTLE_ENDIAN);
   if(cp.getInt(0)!=0x5043324e||cp.getShort(4)!=1||cp.getShort(6)!=64||cp.getInt(12)!=32000000||(cp.getInt(8)&17)!=17||(cp.getInt(16)&1)==0||(cp.getInt(20)&1)==0||cp.getInt(28)!=40)throw new IOException("Incompatible NexusSDR capabilities");
   command(c,4,0,null,0);
   byte[] config=ByteBuffer.allocate(32).order(ByteOrder.LITTLE_ENDIAN).putInt(0x4643324e).putShort((short)1).putShort((short)32).putInt(32000000).putInt(rate).putInt(2).putInt(256).putInt(0).putInt(0).array();
   command(c,2,0,config,32);
   byte[] buffer=new byte[16384];boolean empty=false;
   for(int j=0;j<8;j++){int n=c.bulkTransfer(ep,buffer,buffer.length,10);if(n<0){empty=true;break;}}
   if(!empty)throw new IOException("The previous USB stream did not drain");
   core=Native.create(rate,center,channel,fft,fps,cfg.optBoolean("dc",true),cfg.optBoolean("invert",false));
   if(core==0)throw new IOException("The TETRA core could not start");
   byte[] activeCaps=new byte[64];command(c,1,0,activeCaps,64);ByteBuffer ac=ByteBuffer.wrap(activeCaps).order(ByteOrder.LITTLE_ENDIAN);
   if(ac.getInt(0)!=0x5043324e||ac.getInt(36)!=rate||Native.expectEpoch(core,ac.getInt(40))!=0)throw new IOException("Invalid configured epoch or sample rate");
   appliedAudio=requestedAudio;
   if(Native.setAudio(core,appliedAudio.enabled,appliedAudio.slot)!=0||Native.setAudioFilter(core,appliedAudio.group,appliedAudio.id)!=0)throw new IOException("Invalid audio selection");
   try{audio=new AudioPlayback(this);audio.apply(appliedAudio,true);audio.awaitPrepared(1000);}catch(Exception audioError){if(audio!=null){try{audio.close();}catch(Exception ignored){}}audio=null;android.util.Log.e("NexusAnalyzer","Audio output unavailable; RX continues",audioError);}
   // Resolve cold JSON/number-formatting classes while firmware DMA is stopped.
   // Discard this warmup: it must not publish RX-active state before START.
   RxSnapshot.running(Native.snapshot(core),gain,ppm,0,0,0);
   short[] pcm=new short[960];
   boolean plots=true;long healthAt=0,audioAt=0;
   long processedBytes=0;long[] counters=new long[6];
   wake=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"NexusAnalyzer:RX");wake.setReferenceCounted(false);wake.acquire(60_000);
   // CONFIG resets/powers down SX1255. Apply RF settings only after CONFIG
   // and host DSP/audio preparation; no further CONFIG may occur before START.
   Sx1255.configure(c,Math.round(lo),Math.round(lo),gain,0,false);
   input=new UsbRxPump(UsbRxPipeline.open(c,ep),()->{try{android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_URGENT_AUDIO);}catch(SecurityException denied){android.util.Log.w("NexusAnalyzer","USB reader priority restricted by OS",denied);}});
   activeInput=input;
   // All IN requests are queued while DMA is stopped, before START.
   input.start(1500);
   if(stop)throw new IOException("Reception stopped before START");
   monitor=new StatusMonitor(c);
   command(c,3,0,null,0);long last=SystemClock.elapsedRealtime(),next=last+100,wakeAt=last;
   monitor.start();
   while(!stop){
    if(requestedCapture!=null){if(capture!=null)capture.finish();capture=requestedCapture;requestedCapture=null;}
    AudioPrefs wanted=requestedAudio;
    if(wanted!=null&&wanted!=appliedAudio){
     boolean routeChanged=appliedAudio==null||wanted.enabled!=appliedAudio.enabled||wanted.slot!=appliedAudio.slot||wanted.group!=appliedAudio.group||wanted.id!=appliedAudio.id;
     if(Native.setAudio(core,wanted.enabled,wanted.slot)!=0||Native.setAudioFilter(core,wanted.group,wanted.id)!=0)throw new IOException("Invalid audio selection");
     if(audio!=null)try{audio.apply(wanted,routeChanged);}catch(Exception audioError){android.util.Log.e("NexusAnalyzer","Live audio output failed; RX continues",audioError);try{audio.close();}catch(Exception ignored){}audio=null;}appliedAudio=wanted;
    }
    UsbRxPipeline.Chunk chunk=input.next(50);
    int n=chunk==null?0:chunk.count;
    long now=SystemClock.elapsedRealtime();
    if(now-wakeAt>=30_000){wake.acquire(60_000);wakeAt=now;}
    try{if(n>0){last=now;processedBytes+=n;if(capture!=null)capture.accept(chunk.bytes,n);if(Native.push(core,chunk.bytes,n)!=0)throw new IOException(new JSONObject(Native.snapshot(core)).optString("error","N2IQ invalid")+" [USB queue high-water="+input.highWater()+", bytes="+input.receivedBytes()+"]");}}
    finally{if(chunk!=null)input.release(chunk);}
    if(now>=audioAt){
     int count=Native.audio(core,pcm);if(audio!=null&&count>0)audio.write(pcm,count);
     audioAt=now+10;
    }
    if(monitor.failure!=null)throw monitor.failure;
    if(plots!=visible){plots=visible;Native.display(core,plots);next=now;}
    if(now>=healthAt){
     Native.counters(core,counters);
     health="RX active, samples="+counters[0]+", packets="+counters[1]+", errors="+counters[2]+", locked="+counters[3]+", syncLosses="+counters[4]+", pcmSamples="+counters[5]+", processedBytes="+processedBytes+", queue="+input.queued()+"/"+UsbRxPump.CAPACITY+", highWater="+input.highWater()+", visible="+visible;
     healthAt=now+1000;
    }
    if(now-last>1000)throw new IOException("IQ stream lost or USB disconnected");
    if(plots&&now>=next&&input.queued()<UsbRxPump.CAPACITY/8){String view=RxSnapshot.running(Native.view(core,plotMask),gain,ppm,input.queued(),input.highWater(),input.receivedBytes());
     if(audio!=null)audio.refresh();
     snapshot=view.substring(0,view.length()-1)+",\"audioMuted\":"+(appliedAudio!=null&&appliedAudio.muted)+",\"audioOutputAvailable\":"+(audio!=null)+",\"audioSystemMuted\":"+(audio!=null&&audio.systemMuted)+",\"audioFocus\":"+(audio!=null&&audio.focused())+",\"audioMediaVolume\":"+(audio==null?0:audio.volume)+",\"audioMediaMax\":"+(audio==null?0:audio.maxVolume)+",\"audioOutputQueued\":"+(audio==null?0:audio.queued)+",\"audioOutputDropped\":"+(audio==null?0:audio.dropped)+",\"audioOutputError\":"+(audio==null?0:audio.error)+",\"audioRoute\":\""+(audio==null?"Unavailable":audio.route)+"\"}";next=SystemClock.elapsedRealtime()+1000/fps;}
   }
   setStatus("Stopping RX…",false);
  }catch(Exception e){android.util.Log.e("NexusAnalyzer","RX startup/stream failed",e);setStatus(e.getMessage()==null?e.toString():e.getMessage(),false);}
  finally{
   if(monitor!=null)monitor.finish();
   IqCapture pending; synchronized(AnalyzerService.class){pending=requestedCapture;requestedCapture=null;}if(pending!=null)pending.finish();
   if(c!=null){try{command(c,4,0,null,0);byte[] stopped=new byte[64];command(c,5,0,stopped,64);ByteBuffer off=ByteBuffer.wrap(stopped).order(ByteOrder.LITTLE_ENDIAN);if(off.getInt(0)!=0x5453324e||off.getInt(8)!=0||off.getInt(12)!=0)throw new IOException("NexusSDR STOP was not confirmed");if(stop)setStatus("Stopped · STOP/IDLE confirmed",false);}catch(Exception e){setStatus("Hardware stop was not confirmed · "+e.getMessage(),false);}/* STOP powers off the RF rail; SPI after STOP could power it up again. */if(input!=null&&!input.finish(1500)){android.util.Log.e("NexusAnalyzer","USB request drain unconfirmed; closing stopped connection");c.close();input.finish(500);}if(iface!=null)c.releaseInterface(iface);c.close();}
   if(capture!=null)capture.finish();
   if(audio!=null)audio.close();
   if(core!=0)Native.destroy(core);if(wake!=null&&wake.isHeld())wake.release();activeInput=null;health="RX stopped: "+snapshot;
   new Handler(Looper.getMainLooper()).post(()->{if(owner==this){owner=null;running=false;stopForeground(true);stopSelf();}});

  }
 }
 @Override public void onDestroy(){cancelRx();super.onDestroy();}
}
