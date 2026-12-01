#pragma once
#include <dsp/processor.h>

#include <fstream>
#include <iomanip>
#include <sstream>

#include <dsp/loop/phase_control_loop.h>
#include <dsp/taps/windowed_sinc.h>
#include <dsp/multirate/polyphase_bank.h>
#include <dsp/math/step.h>
#include <dsp/loop/costas.h>
#include <dsp/clock_recovery/mm.h>
#include <dsp/taps/root_raised_cosine.h>
#include <dsp/filter/fir.h>
#include <dsp/loop/fast_agc.h>
#include <dsp/loop/costas.h>
#include <dsp/clock_recovery/mm.h>
#include <math.h>


namespace dsp {
    namespace loop {
        //ONLY 1 SAMPLE/SYMBOL INPUT!!
        class PI4DQPSK_COSTAS : public PLL {
            using base_type = PLL;
        public:
            int process(int count, complex_t* in, complex_t* out);
            void reset() {
                PLL::reset();
                derotationIndex = 0;
                constellationHead = constellationCount = 0;
            }
            float getFreq() { return pcl.freq; }
            // Same DSP owner only: display the carrier-corrected symbols before
            // the pi/4 symbol derotation used for QPSK decisions.
            int copyConstellation(complex_t* destination, int capacity) const {
                int count = std::min(capacity, constellationCount);
                for (int i = 0; i < count; i++) {
                    destination[i] = constellationRing[(constellationHead + 256 - count + i) % 256];
                }
                return count;
            }

        protected:
            float errorFunction(complex_t val);
            unsigned derotationIndex = 0;
            complex_t constellationRing[256] = {};
            int constellationHead = 0;
            int constellationCount = 0;

        };
    }
}
