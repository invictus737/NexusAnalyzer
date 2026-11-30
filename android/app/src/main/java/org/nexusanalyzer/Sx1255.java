// SPDX-FileCopyrightText: 2026 NexusMobile contributors
// SPDX-License-Identifier: GPL-2.0-or-later
package org.nexusanalyzer;

import android.hardware.usb.UsbDeviceConnection;
import java.io.IOException;
import java.util.Locale;

/**
 * SX1255 RF registers over NexusSDR ABI1 SPI. Firmware owns the digital clock
 * profile (0x12/0x13); the station owns RF frequency/gain and the PA enable.
 * Register semantics: Semtech SX1255 datasheet, section 5; FRF = Hz*2^20/FXOSC.
 * Reference: https://www.semtech.com/products/wireless-rf/lora-core/sx1255
 */
final class Sx1255 {
    private Sx1255() {}
    interface Registers {
        int read(int address) throws IOException;
        void write(int address, int value) throws IOException;
    }
    private static Registers usb(final UsbDeviceConnection connection) {
        return new Registers() {
            public int read(int address) throws IOException {
                byte[] data = new byte[1];
                int n = connection.controlTransfer(0xc1, 0x10, address, 0, data, 1, 1000);
                if (n != 1) throw new IOException("SX1255 SPI read " + address + ": " + n);
                return data[0] & 255;
            }
            public void write(int address, int value) throws IOException {
                byte[] data = {(byte) value};
                int n = connection.controlTransfer(0x41, 0x11, address, 0, data, 1, 1000);
                if (n != 1) throw new IOException("SX1255 SPI write " + address + ": " + n);
            }
        };
    }
    static String configure(UsbDeviceConnection connection, long rxLoHz, long txLoHz,
                            double rxGainDb, double txGainDb, boolean transmitEnabled)
                            throws IOException {
        if (connection == null) throw new IOException("NexusSDR connection missing");
        return configure(usb(connection), rxLoHz, txLoHz, rxGainDb, txGainDb,
                         transmitEnabled);
    }
    static long frequencyWord(long hz) throws IOException {
        if (hz < 400_000_000L || hz > 510_000_000L)
            throw new IOException("SX1255 frequency must be 400–510 MHz");
        long word = (hz * (1L << 20) + 16_000_000L) / 32_000_000L;
        if (word < 0 || word > 0xffffffL) throw new IOException("SX1255 FRF overflow");
        return word;
    }
    static String configure(Registers r, long rxLoHz, long txLoHz,
                            double rxGainDb, double txGainDb, boolean transmitEnabled)
                            throws IOException {
        // Match upstream SX1255 driver scale: LNA 0..48 + PGA 0..30;
        // DAC 0..9 + mixer 0..30. These are settings, not measured dBm.
        if (Double.isNaN(rxGainDb) || Double.isInfinite(rxGainDb)
                || rxGainDb < 0 || rxGainDb > 78)
            throw new IOException("SX1255 RX gain range: 0 to 78 dB");
        if (Double.isNaN(txGainDb) || Double.isInfinite(txGainDb)
                || txGainDb < 0 || txGainDb > 39)
            throw new IOException("SX1255 TX gain range: 0 to 39 dB");
        long rx = frequencyWord(rxLoHz), tx = frequencyWord(txLoHz);
        r.write(0x00, 0x01); // standby, PA/TX/RX disabled, reference remains on
        try {
            int version = r.read(0x07);
            if (version == 0 || version == 255)
                throw new IOException("SX1255 silicon did not respond");
            frequency(r, 0x01, rx);
            frequency(r, 0x04, tx);
            int[] loss = {0, 6, 12, 24, 36, 48};
            int bestLna = 1, bestPga = 0;
            double bestError = Double.POSITIVE_INFINITY, appliedRx = 0;
            for (int lna = 0; lna < loss.length; lna++) {
                for (int pga = 0; pga <= 15; pga++) {
                    double gain = 48.0 - loss[lna] + 2.0 * pga;
                    double error = Math.abs(gain - rxGainDb);
                    if (error < bestError) {
                        bestError = error; bestLna = lna + 1;
                        bestPga = pga; appliedRx = gain;
                    }
                }
            }
            // Board matching owns the 50/200-ohm input impedance bit.
            int impedance = r.read(0x0c) & 1;
            verified(r, 0x0c, (bestLna << 5) | (bestPga << 1) | impedance, 0xff);
            int bestDac = 0, bestMixer = 0;
            double appliedTx = 0;
            bestError = Double.POSITIVE_INFINITY;
            for (int dac = 0; dac <= 3; dac++) {
                for (int mix = 0; mix <= 15; mix++) {
                    double gain = 3.0 * dac + 2.0 * mix;
                    double error = Math.abs(gain - txGainDb);
                    if (error < bestError) {
                        bestError = error; bestDac = dac; bestMixer = mix; appliedTx = gain;
                    }
                }
            }
            verified(r, 0x08, (bestDac << 4) | bestMixer, 0x7f);
            // Preserve analog bandwidth selected by hardware firmware; adjust ADC
            // trimming for the actual 32 MHz reference. Do not change I2S profile.
            int rxFilter = r.read(0x0d);
            verified(r, 0x0d, (rxFilter & ~0x1c) | (6 << 2), 0xff);
            verified(r, 0x00, 0x03, 0x0f); // receive only, including when TX requested
            boolean locked = false;
            for (int retry = 0; retry < 50; retry++) {
                if ((r.read(0x11) & 2) != 0) { locked = true; break; }
                try { Thread.sleep(2); }
                catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw new IOException("SX1255 configuration interrupted", e);
                }
            }
            if (!locked) throw new IOException("SX1255 RX PLL did not lock");
            return String.format(Locale.ROOT,
                    "RX %.6f MHz · TX %.6f MHz · RX gain %.0f dB · TX gain %.0f dB · PA off",
                    rx * 32_000_000.0 / (1L << 20) / 1e6,
                    tx * 32_000_000.0 / (1L << 20) / 1e6, appliedRx, appliedTx);
        } catch (IOException | RuntimeException e) {
            try { r.write(0x00, 0x01); } catch (IOException ignored) {}
            throw e;
        }
    }
    static void applyStageGains(UsbDeviceConnection connection, org.json.JSONObject rx,
                               org.json.JSONObject tx) throws IOException {
        java.util.Map<String, Double> rxMap = stageMap(rx), txMap = stageMap(tx);
        applyStageGains(usb(connection), rxMap, txMap);
    }
    private static java.util.Map<String, Double> stageMap(org.json.JSONObject object)
            throws IOException {
        java.util.Map<String, Double> result = new java.util.HashMap<>();
        if (object != null) {
            java.util.Iterator<String> keys = object.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                double value = object.optDouble(key, Double.NaN);
                if (Double.isNaN(value) || Double.isInfinite(value))
                    throw new IOException("Invalid SX1255 gain stage " + key);
                result.put(key.toUpperCase(Locale.ROOT), value);
            }
        }
        return result;
    }
    static void applyStageGains(Registers r, java.util.Map<String, Double> rx,
                               java.util.Map<String, Double> tx) throws IOException {
        for (String name : rx.keySet())
            if (!name.equals("LNA") && !name.equals("PGA"))
                throw new IOException("Unsupported SX1255 RX gain stage " + name);
        for (String name : tx.keySet())
            if (!name.equals("DAC") && !name.equals("MIXER"))
                throw new IOException("Unsupported SX1255 TX gain stage " + name);
        int rxReg = r.read(0x0c), txReg = r.read(0x08);
        if (rx.containsKey("LNA")) {
            double[] gains = {48, 42, 36, 24, 12, 0};
            int code = -1;
            for (int k = 0; k < gains.length; k++)
                if (Math.abs(rx.get("LNA") - gains[k]) < 0.001) code = k + 1;
            if (code < 0) throw new IOException("LNA must be 0,12,24,36,42 or48 dB");
            rxReg = (rxReg & 31) | (code << 5);
        }
        if (rx.containsKey("PGA"))
            rxReg = (rxReg & ~30) | (stageCode(rx.get("PGA"), 2, 15, "PGA") << 1);
        if (tx.containsKey("DAC"))
            txReg = (txReg & ~112) | (stageCode(tx.get("DAC"), 3, 3, "DAC") << 4);
        if (tx.containsKey("MIXER"))
            txReg = (txReg & ~15) | stageCode(tx.get("MIXER"), 2, 15, "MIXER");
        // Validate every requested stage before applying either path.
        if (!rx.isEmpty()) verified(r, 0x0c, rxReg, 255);
        if (!tx.isEmpty()) verified(r, 0x08, txReg, 127);
    }
    private static int stageCode(double db, int step, int max, String name)
            throws IOException {
        int code = (int) Math.round(db / step);
        if (Double.isNaN(db) || Double.isInfinite(db) || code < 0 || code > max
                || Math.abs(code * step - db) > 0.001)
            throw new IOException("Invalid " + name + " gain step/range");
        return code;
    }
    private static void frequency(Registers r, int address, long word) throws IOException {
        r.write(address, (int) (word >>> 16) & 255);
        r.write(address + 1, (int) (word >>> 8) & 255);
        r.write(address + 2, (int) word & 255); // LSB commits the new synthesizer word
        long readback = ((long)r.read(address) << 16)
                      | ((long)r.read(address + 1) << 8) | r.read(address + 2);
        if (readback != word) throw new IOException("SX1255 frequency readback mismatch");
    }
    private static void verified(Registers r, int address, int value, int mask)
                                throws IOException {
        r.write(address, value);
        if ((r.read(address) & mask) != (value & mask))
            throw new IOException("SX1255 register readback mismatch: " + address);
    }
}
