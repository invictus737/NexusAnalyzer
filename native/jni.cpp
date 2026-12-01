#include <jni.h>
#include "analyzer.h"
extern "C" JNIEXPORT jlong JNICALL Java_org_nexusanalyzer_Native_create(JNIEnv*,jclass,jint fs,jdouble c,jdouble ch,jint fft,jint fps,jboolean dc,jboolean inv){return reinterpret_cast<jlong>(na_create(fs,c,ch,fft,fps,dc,inv));}
extern "C" JNIEXPORT void JNICALL Java_org_nexusanalyzer_Native_destroy(JNIEnv*,jclass,jlong h){na_destroy(reinterpret_cast<void*>(h));}
extern "C" JNIEXPORT jint JNICALL Java_org_nexusanalyzer_Native_push(JNIEnv* e,jclass,jlong h,jbyteArray b,jint n){if(n<0||n>e->GetArrayLength(b))return -1;auto* p=e->GetByteArrayElements(b,nullptr);if(!p)return -1;int rc=na_push(reinterpret_cast<void*>(h),reinterpret_cast<uint8_t*>(p),n);e->ReleaseByteArrayElements(b,p,JNI_ABORT);return rc;}
extern "C" JNIEXPORT void JNICALL Java_org_nexusanalyzer_Native_counters(JNIEnv* e,jclass,jlong h,jlongArray out){
 if(!h||e->GetArrayLength(out)!=6)return;
 uint64_t counters[6];jlong values[6];na_rx_counters(reinterpret_cast<void*>(h),counters);
 for(int i=0;i<6;i++)values[i]=static_cast<jlong>(counters[i]);
 e->SetLongArrayRegion(out,0,6,values);
}
extern "C" JNIEXPORT void JNICALL Java_org_nexusanalyzer_Native_display(JNIEnv*,jclass,jlong h,jboolean enabled){na_display(reinterpret_cast<void*>(h),enabled);}
extern "C" JNIEXPORT jstring JNICALL Java_org_nexusanalyzer_Native_view(JNIEnv* e,jclass,jlong h,jint views){return e->NewStringUTF(na_view_snapshot(reinterpret_cast<void*>(h),views));}
extern "C" JNIEXPORT jstring JNICALL Java_org_nexusanalyzer_Native_snapshot(JNIEnv* e,jclass,jlong h){return e->NewStringUTF(na_snapshot(reinterpret_cast<void*>(h)));}

extern "C" JNIEXPORT jint JNICALL Java_org_nexusanalyzer_Native_setAudio(JNIEnv*,jclass,jlong h,jboolean enabled,jint slot){return na_set_audio(reinterpret_cast<void*>(h),enabled,slot);}
extern "C" JNIEXPORT jint JNICALL Java_org_nexusanalyzer_Native_audio(JNIEnv* e,jclass,jlong h,jshortArray out){int n=e->GetArrayLength(out);if(n>4096)return 0;int16_t pcm[4096];size_t count=na_audio(reinterpret_cast<void*>(h),pcm,n);e->SetShortArrayRegion(out,0,count,pcm);return int(count);}

extern "C" JNIEXPORT jint JNICALL Java_org_nexusanalyzer_Native_expectEpoch(JNIEnv*,jclass,jlong h,jint epoch){return na_expect_epoch(reinterpret_cast<void*>(h),uint32_t(epoch));}

extern "C" JNIEXPORT jint JNICALL Java_org_nexusanalyzer_Native_setAudioFilter(JNIEnv*,jclass,jlong h,jint group,jint id){return na_set_audio_filter(reinterpret_cast<void*>(h),uint32_t(group),uint32_t(id));}
