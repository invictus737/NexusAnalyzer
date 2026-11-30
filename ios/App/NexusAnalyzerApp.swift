// SPDX-License-Identifier: AGPL-3.0-or-later
import SwiftUI
import WebKit
@main struct NexusAnalyzerApp:App {
 @Environment(\.scenePhase) private var phase
 private let receiver=Receiver()
 var body:some Scene{WindowGroup{AnalyzerWeb(receiver:receiver).ignoresSafeArea().preferredColorScheme(.dark)}.onChange(of:phase){if $0 == .background{var task:UIBackgroundTaskIdentifier = .invalid;task=UIApplication.shared.beginBackgroundTask(withName:"Stop NexusSDR RX");receiver.stop{DispatchQueue.main.async{if task != .invalid{UIApplication.shared.endBackgroundTask(task);task = .invalid}}}}}}
}
struct AnalyzerWeb:UIViewRepresentable {
 let receiver:Receiver
 func makeCoordinator()->Coordinator{Coordinator(receiver)}
 func makeUIView(context:Context)->WKWebView{
  let configuration=WKWebViewConfiguration();configuration.userContentController.add(context.coordinator,name:"nexus")
  let web=WKWebView(frame:.zero,configuration:configuration);web.isOpaque=false;web.backgroundColor=UIColor(red:0.03,green:0.06,blue:0.09,alpha:1);web.scrollView.contentInsetAdjustmentBehavior = .never
  web.navigationDelegate=context.coordinator;context.coordinator.web=web
  if let url=Bundle.main.url(forResource:"index",withExtension:"html",subdirectory:"ui"){web.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())}
  return web
 }
 func updateUIView(_ web:WKWebView,context:Context){}
 static func dismantleUIView(_ web:WKWebView,coordinator:Coordinator){web.configuration.userContentController.removeScriptMessageHandler(forName:"nexus");coordinator.receiver.stop()}
 final class Coordinator:NSObject,WKScriptMessageHandler,WKNavigationDelegate {
  let receiver:Receiver;weak var web:WKWebView?
  init(_ receiver:Receiver){self.receiver=receiver}
  func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage){
   guard message.frameInfo.isMainFrame,message.frameInfo.request.url?.isFileURL == true,let body=message.body as? [String:Any],let action=body["action"] as? String else{return}
   switch action {
   case "poll":web?.evaluateJavaScript("window.nexusReceive(\(receiver.snapshot))",completionHandler:nil)
   case "settings":let saved=UserDefaults.standard.string(forKey:"config") ?? "{}";web?.evaluateJavaScript("window.nexusSettings(\(saved))",completionHandler:nil)
   case "save":if let config=body["config"] as? [String:Any],let data=try? JSONSerialization.data(withJSONObject:config),let text=String(data:data,encoding:.utf8){UserDefaults.standard.set(text,forKey:"config")}
   case "start":if let config=body["config"] as? [String:Any],let data=try? JSONSerialization.data(withJSONObject:config),let text=String(data:data,encoding:.utf8){UserDefaults.standard.set(text,forKey:"config");receiver.start(config)}
   case "audio":if let config=body["config"] as? [String:Any],let data=try? JSONSerialization.data(withJSONObject:config),let text=String(data:data,encoding:.utf8){UserDefaults.standard.set(text,forKey:"config");receiver.updateAudio(config)}
   case "stop":receiver.stop()
   case "export":if let payload=body["config"],JSONSerialization.isValidJSONObject(payload),let data=try? JSONSerialization.data(withJSONObject:payload,options:.prettyPrinted){
    let file=FileManager.default.temporaryDirectory.appendingPathComponent("nexus-tetra-trace.json")
    do{try data.write(to:file,options:.atomic);let picker=UIDocumentPickerViewController(forExporting:[file],asCopy:true);var presenter=web?.window?.rootViewController;while let next=presenter?.presentedViewController{presenter=next};presenter?.present(picker,animated:true)}catch{}
   }
   default:break
   }
  }
  func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){if let url=navigationAction.request.url,url.absoluteString=="https://github.com/UnImAtrIXzEr0/sdrpp-air-interface-analyzer",navigationAction.navigationType == .linkActivated{UIApplication.shared.open(url);decisionHandler(.cancel);return};decisionHandler(navigationAction.request.url?.isFileURL == true ? .allow:.cancel)}
 }
}
