// SPDX-License-Identifier: GPL-2.0-or-later
#if canImport(Network) && canImport(Darwin)
import Foundation
import Darwin

/// Read-only interface inventory. No probe packets, configuration or RF control.
public enum NetworkDiagnostics {
    public static func hasNexusSubnet() -> Bool {
        var first:UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&first)==0,let head=first else{return false}
        defer{freeifaddrs(first)};var item:UnsafeMutablePointer<ifaddrs>?=head
        while let current=item {
            defer{item=current.pointee.ifa_next};let entry=current.pointee
            guard entry.ifa_flags & UInt32(IFF_UP) != 0,entry.ifa_flags & UInt32(IFF_RUNNING) != 0,
                  let address=entry.ifa_addr,address.pointee.sa_family==sa_family_t(AF_INET),let mask=entry.ifa_netmask else{continue}
            let ip=address.withMemoryRebound(to:sockaddr_in.self,capacity:1){$0.pointee.sin_addr.s_addr}
            let bits=mask.withMemoryRebound(to:sockaddr_in.self,capacity:1){$0.pointee.sin_addr.s_addr}
            if ip==inet_addr("192.168.7.2"),bits==inet_addr("255.255.255.252"){return true}
        }
        return false
    }
    public static func ipv4Interfaces() -> [String] {
        var first: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&first) == 0, let first else { return ["getifaddrs failed errno=\(errno)"] }
        defer { freeifaddrs(first) }
        var result: [String] = []
        var cursor: UnsafeMutablePointer<ifaddrs>? = first
        while let current=cursor {
            defer { cursor=current.pointee.ifa_next }
            let entry=current.pointee
            guard let address=entry.ifa_addr, Int32(address.pointee.sa_family)==AF_INET else {continue}
            func numeric(_ address:UnsafeMutablePointer<sockaddr>?) -> String {
                guard let address else{return "none"}
                var host=[CChar](repeating:0,count:Int(NI_MAXHOST))
                guard getnameinfo(address,socklen_t(address.pointee.sa_len),&host,socklen_t(host.count),nil,0,NI_NUMERICHOST)==0 else{return "unknown"}
                return String(cString:host)
            }
            let name=String(cString:entry.ifa_name)
            let up=(entry.ifa_flags & UInt32(IFF_UP)) != 0
            let running=(entry.ifa_flags & UInt32(IFF_RUNNING)) != 0
            result.append("\(name) IPv4=\(numeric(address)) mask=\(numeric(entry.ifa_netmask)) up=\(up) running=\(running)")
        }
        return result.sorted()
    }
}
#endif
