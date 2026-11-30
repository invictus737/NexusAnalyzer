// SPDX-License-Identifier: AGPL-3.0-or-later
package org.nexusanalyzer;
import java.io.*;

/** Explicit debug-only bounded capture. RX only copies bytes; file I/O is off the RX thread. */
final class IqCapture {
 private byte[] bytes=new byte[16*1024*1024];private int count;private final File file;
 IqCapture(File directory){file=new File(directory,"diagnostic-n2iq.bin");}
 void accept(byte[] input,int n){if(bytes==null)return;int take=Math.min(n,bytes.length-count);System.arraycopy(input,0,bytes,count,take);count+=take;if(count==bytes.length)finish();}
 void finish(){if(bytes==null)return;final byte[] data=bytes;final int length=count;bytes=null;Thread writer=new Thread(()->{try{File pending=new File(file.getParentFile(),file.getName()+".partial");try(FileOutputStream out=new FileOutputStream(pending)){out.write(data,0,length);}if(!pending.renameTo(file))throw new IOException("Could not commit IQ diagnostic");android.util.Log.i("NexusAnalyzer","IQ diagnostic saved: "+length+" bytes");}catch(IOException e){android.util.Log.e("NexusAnalyzer","IQ diagnostic write failed",e);}},"NexusSDR-IQ-diagnostic");writer.setDaemon(true);writer.start();}
}
