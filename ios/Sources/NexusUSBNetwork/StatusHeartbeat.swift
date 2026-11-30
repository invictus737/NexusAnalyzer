// SPDX-License-Identifier: GPL-2.0-or-later
import Foundation

/// Keeps a bounded, single-flight status observation independent of Swift's
/// cooperative task executor. `observe` runs inline on the request completion
/// queue, before any state is handed back to the owner queue.
public final class StatusHeartbeat: @unchecked Sendable {
    public typealias Request = (@escaping (Result<Data, Error>) -> Void) -> Void

    private let queue: DispatchQueue
    private let queueKey=DispatchSpecificKey<Bool>()
    private let interval: DispatchTimeInterval
    private let request: Request
    private let observe: (Data) throws -> Void
    private let onResponse: (Data) -> Void
    private let onFailure: (Error) -> Void
    private let lock = NSLock()
    private var generation: UInt64 = 0
    private var requestSerial: UInt64 = 0
    private var running = false
    private var inFlight = false
    private var inFlightRequestID: UInt64?
    private var callbackClaimed = false
    private var timer: DispatchSourceTimer?
    private var stopWaiters: [() -> Void] = []

    deinit { timer?.cancel();queue.setSpecific(key:queueKey,value:nil) }

    public convenience init(
        interval: DispatchTimeInterval = .milliseconds(25),
        request: @escaping Request,
        observe: @escaping (Data) throws -> Void,
        onResponse: @escaping (Data) -> Void,
        onFailure: @escaping (Error) -> Void
    ) {
        self.init(
            interval: interval,
            queue: DispatchQueue(label: "org.nexusbs.ios.status-heartbeat", qos: .userInteractive),
            request: request,
            observe: observe,
            onResponse: onResponse,
            onFailure: onFailure
        )
    }

    /// Internal queue injection keeps timing and stop-order tests deterministic.
    init(
        interval: DispatchTimeInterval,
        queue: DispatchQueue,
        request: @escaping Request,
        observe: @escaping (Data) throws -> Void,
        onResponse: @escaping (Data) -> Void,
        onFailure: @escaping (Error) -> Void
    ) {
        self.interval = interval
        self.queue = queue
        self.request = request
        self.observe = observe
        self.onResponse = onResponse
        self.onFailure = onFailure
        queue.setSpecific(key:queueKey,value:true)
    }

    /// Starts polling. Repeated calls while running or while an old request is
    /// still being joined are ignored.
    public func start() {
        queue.async { [weak self] in
            guard let self else { return }
            self.lock.lock()
            guard !self.running, !self.inFlight else { self.lock.unlock(); return }
            self.generation &+= 1
            let run = self.generation
            self.running = true
            self.lock.unlock()

            let timer = DispatchSource.makeTimerSource(flags: .strict, queue: self.queue)
            timer.setEventHandler { [weak self] in self?.tick(run) }
            timer.schedule(deadline: .now(), repeating: self.interval, leeway: .nanoseconds(0))
            self.timer = timer
            timer.activate()
        }
    }

    /// Stops scheduling and completes only after any submitted request and its
    /// synchronous observation have returned. Completion runs on the owner queue.
    public func stop(completion: @escaping () -> Void) {
        queue.async { [weak self] in
            guard let self else { completion(); return }
            self.lock.lock()
            self.running = false
            self.lock.unlock()
            self.cancelTimer()
            self.stopWaiters.append(completion)
            self.finishStopIfQuiescent()
        }
    }

    private func tick(_ run: UInt64) {
        lock.lock()
        guard running, generation == run, !inFlight else { lock.unlock(); return }
        inFlight = true
        requestSerial &+= 1
        if requestSerial == 0 { requestSerial &+= 1 }
        let requestID = requestSerial
        inFlightRequestID = requestID
        callbackClaimed = false
        lock.unlock()

        // Keep the heartbeat alive through request completion and its owner-queue
        // finalizer. The request API has a bounded timeout at the call site.
        request { [self] result in
            lock.lock()
            guard generation == run, inFlight, inFlightRequestID == requestID, !callbackClaimed else {
                lock.unlock()
                return
            }
            callbackClaimed = true
            let shouldObserve = running
            lock.unlock()

            var completed = result
            if shouldObserve, case .success(let data) = result {
                do {
                    // This must stay inline: clock freshness is measured from
                    // request start, so don't enqueue observation behind UI work.
                    try observe(data)
                } catch {
                    completed = .failure(error)
                }
            }
            if DispatchQueue.getSpecific(key:queueKey)==true {
                finishRequest(run,requestID:requestID,result:completed,deliver:shouldObserve)
            } else {
                queue.async { [self] in finishRequest(run,requestID:requestID,result:completed,deliver:shouldObserve) }
            }
        }
    }

    private func finishRequest(_ run: UInt64, requestID: UInt64, result: Result<Data, Error>, deliver: Bool) {
        lock.lock()
        guard generation == run, inFlight, inFlightRequestID == requestID, callbackClaimed else { lock.unlock(); return }
        inFlight = false
        inFlightRequestID = nil
        callbackClaimed = false
        let stillRunning = running
        if case .failure = result, stillRunning {
            running = false
        }
        let failed = stillRunning && !running
        lock.unlock()

        if failed {
            cancelTimer()
            if case .failure(let error) = result { onFailure(error) }
        } else if deliver && stillRunning, case .success(let data) = result {
            onResponse(data)
        }
        finishStopIfQuiescent()
    }

    private func cancelTimer() {
        timer?.setEventHandler {}
        timer?.cancel()
        timer = nil
    }

    private func finishStopIfQuiescent() {
        lock.lock()
        guard !running, !inFlight else { lock.unlock(); return }
        generation &+= 1
        let waiters = stopWaiters
        stopWaiters.removeAll(keepingCapacity: false)
        lock.unlock()
        for waiter in waiters { waiter() }
    }
}
