package org.nexusanalyzer;
import android.app.*;
import android.os.*;
import android.content.*;
import android.hardware.usb.*;
import android.webkit.*;
import org.json.*;
public final class MainActivity extends Activity {
 private byte[] exportBytes;
 private WebView web; private String requested; private UsbDevice pendingDevice;
 private final String permission="org.nexusanalyzer.USB_PERMISSION";
 private final BroadcastReceiver receiver=new BroadcastReceiver(){public void onReceive(Context c,Intent i){
  if(permission.equals(i.getAction())&&pendingDevice!=null){
   UsbManager m=(UsbManager)getSystemService(USB_SERVICE);
   if(m.hasPermission(pendingDevice))launch(requested);
   else AnalyzerService.setStatus("USB permission was denied.",false);
   pendingDevice=null;
  }
 }};
 // Pre-33 overload is guarded; API 33+ always supplies RECEIVER_NOT_EXPORTED.
 @android.annotation.SuppressLint("UnspecifiedRegisterReceiverFlag")
 @Override public void onCreate(Bundle b){super.onCreate(b);setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
  IntentFilter filter=new IntentFilter(permission);
  if(Build.VERSION.SDK_INT>=33)registerReceiver(receiver,filter,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(receiver,filter);
  WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);AnalyzerService.plotMask=1;web=new WebView(this);web.setBackgroundColor(0xff080f18);web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setAllowFileAccess(false);web.getSettings().setAllowContentAccess(false);
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return routeUrl(url);}
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return routeUrl(r.getUrl().toString());}
  });
  web.addJavascriptInterface(new Bridge(),"Nexus");setContentView(web);
  web.loadUrl("file:///android_asset/index.html");
 }
 private boolean routeUrl(String url){
  if(url.equals("https://github.com/UnImAtrIXzEr0/sdrpp-air-interface-analyzer")){
   try{startActivity(new Intent(Intent.ACTION_VIEW,android.net.Uri.parse(url)));}catch(ActivityNotFoundException e){android.widget.Toast.makeText(this,"No browser is available",android.widget.Toast.LENGTH_SHORT).show();}return true;
  }
  return !(url.equals("file:///android_asset/NOTICE.html")||url.equals("file:///android_asset/index.html"));
 }
 private void launch(String config){
  try {new JSONObject(config);Intent i=new Intent(this,AnalyzerService.class).putExtra("config",config);
   if(Build.VERSION.SDK_INT>=26)startForegroundService(i);else startService(i);
  }catch(Exception e){AnalyzerService.setStatus(e.toString(),false);}
 }
 final class Bridge {
  private String delivered;
  @JavascriptInterface public String poll(){String value=AnalyzerService.snapshot;if(value==delivered)return null;delivered=value;return value;}
  @JavascriptInterface public void plots(int mask){AnalyzerService.plotMask=mask&3;}
  @JavascriptInterface public void audio(String json){runOnUiThread(()->{try{AnalyzerService.updateAudio(json);getPreferences(0).edit().putString("config",json).apply();}catch(Exception e){android.util.Log.e("NexusAnalyzer","Invalid live audio settings",e);}});}
  @JavascriptInterface public String version(){return BuildConfig.VERSION_NAME;}
  @JavascriptInterface public boolean captureIQ(){return AnalyzerService.captureIQ(getFilesDir());}
  @JavascriptInterface public String snapshot(){return AnalyzerService.snapshot;}
  @JavascriptInterface public void saveSettings(String json){try{new JSONObject(json);getPreferences(0).edit().putString("config",json).apply();}catch(Exception ignored){}}
  @JavascriptInterface public String settings(){return getPreferences(0).getString("config","{}");}
  @JavascriptInterface public void start(String config){runOnUiThread(()->{
   if(AnalyzerService.running)return;
   try {new JSONObject(config);getPreferences(0).edit().putString("config",config).apply();
    UsbManager manager=(UsbManager)getSystemService(USB_SERVICE);UsbDevice found=null;
    for(UsbDevice d:manager.getDeviceList().values())if(d.getVendorId()==0x1209&&d.getProductId()==0x4e58){if(found!=null)throw new Exception("Connect a single NexusSDR.");found=d;}
    if(found==null)throw new Exception("NexusSDR USB is not connected (1209:4E58).");
    if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},1);
    if(manager.hasPermission(found)){launch(config);return;}
    pendingDevice=found;requested=config;
    manager.requestPermission(found,PendingIntent.getBroadcast(MainActivity.this,0,new Intent(permission).setPackage(getPackageName()),PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0)));
   }catch(Exception e){AnalyzerService.setStatus(e.getMessage(),false);}
  });}
  @JavascriptInterface public void exportTrace(String json){runOnUiThread(()->{try{new JSONObject(json);exportBytes=json.getBytes(java.nio.charset.StandardCharsets.UTF_8);Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,"nexus-tetra-trace.json");startActivityForResult(save,42);}catch(Exception e){AnalyzerService.setStatus(e.toString(),false);}});}
  @JavascriptInterface public void stop(){runOnUiThread(()->AnalyzerService.requestStop());}
 }
 @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==42&&result==RESULT_OK&&data!=null&&exportBytes!=null){try(java.io.OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out!=null)out.write(exportBytes);}catch(Exception ignored){}finally{exportBytes=null;}}}
 @Override protected void onPause(){AnalyzerService.visible=false;super.onPause();web.onPause();}
 @Override protected void onResume(){super.onResume();AnalyzerService.visible=true;if(web!=null)web.onResume();}
 @Override protected void onDestroy(){unregisterReceiver(receiver);web.removeJavascriptInterface("Nexus");web.destroy();super.onDestroy();}
}
