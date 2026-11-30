// SPDX-License-Identifier: GPL-2.0-or-later
import Foundation

public enum WireError: Error, Equatable { case malformed, unexpectedReply, refused(UInt8), invalidCRC, staleEpoch, discontinuity }

/// Existing LIGHT-MODE-PROTOCOL control envelope. Payload semantics remain
/// NexusSDR-specific: e.g. 0x20 is CAL_STATUS, not Pluto UDP counters.
public struct ControlRequest: Equatable {
    public let operation: UInt8
    public let value: UInt8
    public let token: UInt16
    public let payload: Data
    public let responseBytes: Int
    public init(operation: UInt8, value: UInt8 = 0, token: UInt16, payload: Data = Data(), responseBytes: Int) throws {
        guard payload.count <= 64, (0...64).contains(responseBytes) else { throw WireError.malformed }
        self.operation = operation; self.value = value; self.token = token
        self.payload = payload; self.responseBytes = responseBytes
    }
    public var encoded: Data { Data([78,50,82,81,operation,value,UInt8(truncatingIfNeeded: token),UInt8(token >> 8)]) + payload }
    public func response(_ bytes: Data) throws -> Data {
        let b = [UInt8](bytes)
        guard b.count >= 8, b.count <= 72, Array(b[0..<4]) == [78,50,82,83] else { throw WireError.malformed }
        guard b[4] == operation, b[6] == UInt8(truncatingIfNeeded: token), b[7] == UInt8(token >> 8) else { throw WireError.unexpectedReply }
        guard b[5] <= 2 else { throw WireError.malformed }
        guard b[5] == 0 else { guard b.count == 8 else { throw WireError.malformed }; throw WireError.refused(b[5]) }
        guard b.count == 8 + responseBytes else { throw WireError.malformed }
        return Data(b.dropFirst(8))
    }
}

public struct IQFrame: Equatable {
    public let bytes: Data
    public let epoch: UInt32
    public let sequence: UInt32
    public let firstSample: UInt64
    public let sampleCount: UInt32
    public let flags: UInt16
    public init(_ data: Data, expectedEpoch: UInt32? = nil) throws {
        let b = [UInt8](data)
        guard (44...1064).contains(b.count) else { throw WireError.malformed }
        guard Array(b[0..<5]) == [78,50,73,81,1], b[5] == 1 || b[5] == 2 else { throw WireError.malformed }
        func u16(_ i: Int) -> UInt16 { UInt16(b[i]) | UInt16(b[i+1]) << 8 }
        func u32(_ i: Int) -> UInt32 { UInt32(b[i]) | UInt32(b[i+1]) << 8 | UInt32(b[i+2]) << 16 | UInt32(b[i+3]) << 24 }
        let count = u32(24), epoch = u32(8), first = UInt64(u32(16)) | UInt64(u32(20)) << 32
        guard count > 0, count <= 256, b.count == 40 + Int(count) * 4,
              u16(28) == 2, u16(30) == 40, u16(6) & ~3 == 0,
              first <= UInt64.max - UInt64(count) else { throw WireError.malformed }
        guard Self.crc32(Data(b[0..<36])) == u32(36), Self.crc32(Data(b[40...])) == u32(32) else { throw WireError.invalidCRC }
        if let expectedEpoch, expectedEpoch != epoch { throw WireError.staleEpoch }
        self.bytes=data; self.epoch=epoch; sequence=u32(12); firstSample=first; sampleCount=count; flags=u16(6)
    }
    public static func crc32(_ data: Data) -> UInt32 {
        var crc = UInt32.max
        for byte in data { crc ^= UInt32(byte); for _ in 0..<8 { crc = (crc >> 1) ^ (crc & 1 == 1 ? 0xedb88320 : 0) } }
        return ~crc
    }
}

/// No invented samples or timestamps. A discontinuity terminates the current
/// consumer epoch; the native runtime must re-establish its normal clock anchor.
public struct StreamContinuity {
    private var nextSequence: UInt32?
    private var nextSample: UInt64?
    private let epoch: UInt32
    public init(epoch: UInt32) { self.epoch=epoch }
    public mutating func accept(_ frame: IQFrame) throws {
        guard frame.epoch == epoch else { throw WireError.staleEpoch }
        if let nextSequence, let nextSample {
            guard frame.sequence == nextSequence, frame.firstSample == nextSample else { throw WireError.discontinuity }
        }
        nextSequence=frame.sequence &+ 1; nextSample=frame.firstSample + UInt64(frame.sampleCount)
    }
}

/// Shared configuration contract, independent of remote management or local RF.
public struct BrewServices: Codable, Equatable {
    public var private_peer: UInt8
    public var location_peer: UInt8
    public init(privatePeer: UInt8 = 0, locationPeer: UInt8 = 0) throws {
        guard privatePeer <= 2, locationPeer <= 2 else { throw WireError.malformed }
        private_peer=privatePeer; location_peer=locationPeer
    }
    public init(from decoder: Decoder) throws {
        let values=try decoder.container(keyedBy: CodingKeys.self)
        try self.init(privatePeer: values.decodeIfPresent(UInt8.self, forKey: .private_peer) ?? 0,
                      locationPeer: values.decodeIfPresent(UInt8.self, forKey: .location_peer) ?? 0)
    }
    public func encodedPatch() throws -> Data {
        struct Patch: Encodable { let brew_services: BrewServices }
        guard private_peer <= 2, location_peer <= 2 else { throw WireError.malformed }
        return try JSONEncoder().encode(Patch(brew_services:self))
    }
}
