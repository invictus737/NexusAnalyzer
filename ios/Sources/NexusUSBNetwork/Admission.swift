// SPDX-License-Identifier: GPL-2.0-or-later
import Foundation
/// Bound retained submissions before dispatch. Control defaults to one request;
/// the IQ transport uses a small fixed window to avoid serial callback latency.
final class Admission {
    private let lock=NSLock()
    private let capacity:Int
    private var used=0
    init(capacity:Int=1){precondition((1...64).contains(capacity));self.capacity=capacity}
    func enter()->Bool {
        lock.lock();defer{lock.unlock()}
        guard used<capacity else{return false};used+=1;return true
    }
    func leave(){lock.lock();if used>0{used-=1};lock.unlock()}
}
