import AppKit
let output=URL(fileURLWithPath:CommandLine.arguments[1]);try FileManager.default.createDirectory(at:output,withIntermediateDirectories:true)
for size in [120,180,1024] {
 let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:size,pixelsHigh:size,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
 NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)
 let context=NSGraphicsContext.current!.cgContext;context.scaleBy(x:CGFloat(size)/64,y:CGFloat(size)/64)
 context.setFillColor(CGColor(red:0.047,green:0.09,blue:0.145,alpha:1));context.fill(CGRect(x:0,y:0,width:64,height:64))
 context.setFillColor(CGColor(red:0.36,green:0.9,blue:0.81,alpha:1))
 let path=CGMutablePath();path.move(to:CGPoint(x:14,y:16));for p in [CGPoint(x:14,y:48),CGPoint(x:22,y:48),CGPoint(x:42,y:22),CGPoint(x:42,y:48),CGPoint(x:50,y:48),CGPoint(x:50,y:16),CGPoint(x:42,y:16),CGPoint(x:22,y:42),CGPoint(x:22,y:16)]{path.addLine(to:p)};path.closeSubpath();context.addPath(path);context.fillPath();NSGraphicsContext.restoreGraphicsState()
 let name=size==120 ? "AppIcon60x60@2x.png":size==180 ? "AppIcon60x60@3x.png":"AppIcon1024.png"
 try rep.representation(using:.png,properties:[:])!.write(to:output.appendingPathComponent(name))
}
