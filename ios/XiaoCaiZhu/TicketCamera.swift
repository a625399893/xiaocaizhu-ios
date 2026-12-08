import UIKit
import AVFoundation

/// 1.38：拍票页的取景框里直接出实时画面，不再弹系统的全屏相机。
///
/// 网页那边的黑框（.tk-scan）位置由 JS 报过来（getBoundingClientRect + 扣掉底部图标条的高度），
/// 这里用一个圆角容器盖在 WKWebView 上，容器里是 AVCaptureVideoPreviewLayer，
/// 四个绿角也重绘一份，视觉上和网页画的那套分不出来。
///
/// 快门仍旧是网页那颗红按钮：点它 → 桥里发 act=shoot → 这里拍一张 → 交给 TicketScanner 识别 → 回填网页。
/// 权限也在这一路里问：没授权时点进拍票页才弹系统框，不再在启动时提前问。
final class TicketCamera: NSObject, AVCapturePhotoCaptureDelegate {

    /// 盖在网页上的预览容器（圆角 12，与网页取景框一致）
    let view = UIView()

    private let session = AVCaptureSession()
    private let output = AVCapturePhotoOutput()
    private let queue = DispatchQueue(label: "xcx.ticket.cam")
    private var preview: AVCaptureVideoPreviewLayer?
    private var cornerBox: CornerBox?
    private var configured = false
    private var isRunning = false
    private var capturing = false
    private var camDev: AVCaptureDevice?
    private var pending: ((UIImage?) -> Void)?

    override init() {
        super.init()
        view.backgroundColor = .black
        view.layer.cornerRadius = 12
        view.layer.masksToBounds = true
    }

    // MARK: - 启动 / 关掉

    /// 权限没给时走 denied，设备或配置出问题时走 failed（网页会提示改走相册）
    func start(denied: @escaping () -> Void, failed: @escaping (String) -> Void) {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            configure(failed: failed)
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { [weak self] ok in
                DispatchQueue.main.async {
                    if ok { self?.configure(failed: failed) } else { denied() }
                }
            }
        default:
            denied()
        }
    }

    func stop() {
        pending = nil
        capturing = false
        // v1180：先把自己藏起来再拆层。网页换页/滑返时这一路如果晚了哪怕一帧，
        // 屏幕上就会留一块黑色取景框（用户看到的就是「返回后拍照窗口逗留一下」）。
        view.isHidden = true
        preview?.removeFromSuperlayer()
        preview = nil
        cornerBox?.removeFromSuperview()
        cornerBox = nil
        isRunning = false
        let s = session
        queue.async {
            if s.isRunning { s.stopRunning() }
        }
    }

    /// 网页把取景框的位置报过来（视口坐标，已扣掉底部图标条）
    func setFrame(_ r: CGRect) {
        view.frame = r
        preview?.frame = view.bounds
        cornerBox?.frame = view.bounds
        cornerBox?.setNeedsDisplay()
    }

    /// 1.38b：网页上有弹窗 / 遮罩时先把画面收起来（不拆 session），关掉再露出来，避免弹窗被盖在画面后面
    func setVisible(_ v: Bool) {
        view.isHidden = !v
    }

    // MARK: - 1.42：点屏对焦 / 手电筒

    /// 点屏对焦：nx / ny 是取景框里的相对坐标（0~1，左上为原点），与预览层的坐标系一致
    func focus(nx: CGFloat, ny: CGFloat) {
        let x = min(1, max(0, nx)), y = min(1, max(0, ny))
        queue.async { [weak self] in
            guard let dev = self?.camDev else { return }
            guard (try? dev.lockForConfiguration()) != nil else { return }
            if dev.isFocusPointOfInterestSupported {
                dev.focusPointOfInterest = CGPoint(x: x, y: y)
                dev.focusMode = .autoFocus
            }
            if dev.isExposurePointOfInterestSupported {
                dev.exposurePointOfInterest = CGPoint(x: x, y: y)
                dev.exposureMode = .autoExpose
            }
            dev.unlockForConfiguration()
        }
    }

    var torchAvailable: Bool {
        guard let dev = camDev else { return false }
        return dev.hasTorch && dev.isTorchModeSupported(.on)
    }

    /// 手电筒常亮：塑料票面在室内灯下容易反光，常亮比闪光好（闪光会照出一片白）
    @discardableResult
    func setTorch(_ on: Bool) -> Bool {
        guard let dev = camDev, dev.hasTorch, dev.isTorchModeSupported(on ? .on : .off) else { return false }
        queue.async {
            guard (try? dev.lockForConfiguration()) != nil else { return }
            dev.torchMode = on ? .on : .off
            dev.unlockForConfiguration()
        }
        return true
    }

    // MARK: - 配置

    private func configure(failed: @escaping (String) -> Void) {
        if configured { resume(); return }
        queue.async { [weak self] in
            guard let self = self else { return }
            self.session.beginConfiguration()
            self.session.sessionPreset = .photo

            guard let dev = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
                  let input = try? AVCaptureDeviceInput(device: dev),
                  self.session.canAddInput(input) else {
                self.session.commitConfiguration()
                DispatchQueue.main.async { failed("这台设备没有可用的后置相机") }
                return
            }
            self.session.addInput(input)
            DispatchQueue.main.async { self.camDev = dev }

            guard self.session.canAddOutput(self.output) else {
                self.session.commitConfiguration()
                DispatchQueue.main.async { failed("相机初始化失败") }
                return
            }
            self.session.addOutput(self.output)
            self.session.commitConfiguration()

            DispatchQueue.main.async {
                guard self.preview == nil else { return }
                let l = AVCaptureVideoPreviewLayer(session: self.session)
                l.videoGravity = .resizeAspectFill
                l.frame = self.view.bounds
                self.view.layer.addSublayer(l)
                self.preview = l
                let box = CornerBox(frame: self.view.bounds)
                box.isUserInteractionEnabled = false
                self.view.addSubview(box)
                self.cornerBox = box
                self.configured = true
                self.resume()
            }
        }
    }

    private func resume() {
        queue.async { [weak self] in
            guard let self = self else { return }
            if !self.session.isRunning { self.session.startRunning() }
            DispatchQueue.main.async { self.isRunning = true }
        }
    }

    // MARK: - 快门

    func shoot(completion: @escaping (UIImage?) -> Void) {
        // 连点第二下直接忽略：不要把"正在拍"当成"没拍成"提示出去
        guard !capturing else { return }
        capturing = true
        pending = completion
        queue.async { [weak self] in
            guard let self = self, self.session.isRunning else {
                DispatchQueue.main.async { self?.release(nil) }
                return
            }
            if let c = self.output.connection(with: .video), c.isVideoOrientationSupported {
                c.videoOrientation = .portrait
            }
            let s = AVCapturePhotoSettings()
            // 拍纸质票不开闪光：一打就反光，反而认不出来
            s.flashMode = .off
            self.output.capturePhoto(with: s, delegate: self)
        }
    }

    private func release(_ img: UIImage?) {
        capturing = false
        let cb = pending
        pending = nil
        cb?(img)
    }

    func photoOutput(_ output: AVCapturePhotoOutput,
                     didFinishProcessingPhoto photo: AVCapturePhoto,
                     error: Error?) {
        let img = photo.fileDataRepresentation().flatMap { UIImage(data: $0) }
        DispatchQueue.main.async { [weak self] in self?.release(img) }
    }

    // MARK: - 绿角（和网页那四个 12×12 的 L 形对齐）

    private final class CornerBox: UIView {
        override init(frame: CGRect) {
            super.init(frame: frame)
            backgroundColor = .clear
            isOpaque = false
        }
        required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

        override func draw(_ rect: CGRect) {
            guard let ctx = UIGraphicsGetCurrentContext() else { return }
            let inset: CGFloat = 9
            let len: CGFloat = 12
            let w: CGFloat = 1.5
            let x0 = inset, y0 = inset
            let x1 = bounds.width - inset, y1 = bounds.height - inset
            ctx.setStrokeColor(UIColor(red: 0x35 / 255.0, green: 0xd0 / 255.0, blue: 0x7f / 255.0, alpha: 1).cgColor)
            ctx.setLineWidth(w)
            ctx.setLineCap(.butt)
            // 左上、右上、左下、右下，每个角只画两条边
            ctx.move(to: CGPoint(x: x0, y: y0 + len)); ctx.addLine(to: CGPoint(x: x0, y: y0)); ctx.addLine(to: CGPoint(x: x0 + len, y: y0))
            ctx.move(to: CGPoint(x: x1 - len, y: y0)); ctx.addLine(to: CGPoint(x: x1, y: y0)); ctx.addLine(to: CGPoint(x: x1, y: y0 + len))
            ctx.move(to: CGPoint(x: x0, y: y1 - len)); ctx.addLine(to: CGPoint(x: x0, y: y1)); ctx.addLine(to: CGPoint(x: x0 + len, y: y1))
            ctx.move(to: CGPoint(x: x1 - len, y: y1)); ctx.addLine(to: CGPoint(x: x1, y: y1)); ctx.addLine(to: CGPoint(x: x1, y: y1 - len))
            ctx.strokePath()
        }
    }
}
