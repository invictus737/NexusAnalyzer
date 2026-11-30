// SPDX-License-Identifier: AGPL-3.0-or-later
// Standalone offscreen document renderer. No device, SDR, browser profile or RF access.
import AppKit
import WebKit
let project=URL(fileURLWithPath:CommandLine.arguments[1])
let destination=URL(fileURLWithPath:CommandLine.arguments[2])
struct Shot {let platform:String;let orientation:String;let width:Int;let height:Int;let tab:String}
final class Renderer:NSObject,WKNavigationDelegate,WKScriptMessageHandler {
 var shots:[Shot]=[];var index=0;var web:WKWebView!;var host:NSWindow!;var receipt:[[String:Any]]=[]
 override init(){super.init();for platform in ["iOS","Android"]{for orientation in ["portret","landscape"]{let size=platform=="Android" ? (orientation=="portret" ? (360,664):(692,336)):(orientation=="portret" ? (390,844):(844,390));for tab in ["spectrum","tetra","tracer","settings","about"]{shots.append(Shot(platform:platform,orientation:orientation,width:size.0,height:size.1,tab:tab))}}}}
 func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage){} // Preview has no native commands.
 func next(){
  guard index<shots.count else{do{let data=try JSONSerialization.data(withJSONObject:receipt,options:[.prettyPrinted,.sortedKeys]);try data.write(to:destination.appendingPathComponent("manifest.json"));}catch{fputs("\(error)\n",stderr);exit(1)};NSApp.terminate(nil);return}
  let shot=shots[index],size=NSSize(width:shot.width,height:shot.height)
  let config=WKWebViewConfiguration();config.websiteDataStore = .nonPersistent();config.suppressesIncrementalRendering=true;if shot.platform=="iOS"{config.userContentController.add(self,name:"nexus")}
  let script="window.__previewPlatform='\(shot.platform)';window.__previewTab='\(shot.tab)';"+(shot.platform=="Android" ? "window.Nexus={snapshot:function(){return JSON.stringify(window.__previewState||{});},settings:function(){return '{}';},start:function(){},stop:function(){},saveSettings:function(){},exportTrace:function(){}};":"")
  config.userContentController.addUserScript(WKUserScript(source:script,injectionTime:.atDocumentStart,forMainFrameOnly:true))
  web=WKWebView(frame:NSRect(origin:.zero,size:size),configuration:config);web.navigationDelegate=self;web.setValue(false,forKey:"drawsBackground")
  host=NSWindow(contentRect:NSRect(x:-20000,y:-20000,width:shot.width,height:shot.height),styleMask:[.borderless],backing:.buffered,defer:false);host.isReleasedWhenClosed=false;host.contentView=web;host.orderBack(nil)
  web.loadFileURL(project.appendingPathComponent("ui/index.html"),allowingReadAccessTo:project.appendingPathComponent("ui"))
 }
 func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
  do{let fixture=try String(contentsOf:project.appendingPathComponent("tools/preview_fixture.js"),encoding:.utf8)
   webView.evaluateJavaScript(fixture){result,error in
    if let error{fputs("JavaScript: \(error)\n",stderr);exit(1)}
    if let metrics=result as? [String:Any]{print("LAYOUT \(self.shots[self.index].platform) \(self.shots[self.index].tab) \(metrics)")}
    if let metrics=result as? [String:Any],let width=metrics["scrollWidth"] as? Int,width>self.shots[self.index].width{fputs("Horizontal page overflow: \(metrics)\n",stderr);exit(1)}
    DispatchQueue.main.asyncAfter(deadline:.now()+0.4){webView.evaluateJavaScript("window.scrollTo(0,0); if(window.__previewTab !== 'settings'){drawSpectrum(window.__previewState);drawConstellation(window.__previewState);}"){_,error in if let error{fputs("Final layout: \(error)\n",stderr);exit(1)};self.web.needsDisplay=true;self.host.displayIfNeeded();self.capture()}}
   }
  }catch{fputs("\(error)\n",stderr);exit(1)}
 }
 func capture(){
  let shot=shots[index];let cfg=WKSnapshotConfiguration();cfg.rect=web.bounds;cfg.snapshotWidth=NSNumber(value:shot.width)
  web.takeSnapshot(with:cfg){image,error in
   guard let image,let data=image.tiffRepresentation,let rep=NSBitmapImageRep(data:data),let png=rep.representation(using:.png,properties:[:]) else{fputs("Snapshot: \(String(describing:error))\n",stderr);exit(1)}
   do{let folder=destination.appendingPathComponent(shot.platform=="iOS" ? "ios":"android");try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
    let name="\(shot.tab)-\(shot.orientation).png",url=folder.appendingPathComponent(name);try png.write(to:url)
    self.receipt.append(["platform":shot.platform,"orientation":shot.orientation,"screen":shot.tab,"viewport":[shot.width,shot.height],"pixels":[rep.pixelsWide,rep.pixelsHigh],"file":(shot.platform=="iOS" ? "ios/":"android/")+name,"synthetic":true,"renderer":"macOS WKWebView rendering the shared HTML/CSS; not a device screenshot"])
    print("Saved \(url.path)")
   }catch{fputs("\(error)\n",stderr);exit(1)}
   self.host.orderOut(nil);self.web.navigationDelegate=nil;self.web=nil;self.host.close();self.host=nil;self.index+=1;self.next()
  }
 }
}
let app=NSApplication.shared;app.setActivationPolicy(.accessory)
let renderer=Renderer();renderer.next();app.run()
