import AppKit
let root=URL(fileURLWithPath:CommandLine.arguments[1]),width=812,height=1630
let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:width,pixelsHigh:height,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:bitmap)
let ctx=NSGraphicsContext.current!.cgContext;ctx.setFillColor(CGColor(red:0.73,green:0.79,blue:0.81,alpha:1));ctx.fill(CGRect(x:0,y:0,width:width,height:height))
func text(_ value:String,_ x:CGFloat,_ top:CGFloat,_ size:CGFloat,_ bold:Bool=false){let attrs:[NSAttributedString.Key:Any]=[.font:bold ? NSFont.boldSystemFont(ofSize:size):NSFont.systemFont(ofSize:size),.foregroundColor:NSColor(red:0.04,green:0.16,blue:0.22,alpha:1)];(value as NSString).draw(at:NSPoint(x:x,y:CGFloat(height)-top-size*1.3),withAttributes:attrs)}
text("NEXUS ANALYZER  /  MOBILE RF CONSOLE",20,14,24,true)
text("Shared UI preview · English default · Synthetic data · Not physical-device screenshots",20,48,13)
let frames=[("ios/spectrum-portrait.png","iPhone / Spectrum"),("android/tetra-portrait.png","Android / TETRA analyzer"),("ios/tracer-portrait.png","iPhone / Tracer"),("android/settings-portrait.png","Android / Settings")]
for (i,item) in frames.enumerated() {
 let x=CGFloat(20+(i%2)*396), top=CGFloat(80+(i/2)*770)
 text(item.1,x,top,15,true)
 guard let image=NSImage(contentsOf:root.appendingPathComponent(item.0)) else {fatalError("Missing portrait preview")}
 let scale=min(372/image.size.width,726/image.size.height)
 let w=image.size.width*scale,h=image.size.height*scale
 image.draw(in:NSRect(x:x+(372-w)/2,y:CGFloat(height)-top-28-h,width:w,height:h))
}
NSGraphicsContext.restoreGraphicsState();try bitmap.representation(using:.png,properties:[:])!.write(to:root.appendingPathComponent("overview.png"))
