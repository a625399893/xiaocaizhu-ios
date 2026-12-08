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
final class TicketCamera: NSObject, AVCapturePhotoCaptureDelegate, UIGestureRecognizerDelegate {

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

    // 1.43：对焦圈与手电按钮必须画在**这一层上**。取景画面是盖在网页之上的一层，
    // 网页在取景框里画的绿圈、手电按钮全被它盖住 —— 用户点框里没反应、右上角也找不到按钮，
    // 就是被这层挡的（点框边缘的按钮区反而能点到网页，于是绿圈画在了奇怪的位置）。
    private var ring: CAShapeLayer?
    private lazy var torchBtn: UIButton = {
        let b = UIButton(type: .system)
        b.frame = CGRect(x: 0, y: 30, width: 40, height: 40)
        b.backgroundColor = UIColor.black.withAlphaComponent(0.52)
        b.layer.cornerRadius = 20
        b.tintColor = .white
        b.setImage(UIImage(systemName: "bolt.fill"), for: .normal)
        b.addTarget(self, action: #selector(toggleTorch), for: .touchUpInside)
        return b
    }()
    private var lightTimer: Timer?
    private var torchOn = false

    override init() {
        super.init()
        view.backgroundColor = .black
        view.layer.cornerRadius = 12
        view.layer.masksToBounds = true
        let tap = UITapGestureRecognizer(target: self, action: #selector(onTap(_:)))
        tap.delegate = self                       // 点了手电按钮就别再当「点画面对焦」
        view.addGestureRecognizer(tap)
        // v1185：从后台/图标回到前台时，系统会把采集会话掐停，回来是一块黑。
        // 页面还在（view 有父视图）就自己把会话重新拉起来。
        NotificationCenter.default.addObserver(self, selector: #selector(onAppActive),
                                               name: UIApplication.didBecomeActiveNotification,
                                               object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(onSessionResumed),
                                               name: NSNotification.Name("AVCaptureSessionInterruptionEnded"),
                                               object: session)
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc private func onAppActive() {
        guard configured, view.superview != nil, !view.isHidden else { return }
        resume()
    }

    @objc private func onSessionResumed() {
        guard view.superview != nil, !view.isHidden else { return }
        resume()
    }

    /// 手电按钮是这一层的子视图：落在它身上的点击交给按钮，不触发对焦
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
        guard let v = touch.view else { return true }
        return !(v === torchBtn || v.isDescendant(of: torchBtn))
    }

    // MARK: - 启动 / 关掉

    /// 权限没给时走 denied，设备或配置出问题时走 failed（网页会提示改走相册）
    func start(denied: @escaping () -> Void, failed: @escaping (String) -> Void) {
        view.isHidden = false          // stop() 会把自己藏起来，再起来时要露出来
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
        stopLightWatch()
        ring?.removeFromSuperlayer()
        ring = nil
        torchOn = false
        torchBtn.removeFromSuperview()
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
        layoutTorch()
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

    // MARK: - 1.43：点屏对焦（自己接触摸）与手电按钮

    /// 手电按钮：移到快门按钮正上方（框内底部居中）。
    /// 原来放在右上角，和那枚绿角挨着，用户根本没看见 —— 快门是拍照时视线自然落脚的地方。
    private func layoutTorch() {
        let w = view.bounds.width, h = view.bounds.height
        let s: CGFloat = 40
        torchBtn.frame = CGRect(x: max(0, (w - s) / 2), y: max(8, h - s - 14), width: s, height: s)
    }

    @objc private func onTap(_ g: UITapGestureRecognizer) {
        let p = g.location(in: view)
        guard view.bounds.width > 1, view.bounds.height > 1 else { return }
        // 画面是 resizeAspectFill，简单按比例换算会偏；让预览层自己把「图层点」翻成「设备点」
        let dp = preview?.captureDevicePointConverted(fromLayerPoint: p)
            ?? CGPoint(x: p.x / view.bounds.width, y: p.y / view.bounds.height)
        focus(nx: dp.x, ny: dp.y)
        showRing(at: p)
        // 对焦时轻震一下，跟系统相机一个手感（看不见画面也能确认「点到了」）
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
    }

    /// 绿圈：画在这一层上（网页画的那圈在真机里被画面盖住，看不见）
    private func showRing(at p: CGPoint) {
        ring?.removeFromSuperlayer()
        let r: CGFloat = 26
        let shape = CAShapeLayer()
        shape.path = UIBezierPath(ovalIn: CGRect(x: p.x - r, y: p.y - r,
                                                 width: r * 2, height: r * 2)).cgPath
        shape.fillColor = UIColor.clear.cgColor
        shape.strokeColor = UIColor(red: 0x35 / 255.0, green: 0xd0 / 255.0,
                                    blue: 0x7f / 255.0, alpha: 1).cgColor
        shape.lineWidth = 1.5
        shape.opacity = 0
        view.layer.addSublayer(shape)
        ring = shape

        let pop = CABasicAnimation(keyPath: "transform.scale")
        pop.fromValue = 1.18
        pop.toValue = 1.0
        pop.duration = 0.18
        let fade = CAKeyframeAnimation(keyPath: "opacity")
        fade.values = [0, 1, 1, 0]
        fade.keyTimes = [0, 0.12, 0.62, 1]
        fade.duration = 0.72
        shape.add(pop, forKey: "pop")
        shape.add(fade, forKey: "fade")
        shape.opacity = 0                     // 动画结束停在全透明

        DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { [weak self] in
            guard let self = self, self.ring === shape else { return }
            shape.removeFromSuperlayer()
            self.ring = nil
        }
    }

    @objc private func toggleTorch() {
        guard let dev = camDev, dev.hasTorch else { return }
        queue.async { [weak self] in
            guard let self = self else { return }
            let on = !(dev.torchMode == .on)
            guard (try? dev.lockForConfiguration()) != nil else { return }
            dev.torchMode = on ? .on : .off
            dev.unlockForConfiguration()
            DispatchQueue.main.async {
                self.torchOn = on
                self.paintTorch(on)
            }
        }
    }

    private func paintTorch(_ on: Bool) {
        torchBtn.tintColor = on
            ? UIColor(red: 1.0, green: 0.83, blue: 0.35, alpha: 1)   // 开着：金色
            : .white
        torchBtn.backgroundColor = UIColor.black.withAlphaComponent(on ? 0.72 : 0.45)
    }

    /// 环境明暗：暗的时候按钮亮着提示可用，亮的时候压暗一点别抢画面（仍然可点）
    private func startLightWatch() {
        stopLightWatch()
        let t = Timer(timeInterval: 1.2, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            // 硬件属性放到采集队列去读，别在主线程读设备状态
            self.queue.async { [weak self] in
                guard let self = self, let dev = self.camDev else { return }
                let dark = dev.exposureTargetOffset < -1.2
                let on = dev.torchMode == .on
                DispatchQueue.main.async {
                    if on { self.paintTorch(true); return }
                    self.torchBtn.alpha = dark ? 1.0 : 0.58   // 亮了压暗一点，但仍看得见按钮
                }
            }
        }
        RunLoop.main.add(t, forMode: .common)
        lightTimer = t
    }

    private func stopLightWatch() {
        lightTimer?.invalidate()
        lightTimer = nil
    }

    // MARK: - 配置

    private func configure(failed: @escaping (String) -> Void) {
        // v1185：stop() 会把预览层和按钮全部摘掉、只留 configured=true（采集会话的输入还在）。
        // 以前这里只补按钮不补画面 —— 于是「关掉再打开」「重拍」「从图标重进」之后就剩一块黑，
        // 网页上那张底图露出来，用户看到的就是「取景框里只有一个图标」。
        // 现在统一走 mountOverlay()：缺什么补什么，画面永远在。
        if configured {
            DispatchQueue.main.async { [weak self] in self?.mountOverlay() }
            resume()
            return
        }
        queue.async { [weak self] in
            guard let self = self else { return }
            // 两路 start 撞在一起时（进页面 + 自愈重试），后一路别再配一遍输入
            if !self.session.inputs.isEmpty {
                DispatchQueue.main.async {
                    self.configured = true
                    self.mountOverlay()
                }
                self.resume()
                return
            }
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
                self.configured = true
                self.mountOverlay()
                self.resume()
            }
        }
    }

    /// 把「画面 + 绿角 + 手电按钮」这套覆盖层补齐（缺哪样补哪样），只在主线程调用
    private func mountOverlay() {
        guard view.bounds.width > 1, view.bounds.height > 1 else { return }
        if preview == nil {
            let l = AVCaptureVideoPreviewLayer(session: session)
            l.videoGravity = .resizeAspectFill
            l.frame = view.bounds
            // 垫到最底：绿角与手电按钮是子视图，后加的图层会压在上面，得让画面先下去
            view.layer.insertSublayer(l, at: 0)
            preview = l
        }
        if cornerBox == nil || cornerBox?.superview == nil {
            let box = CornerBox(frame: view.bounds)
            box.isUserInteractionEnabled = false
            view.addSubview(box)
            cornerBox = box
        }
        if torchBtn.superview == nil {
            view.addSubview(torchBtn)
        }
        layoutTorch()
        if !torchOn { paintTorch(false) }
        startLightWatch()
    }

    private func resume() {
        queue.async { [weak self] in
            guard let self = self else { return }
            if !self.session.isRunning { self.session.startRunning() }
            DispatchQueue.main.async {
                self.isRunning = true
                if self.preview == nil { self.mountOverlay() }   // v1185：会话起来了但画面层丢了，补回来
            }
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
