import UIKit
import WebKit

/// 弱引用转一层：WKUserContentController 会强持有 handler，
/// 直接把 self 注册进去就成环了（VC → webView → configuration → controller → VC）。
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(ucc, didReceive: message)
    }
}

/// 小彩主 iOS 壳：全屏 WKWebView + 首次填服务器地址 + 加载失败可改地址
class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {

    /// 内置默认地址（和安卓包一致；换电脑/换网段后可以在 App 里改）
    static let defaultURL = "http://192.168.0.238:8899/index.html"
    static let serverKey = "ssq.server"

    private var webView: WKWebView!
    private var setupView: UIView?
    private var errorView: UIView?
    /// 首帧保护层：和启动图同色，等网页真正画出来再淡出，去掉中间那一下白闪
    private var bootCover: UIView?

    private var savedURL: String? {
        let s = UserDefaults.standard.string(forKey: Self.serverKey) ?? ""
        return s.isEmpty ? nil : s
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Self.pageColor
        setupWebView()

        if let url = savedURL {
            addBootCover()
            load(url)
        } else {
            showSetup(animated: false)
        }
    }

    /// 网页底色（普通皮肤 #F2F4F8），壳的底色跟它对齐，中间不会露出白
    static let pageColor = UIColor(red: 0xF2 / 255.0, green: 0xF4 / 255.0, blue: 0xF8 / 255.0, alpha: 1)
    /// 启动图底色（LaunchBackground），保护层用它，启动图→网页之间无缝
    static let brandColor = UIColor(red: 0xE1 / 255.0, green: 0x6A / 255.0, blue: 0x3D / 255.0, alpha: 1)

    private func addBootCover() {
        guard bootCover == nil else { return }
        let v = UIView(frame: view.bounds)
        v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        v.backgroundColor = Self.brandColor
        v.isUserInteractionEnabled = false
        view.addSubview(v)
        bootCover = v
    }

    private func hideBootCover() {
        guard let v = bootCover else { return }
        bootCover = nil
        UIView.animate(withDuration: 0.22, animations: { v.alpha = 0 }) { _ in
            v.removeFromSuperview()
        }
    }

    /// 等网页真的画出一帧再撤保护层：两帧 rAF + 80ms，避免 didFinish 之后那一瞬还是白
    private func afterFirstPaint(_ done: @escaping () -> Void) {
        if #available(iOS 14.0, *) {
            let js = "await new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(r,80)})})});return 1"
            webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { _ in done() }
        } else {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.12, execute: done)
        }
    }

    // MARK: - WebView

    private func setupWebView() {
        let conf = WKWebViewConfiguration()
        conf.allowsInlineMediaPlayback = true
        conf.mediaTypesRequiringUserActionForPlayback = []
        conf.websiteDataStore = .default()          // Cookie / localStorage 持久化，登录态能留住

        // 网页 CSS 到位之前，先把 html/body 底色压成页面灰，避免默认白底闪一下
        let early = "document.documentElement.style.backgroundColor='#F2F4F8';" +
                    "(function(){function b(){if(document.body)document.body.style.backgroundColor='#F2F4F8';}" +
                    "b();document.addEventListener('DOMContentLoaded',b);})();"
        conf.userContentController.addUserScript(
            WKUserScript(source: early, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        webView = WKWebView(frame: view.bounds, configuration: conf)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        // 1.7：关掉 WKWebView 自带的边缘左滑返回。网页里已有自己的滑返手势（带预览、能关弹层），
        // 两个手势同时生效时一次左滑会退两层（原生退一层 + 网页 BACK() 再退一层）。
        webView.allowsBackForwardNavigationGestures = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never   // 安全区由网页 CSS 的 env() 处理
        webView.scrollView.bounces = true
        webView.isOpaque = false
        webView.backgroundColor = Self.pageColor
        webView.scrollView.backgroundColor = Self.pageColor
        if #available(iOS 15.0, *) {
            webView.underPageBackgroundColor = Self.pageColor
        }

        let rc = UIRefreshControl()
        rc.addTarget(self, action: #selector(pullRefresh), for: .valueChanged)
        webView.scrollView.refreshControl = rc

        view.addSubview(webView)

        // 滑返截图桥：网页那边闲时发一条 warm，这里把「当前视口」拍成一张位图回传。
        // 手势一开始，网页只平移这张图，DOM 一像素都不重画 —— 那一帧 40~50ms 就没了。
        conf.userContentController.add(WeakScriptHandler(self), name: "swshot")
    }

    // MARK: - 滑返截图桥

    /// 一次只拍一张，没回来的请求直接丢掉（闲时的活，不抢手势的帧）
    private var shotBusy = false
    private var shotLastAt = Date.distantPast

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "swshot",
              let body = message.body as? [String: Any],
              let cmd = body["cmd"] as? String else { return }
        if cmd == "warm" {
            let key = (body["key"] as? String) ?? ""
            // 节流：0.18s 内不再拍第二张。
            // 原先是 0.55s —— 网页那边还有 700ms 一道，两道叠起来滚动停下要等近 1 秒才有新图，
            // 用户滚完立刻往回划，永远拿不到「对得上这一屏」的那张，只能退回搬节点的老路。
            // 现在网页侧基本不拦，节奏全交给这里：0.18s 足够拍完一张（实测 20~40ms）。
            if shotBusy || Date().timeIntervalSince(shotLastAt) < 0.18 { return }
            captureShot(key: key)
        }
    }

    private func captureShot(key: String) {
        shotBusy = true
        shotLastAt = Date()
        let cfg = WKSnapshotConfiguration()
        // 只拍可视区（bounds 坐标，点为单位），和用户此刻看到的画面一一对应
        cfg.rect = CGRect(origin: .zero, size: webView.bounds.size)
        // v1.9：按物理像素拍。
        // 原来写的是 bounds.width * 0.8 —— bounds 是「点」（393），拍出来只有 314px 宽，
        // 被铺到 1320px 宽的屏幕上等于放大 4 倍，字全是虚的。改成点数 × 屏幕倍率 × 0.9，
        // 393 → 约 1060px，拖动时看到的就是屏幕上本来那张脸。
        let scale = UIScreen.main.scale
        cfg.snapshotWidth = NSNumber(value: Double(webView.bounds.width) * Double(scale) * 0.9)
        webView.takeSnapshot(with: cfg) { [weak self] image, error in
            guard let self = self else { return }
            self.shotBusy = false
            guard error == nil, let img = image,
                  let data = img.jpegData(compressionQuality: 0.62) else { return }
            let b64 = data.base64EncodedString()
            // key 只可能是 navKey()+滚动位置（字母数字和 | @ -），仍清掉引号反斜杠兜底，
            // 不引 JSONSerialization —— 它对 Optional<Data> 做 flatMap 会按字节展开，编译不过。
            var safeKey = key
            for bad in ["\\", "\"", "'", "\n", "\r"] {
                safeKey = safeKey.replacingOccurrences(of: bad, with: "")
            }
            let js = "window.__swShotSet && window.__swShotSet('\(safeKey)','\(b64)')"
            self.webView.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    deinit {
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "swshot")
    }

    @objc private func pullRefresh() {
        webView.reload()
    }

    private func load(_ raw: String) {
        guard let url = Self.normalize(raw) else { return }
        webView.load(URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 20))
    }

    /// 允许用户只填 IP / IP:端口，自动补协议和 /index.html
    static func normalize(_ raw: String) -> URL? {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !s.isEmpty else { return nil }
        if !s.lowercased().hasPrefix("http://") && !s.lowercased().hasPrefix("https://") {
            s = "http://" + s
        }
        if var c = URLComponents(string: s) {
            if c.path.isEmpty || c.path == "/" { c.path = "/index.html" }
            return c.url
        }
        return URL(string: s)
    }

    // MARK: - 首次填地址

    private func showSetup(animated: Bool = true) {
        errorView?.removeFromSuperview(); errorView = nil
        if setupView != nil { return }

        let box = UIView(frame: view.bounds)
        box.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        box.backgroundColor = .white

        let title = UILabel()
        title.text = "填服务器地址"
        title.font = .systemFont(ofSize: 22, weight: .semibold)
        title.textAlignment = .center
        title.translatesAutoresizingMaskIntoConstraints = false

        let tip = UILabel()
        tip.text = "和电脑上的服务地址一致即可，填完以后不用再填。\n例：http://192.168.0.238:8899/index.html"
        tip.font = .systemFont(ofSize: 13)
        tip.textColor = .secondaryLabel
        tip.numberOfLines = 0
        tip.textAlignment = .center
        tip.translatesAutoresizingMaskIntoConstraints = false

        let field = UITextField()
        field.placeholder = Self.defaultURL
        field.text = savedURL ?? Self.defaultURL
        field.borderStyle = .roundedRect
        field.keyboardType = .URL
        field.autocapitalizationType = .none
        field.autocorrectionType = .no
        field.clearButtonMode = .whileEditing
        field.returnKeyType = .go
        field.translatesAutoresizingMaskIntoConstraints = false
        field.addTarget(self, action: #selector(fieldChanged(_:)), for: .editingChanged)

        let btn = UIButton(type: .system)
        btn.setTitle("进入小彩主", for: .normal)
        btn.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        btn.setTitleColor(.white, for: .normal)
        btn.backgroundColor = UIColor(red: 0.93, green: 0.45, blue: 0.13, alpha: 1)
        btn.layer.cornerRadius = 12
        btn.translatesAutoresizingMaskIntoConstraints = false
        btn.heightAnchor.constraint(equalToConstant: 50).isActive = true
        btn.addTarget(self, action: #selector(commitSetup), for: .touchUpInside)

        [title, tip, field, btn].forEach { box.addSubview($0) }
        view.addSubview(box)

        NSLayoutConstraint.activate([
            title.centerYAnchor.constraint(equalTo: box.centerYAnchor, constant: -120),
            title.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24),
            title.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24),

            tip.topAnchor.constraint(equalTo: title.bottomAnchor, constant: 10),
            tip.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24),
            tip.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24),

            field.topAnchor.constraint(equalTo: tip.bottomAnchor, constant: 24),
            field.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24),
            field.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24),
            field.heightAnchor.constraint(equalToConstant: 46),

            btn.topAnchor.constraint(equalTo: field.bottomAnchor, constant: 16),
            btn.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24),
            btn.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24)
        ])

        self.setupField = field
        self.setupButton = btn
        setupView = box
        if animated { box.alpha = 0; UIView.animate(withDuration: 0.2) { box.alpha = 1 } }
    }

    private var setupField: UITextField?
    private var setupButton: UIButton?

    @objc private func fieldChanged(_ tf: UITextField) {
        setupButton?.alpha = (tf.text ?? "").isEmpty ? 0.5 : 1
    }

    @objc private func commitSetup() {
        let raw = (setupField?.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let s = raw.isEmpty ? Self.defaultURL : raw
        guard let u = Self.normalize(s) else {
            let a = UIAlertController(title: "地址不对", message: "填成 http://IP:端口/index.html 这样", preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "好", style: .default))
            present(a, animated: true)
            return
        }
        UserDefaults.standard.set(u.absoluteString, forKey: Self.serverKey)
        hideSetup()
        load(u.absoluteString)
    }

    private func hideSetup() {
        setupView?.removeFromSuperview()
        setupView = nil
        setupField = nil
        setupButton = nil
    }

    // MARK: - 加载失败兜底

    private func showError(_ text: String) {
        errorView?.removeFromSuperview()

        let box = UIView(frame: view.bounds)
        box.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        box.backgroundColor = .white

        let title = UILabel()
        title.text = "打不开这个地址"
        title.font = .systemFont(ofSize: 20, weight: .semibold)
        title.textAlignment = .center
        title.translatesAutoresizingMaskIntoConstraints = false

        let msg = UILabel()
        msg.text = text + "\n\n地址：" + (savedURL ?? "")
        msg.font = .systemFont(ofSize: 13)
        msg.textColor = .secondaryLabel
        msg.numberOfLines = 0
        msg.textAlignment = .center
        msg.translatesAutoresizingMaskIntoConstraints = false

        let retry = UIButton(type: .system)
        retry.setTitle("重新加载", for: .normal)
        retry.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        retry.setTitleColor(.white, for: .normal)
        retry.backgroundColor = UIColor(red: 0.93, green: 0.45, blue: 0.13, alpha: 1)
        retry.layer.cornerRadius = 12
        retry.translatesAutoresizingMaskIntoConstraints = false
        retry.heightAnchor.constraint(equalToConstant: 50).isActive = true
        retry.addTarget(self, action: #selector(retryTap), for: .touchUpInside)

        let change = UIButton(type: .system)
        change.setTitle("换一个地址", for: .normal)
        change.titleLabel?.font = .systemFont(ofSize: 16)
        change.translatesAutoresizingMaskIntoConstraints = false
        change.heightAnchor.constraint(equalToConstant: 44).isActive = true
        change.addTarget(self, action: #selector(changeAddress), for: .touchUpInside)

        [title, msg, retry, change].forEach { box.addSubview($0) }
        view.addSubview(box)
        errorView = box

        NSLayoutConstraint.activate([
            title.centerYAnchor.constraint(equalTo: box.centerYAnchor, constant: -70),
            title.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24),
            title.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24),

            msg.topAnchor.constraint(equalTo: title.bottomAnchor, constant: 12),
            msg.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 28),
            msg.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -28),

            retry.topAnchor.constraint(equalTo: msg.bottomAnchor, constant: 24),
            retry.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24),
            retry.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24),

            change.topAnchor.constraint(equalTo: retry.bottomAnchor, constant: 8),
            change.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24),
            change.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24)
        ])
    }

    @objc private func retryTap() {
        errorView?.removeFromSuperview(); errorView = nil
        addBootCover()
        if let u = savedURL { load(u) } else { showSetup() }
    }

    @objc private func changeAddress() {
        errorView?.removeFromSuperview(); errorView = nil
        hideSetup()
        showSetup()
    }

    // MARK: - WKNavigationDelegate

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.refreshControl?.endRefreshing()
        // 页面首帧已经画好，再淡出保护层：启动图 → 页面，中间不再闪白
        afterFirstPaint { [weak self] in
            self?.hideBootCover()
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        webView.scrollView.refreshControl?.endRefreshing()
        hideBootCover()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        webView.scrollView.refreshControl?.endRefreshing()
        let ns = error as NSError
        if ns.code == NSURLErrorCancelled { return }
        hideBootCover()
        showError("连不上：\(ns.localizedDescription)")
    }

    // MARK: - WKUIDelegate

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = navigationAction.request.url { webView.load(URLRequest(url: u)) }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "好", style: .default) { _ in completionHandler() })
        present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler(true) })
        present(a, animated: true)
    }
}
