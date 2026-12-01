#include "pi4dqpsk_costas.h"

namespace dsp {
    namespace loop {
        int PI4DQPSK_COSTAS::process(int count, complex_t* in, complex_t* out) {
            for (int i = 0; i < count; i++) {
                complex_t shift = math::phasor(-pcl.phase);
                complex_t x = in[i] * shift;
                // Eight-state pi/4-DQPSK observation; preserve the original
                // derotated output below for bit decisions and MER/EVM.
                constellationRing[constellationHead] = x;
                constellationHead = (constellationHead + 1) % 256;
                constellationCount = std::min(256, constellationCount + 1);
                // A finite eight-phase cycle cannot accumulate angle rounding.
                // The old repeatedly wrapped float angle drifted with uptime,
                // rotating the pre-derotation constellation despite good decisions.
                static constexpr float q = 0.7071067811865475244f;
                static constexpr complex_t phases[8] = {
                    {1,0},{q,-q},{0,-1},{-q,-q},
                    {-1,0},{-q,q},{0,1},{q,q}
                };
                derotationIndex = (derotationIndex + 1) & 7;
                x = x * phases[derotationIndex];
                pcl.advance(errorFunction(x));
                out[i] = x;
            }
            return count;
        }

        float PI4DQPSK_COSTAS::errorFunction(complex_t val) {
            float err = 0;
            //default qpsk error function
            err = (math::step(val.re) * val.im) - (math::step(val.im) * val.re);
            return std::clamp<float>(err, -1.0f, 1.0f);
        }
    }
}
