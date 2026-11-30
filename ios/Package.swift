// swift-tools-version: 5.9
import PackageDescription
let package = Package(name:"NexusUSBNetwork",platforms:[.iOS(.v16),.macOS(.v13)],products:[.library(name:"NexusUSBNetwork",targets:["NexusUSBNetwork"])],targets:[.target(name:"NexusUSBNetwork"),.testTarget(name:"NexusUSBNetworkTests",dependencies:["NexusUSBNetwork"])])
