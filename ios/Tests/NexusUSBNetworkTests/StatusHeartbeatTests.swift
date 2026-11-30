// SPDX-License-Identifier: GPL-2.0-or-later
#if canImport(Network)
import XCTest
@testable import NexusUSBNetwork

private final class LockedBox<Value>: @unchecked Sendable {
    private let lock = NSLock()
    private var value: Value
    init(_ value: Value) { self.value = value }
    func withValue<T>(_ body: (inout Value) -> T) -> T {
        lock.lock(); defer { lock.unlock() }
        return body(&value)
    }
}

final class StatusHeartbeatTests: XCTestCase {
    func testOwnerResponseFinalizesBeforeRequestReturns() {
        let owner=DispatchQueue(label:"StatusHeartbeatTests.inline-owner",qos:.userInteractive)
        let returned=expectation(description:"inline request returned")
        let stopped=expectation(description:"stopped")
        let responseSeen=LockedBox(false)
        let heartbeat=StatusHeartbeat(interval:.seconds(60),queue:owner,request:{reply in
            reply(.success(Data([1])))
            XCTAssertTrue(responseSeen.withValue{$0},"a response on the owner must not wait for a second queue turn")
            returned.fulfill()
        },observe:{_ in},onResponse:{_ in responseSeen.withValue{$0=true}},onFailure:{XCTFail("Unexpected failure: \($0)")})
        heartbeat.start();wait(for:[returned],timeout:2)
        heartbeat.stop{stopped.fulfill()};wait(for:[stopped],timeout:2)
    }
    func testOnlyOneRequestCanBeOutstanding() {
        let firstRequest = expectation(description: "first request")
        let nextRequest = expectation(description: "next request after response")
        let firstResponse = expectation(description: "first response")
        let stopped = expectation(description: "stopped after joining pending request")
        let callbacks = LockedBox<[(Result<Data, Error>) -> Void]>([])
        let requestCount = LockedBox(0)
        let responseCount = LockedBox(0)
        let heartbeat = StatusHeartbeat(interval: .milliseconds(2), request: { completion in
            let count = requestCount.withValue { $0 += 1; return $0 }
            callbacks.withValue { $0.append(completion) }
            if count == 1 { firstRequest.fulfill() }
            if count == 2 { nextRequest.fulfill() }
        }, observe: { _ in }, onResponse: { _ in
            let count = responseCount.withValue { $0 += 1; return $0 }
            if count == 1 { firstResponse.fulfill() }
        }, onFailure: { XCTFail("Unexpected heartbeat failure: \($0)") })

        heartbeat.start()
        wait(for: [firstRequest], timeout: 2)
        Thread.sleep(forTimeInterval: 0.04)
        XCTAssertEqual(requestCount.withValue { $0 }, 1, "timer must not overlap an outstanding request")

        let first = callbacks.withValue { $0[0] }
        DispatchQueue.global().async { first(.success(Data([1]))) }
        wait(for: [firstResponse, nextRequest], timeout: 2)

        heartbeat.stop { stopped.fulfill() }
        let second = callbacks.withValue { $0[1] }
        DispatchQueue.global().async { second(.success(Data([2]))) }
        wait(for: [stopped], timeout: 2)
        XCTAssertEqual(responseCount.withValue { $0 }, 1, "response arriving after stop must be suppressed")
    }

    func testDuplicateCompletionFromPriorRequestCannotClaimNextRequest() {
        let firstRequest = expectation(description: "first request")
        let secondRequest = expectation(description: "second request")
        let firstResponse = expectation(description: "first response")
        let secondResponse = expectation(description: "second response")
        let stopped = expectation(description: "stopped")
        let callbacks = LockedBox<[(Result<Data, Error>) -> Void]>([])
        let responses = LockedBox<[UInt8]>([])
        let heartbeat = StatusHeartbeat(interval: .milliseconds(500), request: { completion in
            let count = callbacks.withValue { values -> Int in values.append(completion); return values.count }
            if count == 1 { firstRequest.fulfill() }
            if count == 2 { secondRequest.fulfill() }
        }, observe: { data in }, onResponse: { data in
            let values = responses.withValue { values -> [UInt8] in values.append(data.first ?? 0); return values }
            if values.count == 1 { firstResponse.fulfill() }
            if values.count == 2 { secondResponse.fulfill() }
        }, onFailure: { XCTFail("Unexpected failure: \($0)") })

        heartbeat.start()
        wait(for: [firstRequest], timeout: 2)
        let first = callbacks.withValue { $0[0] }
        DispatchQueue.global().async { first(.success(Data([1]))) }
        wait(for: [firstResponse, secondRequest], timeout: 2)

        // A duplicate completion for request 1 must not claim request 2's slot.
        first(.success(Data([9])))
        Thread.sleep(forTimeInterval: 0.03)
        XCTAssertEqual(responses.withValue { $0 }, [1])

        let second = callbacks.withValue { $0[1] }
        DispatchQueue.global().async { second(.success(Data([2]))) }
        wait(for: [secondResponse], timeout: 2)
        XCTAssertEqual(responses.withValue { $0 }, [1, 2])
        heartbeat.stop { stopped.fulfill() }
        wait(for: [stopped], timeout: 2)
    }

    func testObserveRunsOnResponseQueueBeforeOwnerQueueHop() {
        let owner = DispatchQueue(label: "StatusHeartbeatTests.owner", qos: .userInteractive)
        let responseQueue = DispatchQueue(label: "StatusHeartbeatTests.response", qos: .userInteractive)
        let key = DispatchSpecificKey<String>()
        responseQueue.setSpecific(key: key, value: "response")
        let firstRequest = expectation(description: "request submitted")
        let observeRan = expectation(description: "observe ran inline on response queue")
        let stopFinished = expectation(description: "stop joined callback")
        let callbackBox = LockedBox<((Result<Data, Error>) -> Void)?>(nil)
        let ownerEntered = DispatchSemaphore(value: 0)
        let releaseOwner = DispatchSemaphore(value: 0)
        let onResponseCount = LockedBox(0)
        let stopCount = LockedBox(0)
        let heartbeat = StatusHeartbeat(interval: .milliseconds(100), queue: owner, request: { completion in
            callbackBox.withValue { $0 = completion }
            firstRequest.fulfill()
        }, observe: { _ in
            XCTAssertEqual(DispatchQueue.getSpecific(key: key), "response")
            observeRan.fulfill()
        }, onResponse: { _ in onResponseCount.withValue { $0 += 1 } }, onFailure: { XCTFail("Unexpected failure: \($0)") })

        heartbeat.start()
        wait(for: [firstRequest], timeout: 2)
        owner.async { ownerEntered.signal(); releaseOwner.wait() }
        XCTAssertEqual(ownerEntered.wait(timeout: .now() + 2), .success)
        heartbeat.stop { stopCount.withValue { $0 += 1 }; stopFinished.fulfill() }
        let callback = callbackBox.withValue { $0! }
        responseQueue.async { callback(.success(Data([7]))) }

        wait(for: [observeRan], timeout: 2)
        XCTAssertEqual(onResponseCount.withValue { $0 }, 0, "owner callback must wait behind the blocked owner queue")
        Thread.sleep(forTimeInterval: 0.05)
        XCTAssertEqual(stopCount.withValue { $0 }, 0, "stop must join active observation")
        releaseOwner.signal()
        wait(for: [stopFinished], timeout: 2)
        XCTAssertEqual(onResponseCount.withValue { $0 }, 0, "a response must not be delivered after stop")
    }

    func testFailureStopsPollingAndReportsOnlyOnce() {
        let failed = expectation(description: "failure delivered")
        let requestCount = LockedBox(0)
        let failureCount = LockedBox(0)
        let stopped = expectation(description: "stopped")
        let heartbeat = StatusHeartbeat(interval: .milliseconds(2), request: { completion in
            requestCount.withValue { $0 += 1 }
            completion(.failure(SessionError.transport))
        }, observe: { _ in XCTFail("Failed request must not be observed") }, onResponse: { _ in XCTFail("Failed request must not be delivered") }, onFailure: { _ in
            failureCount.withValue { $0 += 1 }
            failed.fulfill()
        })

        heartbeat.start()
        wait(for: [failed], timeout: 2)
        Thread.sleep(forTimeInterval: 0.04)
        XCTAssertEqual(requestCount.withValue { $0 }, 1)
        XCTAssertEqual(failureCount.withValue { $0 }, 1)
        heartbeat.stop { stopped.fulfill() }
        wait(for: [stopped], timeout: 2)
    }

    func testLateOldGenerationCallbackCannotAffectRestartedHeartbeat() {
        let owner = DispatchQueue(label: "StatusHeartbeatTests.restart", qos: .userInteractive)
        let firstRequest = expectation(description: "old generation request")
        let stopped = expectation(description: "old generation drained")
        let newRequest = expectation(description: "new generation request")
        let newResponse = expectation(description: "new generation response")
        let callbacks = LockedBox<[(Result<Data, Error>) -> Void]>([])
        let observed = LockedBox<[UInt8]>([])
        let heartbeat = StatusHeartbeat(interval: .milliseconds(100), queue: owner, request: { completion in
            let count = callbacks.withValue { values -> Int in values.append(completion); return values.count }
            if count == 1 { firstRequest.fulfill() }
            if count == 2 { newRequest.fulfill() }
        }, observe: { data in observed.withValue { $0.append(data.first ?? 0) } }, onResponse: { data in
            if data.first == 2 { newResponse.fulfill() }
        }, onFailure: { XCTFail("Unexpected failure: \($0)") })

        heartbeat.start()
        wait(for: [firstRequest], timeout: 2)
        heartbeat.stop { stopped.fulfill() }
        owner.sync {} // establish that stop has disabled the old generation
        let old = callbacks.withValue { $0[0] }
        DispatchQueue.global().async { old(.success(Data([1]))) }
        wait(for: [stopped], timeout: 2)

        heartbeat.start()
        wait(for: [newRequest], timeout: 2)
        old(.success(Data([9]))) // duplicate late callback from the prior generation
        let current = callbacks.withValue { $0[1] }
        DispatchQueue.global().async { current(.success(Data([2]))) }
        wait(for: [newResponse], timeout: 2)
        XCTAssertEqual(observed.withValue { $0 }, [2])
        heartbeat.stop { }
    }
}
#endif
