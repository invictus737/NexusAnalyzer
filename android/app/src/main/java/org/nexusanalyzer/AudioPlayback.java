// SPDX-License-Identifier: AGPL-3.0-or-later
package org.nexusanalyzer;
import android.content.Context;
import android.media.*;
import android.os.Build;
import android.os.SystemClock;
import java.io.IOException;
import java.util.concurrent.*;

/** Media output only: no RF/USB ownership and no system-volume changes. */
final class AudioPlayback {
 private final AudioManager manager;private final AudioTrack track;
 private Object request;private boolean requested,playing;private volatile boolean enabled,muted,ready,closed;
 private volatile long generation;private volatile Future<?> pending;
 private final ExecutorService control=Executors.newSingleThreadExecutor(r->{Thread t=new Thread(r,"NexusSDR-audio-output");t.setDaemon(true);return t;});
 private volatile boolean focused;
 private final AudioManager.OnAudioFocusChangeListener listener=change->{focused=change==AudioManager.AUDIOFOCUS_GAIN;setGain();};
 long queued,dropped;volatile int error,volume,maxVolume;volatile String route="Default";volatile boolean systemMuted;private long statusAt;
 AudioPlayback(Context context)throws IOException {
  manager=(AudioManager)context.getSystemService(Context.AUDIO_SERVICE);maxVolume=manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
  int min=AudioTrack.getMinBufferSize(8000,AudioFormat.CHANNEL_OUT_MONO,AudioFormat.ENCODING_PCM_16BIT);
  if(min<=0)throw new IOException("8 kHz mono output is unavailable");
  track=new AudioTrack.Builder().setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()).setAudioFormat(new AudioFormat.Builder().setSampleRate(8000).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setTransferMode(AudioTrack.MODE_STREAM).setBufferSizeInBytes(Math.max(min*2,1920)).build();
  if(track.getState()!=AudioTrack.STATE_INITIALIZED){track.release();throw new IOException("Audio output unavailable");}
  if(Build.VERSION.SDK_INT>=31)Api31.threshold(track);
  if(Build.VERSION.SDK_INT>=26)request=Api26.create(listener);
  refresh();
 }
 private synchronized void setGain(){if(closed)return;track.setVolume(enabled&&!muted&&focused&&ready?1f:0f);}
 void apply(AudioPrefs prefs,boolean clear){
  enabled=prefs.enabled;muted=prefs.muted;ready=false;setGain();final long version=++generation;
  pending=control.submit(()->{try{
   if(closed||version!=generation)return;
   if(clear||prefs.muted||!prefs.enabled){if(playing){track.pause();playing=false;}track.flush();}
   if(prefs.enabled&&!prefs.muted){
    if(!requested){int result=Build.VERSION.SDK_INT>=26?Api26.request(manager,request):legacyRequest();focused=result==AudioManager.AUDIOFOCUS_REQUEST_GRANTED;requested=focused;}
    if(!playing){track.play();playing=true;}
   }else if(requested){if(Build.VERSION.SDK_INT>=26)Api26.abandon(manager,request);else legacyAbandon();requested=false;focused=false;}
   if(!closed&&version==generation){ready=true;error=0;}setGain();
  }catch(RuntimeException e){ready=false;error=AudioTrack.ERROR_INVALID_OPERATION;android.util.Log.e("NexusAnalyzer","Audio output control failed; RX continues",e);}});
  refresh();
 }
 void awaitPrepared(long timeoutMs){Future<?> task=pending;if(task!=null)try{task.get(timeoutMs,TimeUnit.MILLISECONDS);}catch(Exception e){android.util.Log.w("NexusAnalyzer","Audio preparation pending; RX remains independent");}}

 @SuppressWarnings("deprecation") private int legacyRequest(){return manager.requestAudioFocus(listener,AudioManager.STREAM_MUSIC,AudioManager.AUDIOFOCUS_GAIN);}
 @SuppressWarnings("deprecation") private void legacyAbandon(){manager.abandonAudioFocus(listener);}
 void write(short[] pcm,int count){if(!enabled||muted||!focused||!ready)return;int n=track.write(pcm,0,count,AudioTrack.WRITE_NON_BLOCKING);if(n<0){error=n;dropped+=count;}else{queued+=n;dropped+=count-n;}}
 void refresh(){long now=SystemClock.elapsedRealtime();if(closed||(statusAt!=0&&now-statusAt<500))return;statusAt=now;control.execute(()->{if(closed)return;volume=manager.getStreamVolume(AudioManager.STREAM_MUSIC);systemMuted=manager.isStreamMute(AudioManager.STREAM_MUSIC);AudioDeviceInfo d=track.getRoutedDevice();int t=d==null?0:d.getType();route=t==2?"Speaker":t==7||t==8?"Bluetooth":t==3||t==4?"Wired":t==11||t==22?"USB audio":"Default";});}
 boolean focused(){return focused&&ready;}
 void close(){synchronized(this){if(closed)return;closed=true;ready=false;track.setVolume(0);}
  control.execute(()->{try{if(playing)track.pause();track.flush();if(Build.VERSION.SDK_INT>=26)Api26.abandon(manager,request);else legacyAbandon();}finally{track.release();}});control.shutdown();
  try{if(!control.awaitTermination(1500,TimeUnit.MILLISECONDS))android.util.Log.w("NexusAnalyzer","Audio cleanup pending after RF stop");}catch(InterruptedException e){Thread.currentThread().interrupt();}
 }
 @android.annotation.TargetApi(26) private static final class Api26 {
  static Object create(AudioManager.OnAudioFocusChangeListener listener){return new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()).setOnAudioFocusChangeListener(listener).setWillPauseWhenDucked(true).build();}
  static int request(AudioManager manager,Object request){return manager.requestAudioFocus((AudioFocusRequest)request);}
  static void abandon(AudioManager manager,Object request){manager.abandonAudioFocusRequest((AudioFocusRequest)request);}
 }
 @android.annotation.TargetApi(31) private static final class Api31 {static void threshold(AudioTrack track){track.setStartThresholdInFrames(Math.min(480,track.getBufferSizeInFrames()));}}
}
