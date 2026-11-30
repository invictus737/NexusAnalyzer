// SPDX-License-Identifier: GPL-2.0-or-later
import XCTest
@testable import NexusUSBNetwork

final class WireTests: XCTestCase {
    func testExistingControlGoldenEnvelope() throws {
        let request=try ControlRequest(operation:1,token:0x1234,responseBytes:64)
        XCTAssertEqual(Array(request.encoded),[78,50,82,81,1,0,52,18])
        let payload=Data(repeating:0,count:64)
        XCTAssertEqual(try request.response(Data([78,50,82,83,1,0,52,18])+payload),payload)
    }
    func testResponseRequiresExactRequestTokenSizeAndResult() throws {
        let request=try ControlRequest(operation:4,token:7,responseBytes:0)
        for malformed in [[78,50,82,83,4,0,8,0],[78,50,82,83,3,0,7,0],[78,50,82,83,4,3,7,0],[78,50,82,83,4,0,7,0,0],[]] {
            XCTAssertThrowsError(try request.response(Data(malformed.map(UInt8.init))))
        }
        XCTAssertThrowsError(try request.response(Data([78,50,82,83,4,1,7,0]))) { XCTAssertEqual($0 as? WireError,.refused(1)) }
        XCTAssertThrowsError(try ControlRequest(operation:2,token:1,payload:Data(repeating:0,count:65),responseBytes:0))
    }
    func testSubmissionAdmissionIsBounded() {
        let gate=Admission();XCTAssertTrue(gate.enter())
        for _ in 0..<10000 {XCTAssertFalse(gate.enter())}
        gate.leave();XCTAssertTrue(gate.enter());gate.leave()
    }
    func testIQWindowRetainsOtherFramesWhenOneSendCompletes() {
        let gate=Admission(capacity:8)
        for _ in 0..<8 {XCTAssertTrue(gate.enter())}
        XCTAssertFalse(gate.enter())
        gate.leave()
        XCTAssertTrue(gate.enter())
        // Completing one send must not release the other seven admissions.
        XCTAssertFalse(gate.enter())
        for _ in 0..<8 {gate.leave()}
        for _ in 0..<8 {XCTAssertTrue(gate.enter())}
        XCTAssertFalse(gate.enter())
        for _ in 0..<8 {gate.leave()}
    }
    func testCRCStandardVector() { XCTAssertEqual(IQFrame.crc32(Data("123456789".utf8)),0xcbf43926) }
    private func frame(epoch:UInt32=7, sequence:UInt32=0, first:UInt64=0,count:UInt32=144)->Data {
        var b=[UInt8](repeating:0,count:40+Int(count)*4)
        func put(_ at:Int,_ value:UInt64,_ size:Int) { for i in 0..<size {b[at+i]=UInt8(truncatingIfNeeded:value >> (8*i))} }
        b.replaceSubrange(0..<6,with:[78,50,73,81,1,1]); put(8,UInt64(epoch),4); put(12,UInt64(sequence),4)
        put(16,first,8);put(24,UInt64(count),4);put(28,2,2);put(30,40,2)
        put(32,UInt64(IQFrame.crc32(Data(b[40...]))),4);put(36,UInt64(IQFrame.crc32(Data(b[0..<36]))),4)
        return Data(b)
    }
    func testIQFullSizeFitsUnfragmentedDatagram() throws {
        let raw=frame(count:256),decoded=try IQFrame(raw,expectedEpoch:7)
        XCTAssertEqual(raw.count,1064);XCTAssertLessThan(raw.count,1472);XCTAssertEqual(decoded.sampleCount,256)
        XCTAssertEqual(decoded.bytes,raw)
    }
    func testRejectsCorruptionTruncationEpochAndOverflow() {
        var bad=frame();bad[50] ^= 1
        XCTAssertThrowsError(try IQFrame(bad)) {XCTAssertEqual($0 as? WireError,.invalidCRC)}
        XCTAssertThrowsError(try IQFrame(frame(),expectedEpoch:8)) {XCTAssertEqual($0 as? WireError,.staleEpoch)}
        XCTAssertThrowsError(try IQFrame(frame(first:UInt64.max)))
        for length in 0..<40 {XCTAssertThrowsError(try IQFrame(Data(repeating:0,count:length)))}
        XCTAssertThrowsError(try IQFrame(frame(count:257)))
    }
    func testSequenceWrapAndTimestampContinuity() throws {
        var stream=StreamContinuity(epoch:7)
        try stream.accept(IQFrame(frame(sequence:UInt32.max,first:100)))
        try stream.accept(IQFrame(frame(sequence:0,first:244)))
        XCTAssertThrowsError(try stream.accept(IQFrame(frame(sequence:1,first:390))))
        try stream.accept(IQFrame(frame(sequence:1,first:388)))
        XCTAssertThrowsError(try stream.accept(IQFrame(frame(epoch:8,sequence:2,first:532))))
    }
    func testSelectorsLegacyAndExplicitThird() throws {
        XCTAssertEqual(try JSONDecoder().decode(BrewServices.self,from:Data("{}".utf8)),try BrewServices())
        let selected=try BrewServices(privatePeer:2,locationPeer:2)
        let patch=try JSONSerialization.jsonObject(with:selected.encodedPatch()) as! [String:[String:Int]]
        XCTAssertEqual(patch,["brew_services":["private_peer":2,"location_peer":2]])
        for json in ["{\"private_peer\":3}","{\"location_peer\":-1}","{\"private_peer\":true}","{\"location_peer\":\"2\"}"] {
            XCTAssertThrowsError(try JSONDecoder().decode(BrewServices.self,from:Data(json.utf8)))
        }
    }
}
