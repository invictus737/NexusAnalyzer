package org.nexusanalyzer;
final class Native {
 static {System.loadLibrary("nexus_jni");}
 static native long create(int rate,double center,double channel,int fft,int fps,boolean dc,boolean invert);
 static native int expectEpoch(long h,int epoch);
 static native int setAudio(long h,boolean enabled,int slot);
 static native int setAudioFilter(long h,int group,int id);
 static native int audio(long h,short[] pcm);
 static native void destroy(long h);
 static native int push(long h,byte[] bytes,int count);
 static native void counters(long h,long[] out);
 static native String view(long h,int plots);
 static native void display(long h,boolean enabled);
 static native String snapshot(long h);
}
