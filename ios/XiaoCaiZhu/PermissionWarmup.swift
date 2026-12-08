import UIKit
import AVFoundation
import Photos

/// 1.37：相机、相册的授权提前到 App 启动。
///
/// 以前要等用户第一次点「拍照 / 相册」才弹系统授权框：点一下 → 弹授权 → 再点允许 → 取景器才出来，
/// 看着像卡了两拍。现在启动后串行问一遍（先相机、相机回完再问相册），
/// 之后点按钮直接进取景，不再被授权框挡住。
///
/// 已经在「拒绝」状态的不重复打扰（系统本身也不会再弹），交给 TicketScanner 的兜底提示引导去设置。
final class PermissionWarmup {

    private static var started = false

    /// - Parameter delay: 首帧渲染完再弹，避免盖住启动画面。
    static func start(delay: TimeInterval = 0.4) {
        guard !started else { return }
        started = true
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) { askCamera() }
    }

    private static func askCamera() {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { _ in
                // 两个框别同时叠在一起，等相机那个收完再问相册
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { askAlbum() }
            }
        default:
            askAlbum()
        }
    }

    private static func askAlbum() {
        if #available(iOS 14, *) {
            guard PHPhotoLibrary.authorizationStatus(for: .readWrite) == .notDetermined else { return }
            PHPhotoLibrary.requestAuthorization(for: .readWrite) { _ in }
        } else {
            guard PHPhotoLibrary.authorizationStatus() == .notDetermined else { return }
            PHPhotoLibrary.requestAuthorization { _ in }
        }
    }
}
