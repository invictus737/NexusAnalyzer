/* Generator uses only burst construction; no receive decoder is linked. */
#include "tetra_common.h"
#include "phy/tetra_burst.h"
struct tetra_phy_state t_phy_state;
void tp_sap_udata_ind(enum tp_sap_data_type type,int block,const uint8_t* bits,unsigned int len,void* ctx){(void)type;(void)block;(void)bits;(void)len;(void)ctx;}
