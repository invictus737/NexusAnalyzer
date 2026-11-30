#ifndef TETRA_RM3014_H
#define TETRA_RM3014_H

#include <stdint.h>

void tetra_rm3014_init(void);
uint32_t tetra_rm3014_compute(const uint16_t in);

/* Returns corrected bit count (0..3), or -1 for an uncorrectable word. */
int tetra_rm3014_decode(uint32_t inp,uint16_t *out);

#endif
