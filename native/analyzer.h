#pragma once
#include <stddef.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
// Exactly one decoder owner per process (upstream lower MAC has global state).
void* na_create(int rate,double center_hz,double channel_hz,int fft_size,int fps,int dc_remove,int invert_iq);
void na_destroy(void* handle);
int na_expect_epoch(void* handle,uint32_t epoch);
// Arbitrary USB stream fragments; N2IQ header/payload CRC and sequence are checked.
int na_push(void* handle,const uint8_t* bytes,size_t count);
// Session counters for Android service diagnostics, available in the background.
void na_rx_counters(void* handle,uint64_t counters[6]);
void na_display(void* handle,int enabled);
const char* na_view_snapshot(void* handle,int views);
const char* na_snapshot(void* handle);
int na_set_audio(void* handle,int enabled,int slot);
int na_set_audio_filter(void* handle,uint32_t group,uint32_t id);
size_t na_audio(void* handle,int16_t* pcm,size_t capacity);
// Offline CS16 input. Must not be mixed with a live USB session.
int na_push_iq(void* handle,const int16_t* iq,size_t samples);
#ifdef __cplusplus
}
#endif
