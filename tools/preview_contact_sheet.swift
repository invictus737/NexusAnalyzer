import AppKit
let root=URL(fileURLWithPath:CommandLine.arguments[1]),width=1748,height=984
let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:width,pixelsHigh:height,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:bitmap)
let ctx=NSGraphicsContext.current!.cgContext;ctx.setFillColor(CGColor(red:0.73,green:0.79,blue:0.81,alpha:1));ctx.fill(CGRect(x:0,y:0,width:width,height:height))
func text(_ value:String,_ x:CGFloat,_ top:CGFloat,_ size:CGFloat,_ bold:Bool=false){let attrs:[NSAttributedString.Key:Any]=[.font:bold ? NSFont.boldSystemFont(ofSize:size):NSFont.systemFont(ofSize:size),.foregroundColor:NSColor(red:0.04,green:0.16,blue:0.22,alpha:1)];(value as NSString).draw(at:NSPoint(x:x,y:CGFloat(height)-top-size*1.3),withAttributes:attrs)}
text("NEXUS ANALYZER  /  MOBILE RF CONSOLE",20,14,24,true)
text("Shared UI preview · English default · Synthetic data · Not physical-device screenshots",20,48,13)
let frames=[("ios/spectrum-landscape.png","iOS / RF spectrum"),("ios/tetra-landscape.png","iOS / TETRA analyzer"),("android/spectrum-landscape.png","Android / RF spectrum"),("android/tetra-landscape.png","Android / TETRA analyzer")]
for (i,item) in frames.enumerated(){let x=CGFloat(20+(i%2)*864),top=CGFloat(84+(i/2)*426);text(item.1,x,top,14,true);guard let image=NSImage(contentsOf:root.appendingPathComponent(item.0)) else{fatalError("Missing preview")};let rect=NSRect(x:x,y:CGFloat(height)-top-28-390,width:844,height:390);image.draw(in:rect)}
text("Author: Chris YO3TCO   |   Credits: Dennis DB2OE   |   Full portrait / landscape gallery: index.html",20,958,12)
NSGraphicsContext.restoreGraphicsState();try bitmap.representation(using:.png,properties:[:])!.write(to:root.appendingPathComponent("overview.png"))
