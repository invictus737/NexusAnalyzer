// SPDX-License-Identifier: AGPL-3.0-or-later
package org.nexusanalyzer;
import java.io.IOException;
/** Preserve the core's trusted JSON; append only fixed keys and validated scalar metadata. */
final class RxSnapshot {
 static String running(String core,double gain,double ppm,int queued,int highWater,long bytes)throws IOException {
  if(core==null||core.length()<=2||core.charAt(0)!='{'||core.charAt(core.length()-1)!='}')throw new IOException("Core snapshot unavailable");
  if(Double.isNaN(gain)||Double.isInfinite(gain)||Double.isNaN(ppm)||Double.isInfinite(ppm)||queued<0||highWater<0||bytes<0)throw new IOException("Invalid RX snapshot metadata");
  return new StringBuilder(core.length()+192).append(core.substring(0,core.length()-1))
   .append(",\"state\":\"NexusSDR USB · RX\",\"running\":true,\"gainDb\":").append(gain)
   .append(",\"ppm\":").append(ppm).append(",\"usbQueueChunks\":").append(queued)
   .append(",\"usbQueueHighWater\":").append(highWater).append(",\"usbBytesReceived\":").append(bytes).append('}').toString();
 }
}
