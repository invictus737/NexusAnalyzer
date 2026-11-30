// SPDX-License-Identifier: GPL-2.0-or-later
#if canImport(Network)
import Foundation
import Network

public enum SessionError: Error, LocalizedError {
    case closed, busy, timeout, transport, oversize, notReady, localNetworkDenied
    public var errorDescription: String? {
        switch self {
        case .closed: return "USB network connection closed."
        case .busy: return "A control request is already pending."
        case .timeout: return "Timed out waiting for NexusSDR."
        case .transport: return "USB network transport failed."
        case .oversize: return "The SDR datagram is too large."
        case .notReady: return "USB Ethernet is not ready."
        case .localNetworkDenied: return "Allow Nexus Analyzer in Settings > Privacy & Security > Local Network, then reconnect."
        }
    }
}

/// Local IQ/control link to a USB-network SDR. No radio setup, START, reconnect,
/// timestamps or RF qualification are manufactured by this layer.
/// Callbacks run on its serial transport queue and must return promptly.
public final class USBNetworkSession {
    private let queue = DispatchQueue(label: "org.nexusanalyzer.iphone.usb-network", qos: .userInteractive)
    private let queueKey=DispatchSpecificKey<Bool>()
    private let connection: NWConnection
    private let pathMonitor=NWPathMonitor()
    private let bindingDescription:String
    private let txAdmission=Admission(capacity:8)
    private let controlAdmission=Admission()
    private var connectionTimeout: DispatchWorkItem?
    private var waitingError: Error?
    private let tokenLock=NSLock()
    private var controlToken:UInt16=0
    /// One monotonically advancing replay-window token source per UDP socket.
    public func nextControlToken() -> UInt16 {
        tokenLock.lock();defer{tokenLock.unlock()}
        controlToken &+= 1;return controlToken
    }
    private var ready = false
    private var closed = false
    private var pending: (ControlRequest, (Result<Data, Error>) -> Void)?
    private var timeout: DispatchWorkItem?
    private var statusDeadline:DispatchSourceTimer?
    public var onIQ: ((IQFrame) -> Void)?
    /// Bounded raw RX for the native CRC/epoch/sequence validator. This avoids
    /// decoding and checksumming every IQ byte twice in the real-time path.
    /// The consumer must validate through nexus_mobile_push_rx before use.
    public var onIQData: ((Data) -> Void)?
    public var onState: ((Bool) -> Void)?
    public var onWaiting: ((String) -> Void)?
    public var onFailure: ((Error) -> Void)?
    public var onRejectedDatagram: (() -> Void)?
    public var onDiagnostic: ((String) -> Void)?

    /// Set handlers before open(). Default binding prevents fallback onto Wi-Fi
    /// or cellular if the USB network disappears. Endpoint must be a literal IPv4
    /// address selected by provisioning; there is no unauthenticated LAN scan.
    public init(address: String, port: UInt16 = 30500) throws {
        guard IPv4Address(address) != nil, let port = NWEndpoint.Port(rawValue: port) else { throw WireError.malformed }
        let parameters=NWParameters.udp
        // Constant-rate IQ carries live RF voice and has millisecond deadlines.
        // Best-effort traffic is deprioritized when the host app backgrounds.
        parameters.serviceClass = .interactiveVoice
        if address=="192.168.7.1", NetworkDiagnostics.hasNexusSubnet() {
            // A routerless USB subnet is absent from the default-path interface
            // list on this iPhone. Bind its actual local endpoint explicitly.
            parameters.requiredLocalEndpoint = .hostPort(host:"192.168.7.2",port:.any)
            parameters.prohibitedInterfaceTypes = [.wifi,.cellular,.loopback]
            self.bindingDescription="local IPv4 192.168.7.2/30; Wi-Fi/cellular/loopback prohibited"
        } else {
            parameters.requiredInterfaceType = .wiredEthernet
            parameters.prohibitExpensivePaths = true
            self.bindingDescription="wiredEthernet type required; waiting for the SDR subnet"
        }
        self.connection=NWConnection(host:NWEndpoint.Host(address),port:port,using:parameters)
        queue.setSpecific(key:queueKey,value:true)
    }
    deinit { statusDeadline?.cancel(); timeout?.cancel(); connectionTimeout?.cancel(); pathMonitor.cancel(); connection.cancel() }
    public func open() {
        if onDiagnostic != nil {
        pathMonitor.pathUpdateHandler={ [weak self] path in
            let interfaces=path.availableInterfaces.map {"\($0.name)#\($0.index):\($0.type)"}.joined(separator:", ")
            self?.onDiagnostic?("Available interfaces: \(interfaces); default path=\(path.debugDescription)")
        }
        pathMonitor.start(queue:queue)
        }
        connection.pathUpdateHandler = { [weak self] path in
            self?.onDiagnostic?("Connection path: \(path.debugDescription); status=\(path.status) reason=\(path.unsatisfiedReason) expensive=\(path.isExpensive)")
        }
        connection.stateUpdateHandler = { [weak self] state in
            guard let self, !self.closed else { return }
            self.onDiagnostic?("Connection state: \(state)")
            if let path=self.connection.currentPath {
                self.onDiagnostic?("State path: \(path.debugDescription); reason=\(path.unsatisfiedReason)")
            }
            switch state {
            case .ready:
                guard !self.ready else { return }
                self.connectionTimeout?.cancel(); self.connectionTimeout=nil
                self.waitingError=nil; self.ready=true; self.onState?(true); self.receive()
            case .waiting(let error):
                let reason: Error = self.connection.currentPath?.unsatisfiedReason == .localNetworkDenied
                    ? SessionError.localNetworkDenied : error
                self.waitingError=reason
                self.onWaiting?(reason.localizedDescription)
                // A running link never migrates onto Wi-Fi/cellular. Initial
                // permission waiting may recover when the user grants access.
                if self.ready {self.finish(error:reason)}
            case .failed(let error): self.finish(error:error)
            case .cancelled: self.finish(error:SessionError.closed)
            default: break
            }
        }
        queue.async { [weak self] in
            self?.onDiagnostic?("Binding: " + (self?.bindingDescription ?? "closed"))
            self?.onDiagnostic?("IPv4 interfaces: " + NetworkDiagnostics.ipv4Interfaces().joined(separator:"; "))
        }
        connection.start(queue:queue)
        queue.async { [weak self] in
            guard let self, !self.ready, !self.closed else { return }
            let expiry=DispatchWorkItem { [weak self] in
                guard let self else{return};self.finish(error:self.waitingError ?? SessionError.timeout)
            }
            self.connectionTimeout=expiry; self.queue.asyncAfter(deadline:.now()+15,execute:expiry)
        }
    }
    public func close() { queue.async { [weak self] in self?.finish() } }
    /// Fatal ownership loss, including a bounded shutdown deadline. The app
    /// receives onFailure and releases the cancelled native lease before retry.
    public func abort() {queue.async{[weak self] in self?.finish(error:SessionError.transport)}}
    private func finish(error: Error? = nil) {
        guard !closed else { return }
        closed=true; ready=false; timeout?.cancel(); timeout=nil;statusDeadline?.cancel();statusDeadline=nil
        connectionTimeout?.cancel(); connectionTimeout=nil
        let completion=pending?.1; pending=nil
        pathMonitor.cancel(); connection.cancel(); if let error {onFailure?(error)}; onState?(false); completion?(.failure(error ?? SessionError.closed))
    }
    /// One bounded transaction; no automatic retransmission of mutating requests
    /// until the device implements and advertises replay-safe token caching.
    public func request(_ request: ControlRequest, timeoutSeconds: Double = 0.6, beforeSend: (() throws -> Void)? = nil, completion: @escaping (Result<Data,Error>) -> Void) {
        guard timeoutSeconds.isFinite, timeoutSeconds>0, timeoutSeconds<=2 else {completion(.failure(SessionError.timeout));return}
        guard controlAdmission.enter() else { completion(.failure(SessionError.busy)); return }
        let admission=controlAdmission
        let finish: (Result<Data,Error>)->Void = { result in admission.leave(); completion(result) }
        let submit:()->Void = { [weak self] in
            let completion=finish
            guard let self, !self.closed else { completion(.failure(SessionError.closed)); return }
            guard self.ready else { completion(.failure(SessionError.notReady)); return }
            guard self.pending == nil else { completion(.failure(SessionError.busy)); return }
            // Bracket the hardware query on the actual transport owner, after
            // queue admission, rather than on a cooperative Swift executor.
            do {try beforeSend?()} catch {completion(.failure(error));return}
            self.pending=(request,completion)
            self.onDiagnostic?("UDP control submit op=\(request.operation) token=\(request.token) bytes=\(request.encoded.count)")
            let expire:()->Void = { [weak self] in
                guard let self,let item=self.pending,item.0==request else{return}
                self.onDiagnostic?("UDP control response timeout op=\(item.0.operation) token=\(item.0.token)")
                self.pending=nil;self.timeout=nil;self.statusDeadline?.cancel();self.statusDeadline=nil
                item.1(.failure(SessionError.timeout))
            }
            if request.operation==5,beforeSend != nil {
                // The heartbeat's 50-ms response budget must not be coalesced
                // as an ordinary background timer (native clock limit: 100 ms).
                let timer=DispatchSource.makeTimerSource(flags:.strict,queue:self.queue)
                timer.setEventHandler(handler:expire)
                timer.schedule(deadline:.now()+timeoutSeconds,leeway:.nanoseconds(0))
                self.statusDeadline=timer;timer.activate()
            } else {
                let expiry=DispatchWorkItem(block:expire)
                self.timeout=expiry;self.queue.asyncAfter(deadline:.now()+timeoutSeconds,execute:expiry)
            }
            self.connection.send(content:request.encoded,completion:.contentProcessed { [weak self] error in
                guard let self else { return }
                self.onDiagnostic?("UDP control socket completion op=\(request.operation) token=\(request.token) error=\(error.map(String.init(describing:)) ?? "none")")
                guard error != nil, let item=self.pending, item.0==request else {return}
                self.pending=nil; self.timeout?.cancel(); self.timeout=nil;self.statusDeadline?.cancel();self.statusDeadline=nil; item.1(.failure(error ?? SessionError.transport))
            })
        }
        if DispatchQueue.getSpecific(key:queueKey)==true {submit()}
        else {queue.async(execute:submit)}
    }

    /// Clock control shares the actual network owner. A second GCD queue must
    /// not defer the next query after an inline observation has completed.
    public func makeStatusHeartbeat(beforeSend:@escaping () throws -> Void,
                                    observe:@escaping (Data) throws -> Void,
                                    onResponse:@escaping (Data)->Void,
                                    onFailure:@escaping (Error)->Void)->StatusHeartbeat {
        StatusHeartbeat(interval:.milliseconds(25),queue:queue,request:{[weak self] completion in
            guard let self else{completion(.failure(SessionError.closed));return}
            do {
                let request=try ControlRequest(operation:5,token:self.nextControlToken(),responseBytes:64)
                self.request(request,timeoutSeconds:0.05,beforeSend:beforeSend,completion:completion)
            } catch {completion(.failure(error))}
        },observe:observe,onResponse:onResponse,onFailure:onFailure)
    }
    private func receive() {
        connection.receiveMessage { [weak self] bytes, _, _, error in
            guard let self, !self.closed else { return }
            if let error { self.finish(error:error); return }
            if let bytes, bytes.count <= 1472 {
                if bytes.starts(with:Data("N2RS".utf8)), let item=self.pending {
                    self.onDiagnostic?("UDP N2RS received bytes=\(bytes.count) op=\(bytes.count>4 ? Int(bytes[4]) : -1)")
                    do {
                        let reply=try item.0.response(bytes)
                        self.pending=nil; self.timeout?.cancel(); self.timeout=nil;self.statusDeadline?.cancel();self.statusDeadline=nil; item.1(.success(reply))
                    } catch WireError.unexpectedReply { self.onRejectedDatagram?() }
                      catch {
                        self.pending=nil; self.timeout?.cancel(); self.timeout=nil;self.statusDeadline?.cancel();self.statusDeadline=nil; item.1(.failure(error))
                    }
                } else if bytes.starts(with:Data("N2IQ".utf8)) {
                    if let consumer=self.onIQData {
                        if (44...1064).contains(bytes.count),bytes[5]==1 {consumer(bytes)}
                        else {self.onRejectedDatagram?()}
                    } else {
                        do { let frame=try IQFrame(bytes); guard frame.bytes[5] == 1 else { throw WireError.malformed }; self.onIQ?(frame) } catch { self.onRejectedDatagram?() }
                    }
                } else { self.onRejectedDatagram?() }
            } else { self.onRejectedDatagram?() }
            self.receive()
        }
    }
}
#endif
