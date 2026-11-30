/* Shortened (30,14) Reed-Muller (RM) code */

/* (C) 2011 by Harald Welte <laforge@gnumonks.org>
 * All Rights Reserved
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation; either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 */

#include <stdint.h>
#include <stdio.h>

#include <lower_mac/tetra_rm3014.h>

/* Generator matrix from Section 8.2.3.2  */

static const uint8_t rm_30_14_gen[14][16] = {
	{ 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0 },
	{ 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0 },
	{ 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0 },
	{ 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0 },
	{ 1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 0 },
	{ 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0 },
	{ 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 1, 1, 0 },
	{ 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1 },
	{ 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1 },
	{ 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1 },
	{ 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1 },
	{ 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1 },
	{ 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1 },
	{ 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1 }
};

static uint32_t rm_30_14_rows[14];
/* Syndrome lookup for up to three errors in the shortened (30,14) code.
 * Built once before RX; decoding is bounded constant work per AACH. */
static uint32_t rm_errors[65536];
static int rm_ready;
static uint16_t syndrome(uint32_t word) { return (uint16_t)(word ^ tetra_rm3014_compute((uint16_t)(word >> 16))); }



static uint32_t shift_bits_together(const uint8_t *bits, int len)
{
	uint32_t ret = 0;
	int i;

	for (i = len-1; i >= 0; i--)
		ret |= bits[i] << (len-1-i);

	return ret;
}

void tetra_rm3014_init(void)
{
 if(rm_ready)return;
	int i;
	uint32_t val;

	for (i = 0; i < 14; i++) {
		/* upper 14 bits identity matrix */
		val = (1 << (16+13 - i));
		/* lower 16 bits from rm_30_14_gen */
		val |= shift_bits_together(rm_30_14_gen[i], 16);
		rm_30_14_rows[i] = val;
		// printf("rm_30_14_rows[%u] = 0x%08x\n", i, val);
	}
 for(unsigned j=0;j<65536;j++)rm_errors[j]=UINT32_MAX;
 rm_errors[0]=0;
 for(unsigned a=0;a<30;a++){
  uint32_t e=1u<<a;rm_errors[syndrome(e)]=e;
  for(unsigned b=a+1;b<30;b++){
   uint32_t f=e|(1u<<b);rm_errors[syndrome(f)]=f;
   for(unsigned c=b+1;c<30;c++){uint32_t g=f|(1u<<c);rm_errors[syndrome(g)]=g;}
  }
 }
 rm_ready=1;
}

uint32_t tetra_rm3014_compute(const uint16_t in)
{
	int i;
	uint32_t val = 0;

	for (i = 0; i < 14; i++) {
		uint32_t bit = (in >> (14-1-i)) & 1;
		if (bit)
			val ^= rm_30_14_rows[i];
		/* we can skip the 'else' as XOR with 0 has no effect */
	}
	return val;
}

/* Return corrected bit count, or -1 when outside the correction radius. */
int tetra_rm3014_decode(const uint32_t inp, uint16_t *out)
{
 if(!out)return -1;if(!rm_ready)tetra_rm3014_init();
 uint32_t word=inp&0x3fffffffu,errors=rm_errors[syndrome(word)];
 if(errors==UINT32_MAX)return -1;
 *out=(uint16_t)((word^errors)>>16);
 return __builtin_popcount(errors);
}
