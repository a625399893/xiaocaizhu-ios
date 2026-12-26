import UIKit
import WebKit

/// 小彩主 iOS 壳：全屏 WKWebView + 首次填数据服务地址
/// v1160：网页（index.html / app.js / style.css + 核心素材）打进 App 包里，用 file:// 加载，
/// 不再依赖局域网地址打开页面；服务器地址只用来取数据与接口（api/*、data/*）。
class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {

    /// 内置默认数据服务地址（换电脑/换网段后可以在 App 里改）
    static let defaultURL = "https://xiaocaizhu.online"
    static let serverKey = "ssq.server"

    private var webView: WKWebView!
    private var setupView: UIView?
    private var errorView: UIView?
    /// 1.38：拍票页取景框里的实时预览（叠在 WKWebView 之上）
    private var ticketCam: TicketCamera?

    /// App 包里的页面入口
    private var webIndexURL: URL? {
        Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web")
    }

    /// v1939：壳版本号（1.9.39 起与网页/安卓同号）—— 网页用它显示「设置 → 版本更新」并按它比对更新
    private var verString: String {
        (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String) ?? "1.0"
    }

    /// 真实顶部安全区（状态栏 / 刘海 / 灵动岛）；viewDidLoad 阶段布局还没完成时退回窗口的 insets
    private func safeTop() -> CGFloat {
        if view.safeAreaInsets.top > 0 { return view.safeAreaInsets.top }
        if let w = view.window, w.safeAreaInsets.top > 0 { return w.safeAreaInsets.top }
        let ws = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
        return ws.first(where: { $0.isKeyWindow })?.safeAreaInsets.top ?? 0
    }

    private func safeBottom() -> CGFloat {
        if view.safeAreaInsets.bottom > 0 { return view.safeAreaInsets.bottom }
        return view.window?.safeAreaInsets.bottom ?? 0
    }

    /// v1939：壳内标记 + 版本 + 真安全区，文档开始前注入（网页首帧读 __XCZ_SAT__，设置页读 __XCZ_VER__）
    private func appMarkJS() -> String {
        let top = safeTop(), bot = safeBottom()
        return "window.__XCZ_APP__ = 1; window.__XCZ_SW = 1; window.__XCZ_OS__ = \"ios\"; "
            + "window.__XCZ_VER__ = \"\(verString)\"; "
            + String(format: "window.__XCZ_SAT__ = \"%.1fpx\"; window.__XCZ_SAB__ = \"%.1fpx\";", top, bot)
    }

    /// 已保存的数据服务地址（老版本存的是 .../index.html，只取 scheme://host:port）
    private var savedBase: String? {
        let s = UserDefaults.standard.string(forKey: Self.serverKey) ?? ""
        return s.isEmpty ? nil : Self.normalizeBase(s)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.957, green: 0.969, blue: 1.0, alpha: 1) // #F4F7FF 网页底色，减少首帧闪白
        setupWebView()
        // v1185b：滑返时同帧收起取景画面（详见下面的 onSwipeBackPan）
        view.addGestureRecognizer(swipeBackPan)

        // v1170：开奖提醒走本地通知，开关状态存在壳里
        Notifier.shared.prepare()
        NotificationCenter.default.addObserver(self, selector: #selector(becameActive),
                                              name: UIApplication.didBecomeActiveNotification, object: nil)

        // v1172：先探一下「存的那个数据地址还通不通」再决定进页面还是让人改地址。
        // 电脑换了网段/IP 之后，地址就失效了，网页会一直卡在加载中 —— 这不是页面坏了。
        if let b = savedBase {
            probe(b) { [weak self] ok in
                guard let self = self else { return }
                if ok {
                    self.hideSetup()
                    self.loadLocalPage()
                } else {
                    self.showSetup(animated: true, reason: "数据服务没连上（\(b)）。电脑重启或换网段后 IP 会变，填新的再进。")
                }
            }
        } else {
            // v1918：首次打开不再让人填地址，直接进页面（数据走内置 https 默认地址；
            // 服务端不通时由 app.js 回落到包内冷数据）。想改地址仍在页面内的设置里改。
            hideSetup()
            loadLocalPage()
        }
    }

    /// 探活：拿得到 app_data.json 就算通（4 秒超时，失败再给一次机会）
    private func probe(_ base: String, tries: Int = 2, done: @escaping (Bool) -> Void) {
        guard let u = URL(string: base + "/data/app_data.json") else { done(false); return }
        var req = URLRequest(url: u)
        req.timeoutInterval = 4
        req.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: req) { data, resp, _ in
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            let ok = code == 200 && (data?.count ?? 0) > 0
            DispatchQueue.main.async {
                if ok || tries <= 1 { done(ok) }
                else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { self.probe(base, tries: tries - 1, done: done) } }
            }
        }.resume()
    }

    @objc private func becameActive() {
        // 用户可能刚从设置里把通知打开/关掉，回来对齐一次
        Notifier.shared.prepare()
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "xczalert")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "xczocr")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "xczserver")
    }

    // MARK: - WebView

    private func setupWebView() {
        let conf = WKWebViewConfiguration()
        conf.allowsInlineMediaPlayback = true
        conf.mediaTypesRequiringUserActionForPlayback = []
        conf.websiteDataStore = .default()          // Cookie / localStorage 持久化，登录态能留住
        // v1939：与安卓壳对齐 —— UA 追加 XiaoCaiZhuApp/<版本>（网页据此认壳、首帧垫状态栏高度、读当前版本）
        conf.applicationNameForUserAgent = "XiaoCaiZhuApp/\(verString)"

        // v1142：给网页打个「我在 App 壳里」的标记。iOS 的 WKWebView 既没有 `; wv)` 也没有
        // navigator.standalone，网页靠 UA 认不出壳，会把「下载 App」浮标一起画出来。
        // v1149：顺带打 __XCZ_SW，告诉网页「这个壳开着系统左缘返回手势」，网页把左缘 24px 让给系统。
        // v1923：图标值改回 1 —— 系统左缘返回手势重新打开（见下面 allowsBackForwardNavigationGestures）。
        // 依据：网页侧现在「每页一条历史」已经量过（20 轮连点+返回，退两层 0 次），
        // 系统退一格正好落一页；覆盖层开着时那一次 pop 由网页吃掉并补回一条，只关层不翻页。
        // 手感问题（用户 2026-12-26：跟手没了 / 闪 / 卡 / 位移）根因就是原来这条路上
        // 系统那层 120Hz 原生交互动画被换成了 JS 绘制。
        // v1160：__XCZ_BASE 由 applyScripts 在每次载入前按当前地址重设。
        let appMark = WKUserScript(source: appMarkJS(),
                                  injectionTime: .atDocumentStart,
                                  forMainFrameOnly: true)
        conf.userContentController.addUserScript(appMark)
        // v1170：网页的「开奖提醒」开关直接驱动本地通知（网页自己那套页面内提醒在壳里不再重复弹）
        conf.userContentController.add(self, name: "xczalert")
        // v1171：拍票查奖改走系统相机 + Vision 文字识别（网页那边的 Tesseract 只做兜底）
        conf.userContentController.add(self, name: "xczocr")
        // v1172：网页「我的 → 数据服务地址」可以调起壳里的地址设置页，IP 变了不用重装
        conf.userContentController.add(self, name: "xczserver")
        // 1.38：拍票页的取景框里放实时画面（start / rect / shoot / stop 四条动作）
        conf.userContentController.add(self, name: "xczcam")

        webView = WKWebView(frame: view.bounds, configuration: conf)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        // v1923：系统左缘返回手势重新打开。
        // 分工：贴左缘的「页面级返回」交给系统（原生交互动画、可中断、不闪不卡）；
        // 覆盖层打开时网页不把左缘让出去（peek 的 kind 不是 back），仍由网页关层；
        // 屏幕中间的横滑照旧走网页自己那套。
        // 想退回 1.9.22 的行为：这行改回 false，并把上面/下面的 __XCZ_SW 改回 0。
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never   // 安全区由网页 CSS 的 env() / 壳注入的 --sat/--sab 处理
        // v1925：禁用 WKWebView 的纵向回弹 —— 壳内长页下拉露出白块、还会抢走走势表内部滚动的手势；
        // 1.9.25 起由 CI 补丁改，1.9.39 直接写进源码（CI 只校验，不再打补丁）。
        webView.scrollView.bounces = false
        webView.scrollView.alwaysBounceVertical = false
        webView.isOpaque = false
        let pageBg = UIColor(red: 0.957, green: 0.969, blue: 1.0, alpha: 1) // #F4F7FF
        webView.backgroundColor = pageBg
        webView.scrollView.backgroundColor = pageBg
        if #available(iOS 15.0, *) { webView.underPageBackgroundColor = pageBg }

        view.addSubview(webView)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        injectInsets()
    }

    /// v1939：把真实安全区写给网页（--sat/--sab）。iOS 上 CSS env() 本来可用，但 UA 带 XiaoCaiZhuApp 后
    /// index.html 首帧会先用兜底 32px，这里在布局 / 加载完成时用 safeAreaInsets 覆盖成真值（灵动岛 59 / 刘海 47 / SE 20）。
    private func injectInsets() {
        guard let wv = webView else { return }
        let top = safeTop(), bot = safeBottom()
        if top <= 0 && bot <= 0 { return }
        let js = String(format: "(function(){try{var h=document.documentElement;if(!h)return;h.classList.add('ios-shell');h.style.setProperty('--sat','%.1fpx');h.style.setProperty('--sab','%.1fpx');}catch(e){}})()", top, bot)
        wv.evaluateJavaScript(js, completionHandler: nil)
    }

    /// 只保留 scheme://host[:port]，其余路径一律丢掉
    static func normalizeBase(_ raw: String) -> String? {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !s.isEmpty else { return nil }
        if s.lowercased().hasPrefix("//") { s = "http:" + s }
        if !s.lowercased().hasPrefix("http://") && !s.lowercased().hasPrefix("https://") {
            s = "http://" + s
        }
        guard let c = URLComponents(string: s), let host = c.host, !host.isEmpty else { return nil }
        var out = (c.scheme ?? "http") + "://" + host
        if let p = c.port { out += ":\(p)" }
        return out
    }

    /// 每次载入前把「数据服务地址」塞给网页（app.js 里据此把 api/*、data/* 挂到服务端）
    private func applyScripts(base: String?) {
        let uc = webView.configuration.userContentController
        uc.removeAllUserScripts()
        uc.addUserScript(WKUserScript(source: appMarkJS(),
                                      injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let b = base, !b.isEmpty {
            let q = b.replacingOccurrences(of: "\\", with: "\\\\")
                     .replacingOccurrences(of: "\"", with: "\\\"")
            uc.addUserScript(WKUserScript(source: "window.__XCZ_BASE = \"\(q)\";",
                                          injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        // v1170：把提醒开关的真实状态交给网页，页面首次渲染时开关就是对的
        uc.addUserScript(WKUserScript(source: "window.__XCZ_AL = \(Notifier.shared.isOn ? 1 : 0);",
                                      injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // v1171：告诉网页「拍照走原生」—— 有这条，网页的红色快门按钮就直接调系统相机
        uc.addUserScript(WKUserScript(source: "window.__XCZ_OCR = 1;",
                                      injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    /// 把「提醒现在到底是开是关」写回网页：1 开 / 0 关 / 2 权限被拒
    private func pushAlertState(_ n: Int) {
        let js = "window.__XCZ_AL = \(n == 1 ? 1 : 0);"
            + "try { window.XCZ_AL_RESULT && window.XCZ_AL_RESULT(\(n)); } catch (e) {}"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    // MARK: - 网页 → 壳：开奖提醒 / 拍票识别

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        switch message.name {
        case "xczalert": handleAlert(body)
        case "xczocr": handleOcr(body)
        case "xczserver": handleServer(body)
        case "xczcam": handleCam(body)
        default: break
        }
    }

    /// v1172：网页要求改数据地址 → 顶出设置页（预填当前值）
    private func handleServer(_ body: [String: Any]) {
        guard (body["act"] as? String) ?? "" == "open" else { return }
        showSetup(animated: true, reason: "改完点「进入小彩主」就会用新地址重新拉数据。", canCancel: true)
    }

    private func handleAlert(_ body: [String: Any]) {
        switch (body["act"] as? String) ?? "" {
        case "set":
            let want = (body["on"] as? Bool) ?? false
            if !want {
                Notifier.shared.setEnabled(false) { _ in self.pushAlertState(0) }
            } else {
                Notifier.shared.setEnabled(true) { ok in self.pushAlertState(ok ? 1 : 2) }
            }
        case "test":
            Notifier.shared.test()
        case "once":
            // 首页倒计时卡的「设置提醒」：只为下一期排一条
            let ms = (body["at"] as? Double) ?? 0
            let issue = (body["issue"] as? String) ?? ""
            let min = (body["min"] as? Int) ?? 5
            guard ms > 0 else { return }
            Notifier.shared.scheduleOnce(at: Date(timeIntervalSince1970: ms / 1000.0),
                                         issue: issue.isEmpty ? "下一期" : issue,
                                         minutes: min) { ok in
                if !ok { self.pushAlertState(2) }
            }
        case "onceoff":
            Notifier.shared.cancelOnce()
        default:
            break
        }
    }

    // MARK: - 1.38：拍票页取景框里的实时画面

    /// v1185b：滑返时同帧把取景画面收掉。
    /// 取景画面是独立的一层，不跟着网页内容走；网页那边虽然也会发 hide，
    /// 但 JS → 原生 要等主线程轮转，真机上仍能看到画面「定在原地」那一下。
    /// 这里用原生手势兜底：手指一横过来就藏，藏的是同一进程里的视图，当帧生效。
    private lazy var swipeBackPan: UIPanGestureRecognizer = {
        let g = UIPanGestureRecognizer(target: self, action: #selector(onSwipeBackPan(_:)))
        g.delegate = self
        g.cancelsTouchesInView = false
        g.delaysTouchesBegan = false
        return g
    }()

    @objc private func onSwipeBackPan(_ g: UIPanGestureRecognizer) {
        guard let cam = ticketCam, cam.view.superview != nil else { return }
        switch g.state {
        case .began, .changed:
            let t = g.translation(in: view)
            guard t.x > 0, abs(t.x) > abs(t.y) else { return }       // 只认向右（返回方向）的横滑
            let p = g.location(in: view)
            let p0 = CGPoint(x: p.x - t.x, y: p.y - t.y)
            guard !cam.view.frame.contains(p0) else { return }        // 框内起手翻不了页，别闪画面
            if !cam.view.isHidden { cam.setVisible(false) }
        case .ended, .cancelled, .failed:
            // 没滑够会回弹，网页那边会发 show；这里再兜一层：人还在拍票页就把画面露回来
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.42) { [weak self] in
                guard let self = self, let c = self.ticketCam, c.view.superview != nil else { return }
                self.webView.evaluateJavaScript(
                    "(function(){try{var e=document.getElementById('tkScan');"
                    + "return !!(e&&e.className.indexOf('live')>=0)}catch(x){return false}})()"
                ) { r, _ in
                    if (r as? Bool) == true, c.view.isHidden { c.setVisible(true) }
                }
            }
        default:
            break
        }
    }

    private func handleCam(_ body: [String: Any]) {
        switch (body["act"] as? String) ?? "" {
        case "start":
            guard let q = body["rect"] as? [String: Any] else { return }
            var f = CGRect(x: num(q, "x"), y: num(q, "y"),
                           width: num(q, "w"), height: num(q, "h"))
            f.origin.x += webView.frame.minX
            f.origin.y += webView.frame.minY
            let c = ticketCam ?? TicketCamera()
            ticketCam = c
            if c.view.superview == nil { view.addSubview(c.view) }
            c.setFrame(f)
            c.start(denied: { [weak self] in
                self?.webView.evaluateJavaScript(
                    "try{window.XCZ_CAM_STATE&&window.XCZ_CAM_STATE('denied')}catch(e){}",
                    completionHandler: nil)
            }, failed: { [weak self] msg in
                let q = msg.replacingOccurrences(of: "\\", with: "\\\\")
                           .replacingOccurrences(of: "'", with: "\\'")
                self?.webView.evaluateJavaScript(
                    "try{window.XCZ_CAM_STATE&&window.XCZ_CAM_STATE('\(q)')}catch(e){}",
                    completionHandler: nil)
            })
        case "rect":
            guard let c = ticketCam, let q = body["rect"] as? [String: Any] else { return }
            var f = CGRect(x: num(q, "x"), y: num(q, "y"),
                           width: num(q, "w"), height: num(q, "h"))
            f.origin.x += webView.frame.minX
            f.origin.y += webView.frame.minY
            c.setFrame(f)
        case "shoot":
            guard let c = ticketCam else { return }
            c.shoot { [weak self] img in
                guard let self = self else { return }
                guard let img = img else {
                    self.webView.evaluateJavaScript(
                        "try{window.XCZ_CAM_STATE&&window.XCZ_CAM_STATE('这一下没拍成，再点一次')}catch(e){}",
                        completionHandler: nil)
                    return
                }
                TicketScanner.shared.process(img) { lines, photo, issue, err in
                    self.pushOcr(lines: lines, photo: photo, issue: issue, error: err)
                }
            }
        case "stop":
            ticketCam?.stop()
            ticketCam?.view.removeFromSuperview()
            ticketCam = nil
        case "hide":
            ticketCam?.setVisible(false)
        case "show":
            ticketCam?.setVisible(true)
        case "focus":
            // nx / ny 是取景框内的相对坐标（0~1），网页那边算好再发，避免这里再换算一遍
            guard let c = ticketCam else { return }
            c.focus(nx: num(body, "nx"), ny: num(body, "ny"))
        case "torch":
            guard let c = ticketCam else { return }
            let on = num(body, "on") > 0.5
            let ok = c.setTorch(on)
            self.webView.evaluateJavaScript(
                "try{window.XCZ_CAM_TORCH&&window.XCZ_CAM_TORCH(\(ok && on ? 1 : 0),\(ok ? 1 : 0))}catch(e){}",
                completionHandler: nil)
        default:
            break
        }
    }

    private func num(_ q: [String: Any], _ k: String) -> CGFloat {
        CGFloat((q[k] as? NSNumber)?.doubleValue ?? 0)
    }

    /// v1171：网页要求拍照/选图 → 系统相机 → Vision 识别 → 结果回填网页
    private func handleOcr(_ body: [String: Any]) {
        switch (body["act"] as? String) ?? "" {
        case "scan":
            let mode = (body["mode"] as? String) ?? "camera"
            TicketScanner.shared.scan(from: self, mode: mode) { [weak self] lines, photo, issue, err in
                self?.pushOcr(lines: lines, photo: photo, issue: issue, error: err)
            }
        case "redo":
            TicketScanner.shared.redo { [weak self] lines, photo, issue, err in
                self?.pushOcr(lines: lines, photo: photo, issue: issue, error: err)
            }
        default:
            break
        }
    }

    /// 把识别结果写成一次 JS 调用：window.XCZ_OCR_RESULT({lines:[{t:...}], photo:"data:...", issue:"...", err:"..."})
    private func pushOcr(lines: [String]?, photo: String?, issue: String?, error: String?) {
        var payload: [String: Any] = [:]
        if let lines = lines { payload["lines"] = lines.map { ["t": $0] } }
        if let photo = photo, !photo.isEmpty { payload["photo"] = photo }
        if let issue = issue, !issue.isEmpty { payload["issue"] = issue }
        if let error = error { payload["err"] = error }
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
              let json = String(data: data, encoding: .utf8) else { return }
        let js = "try { window.XCZ_OCR_RESULT && window.XCZ_OCR_RESULT(\(json)); } catch (e) {}"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    /// v1160：载入 App 包内的页面（不再走 http 打开网页）
    private func loadLocalPage() {
        guard let idx = webIndexURL else {
            showError("App 里的页面资源没打进包（打包配置问题，请反馈）")
            return
        }
        if let e = errorView { e.removeFromSuperview(); errorView = nil }
        applyScripts(base: savedBase ?? Self.normalizeBase(Self.defaultURL))
        webView.loadFileURL(idx, allowingReadAccessTo: idx.deletingLastPathComponent())
    }

    // MARK: - 填地址（首次 / 地址失效后重填）

    private func showSetup(animated: Bool = true, reason: String? = nil, canCancel: Bool = false) {
        errorView?.removeFromSuperview(); errorView = nil
        if setupView != nil { hideSetup() }

        let box = UIView(frame: view.bounds)
        box.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        box.backgroundColor = .white

        let title = UILabel()
        title.text = reason == nil ? "填数据服务地址" : "数据服务连不上"
        title.font = .systemFont(ofSize: 22, weight: .semibold)
        title.textAlignment = .center
        title.translatesAutoresizingMaskIntoConstraints = false

        let tip = UILabel()
        tip.text = reason ?? "页面已经在 App 里，这里只填拿数据用的服务地址（和电脑上的一致即可）。"
        tip.font = .systemFont(ofSize: 13)
        tip.textColor = .secondaryLabel
        tip.numberOfLines = 0
        tip.textAlignment = .center
        tip.translatesAutoresizingMaskIntoConstraints = false

        let hint = UILabel()
        hint.text = "在电脑上跑 push_server.py 的那个窗口里能看到当前地址，形如 http://192.168.x.x:8899（手机和电脑要在同一个 Wi-Fi）"
        hint.font = .systemFont(ofSize: 12)
        hint.textColor = .tertiaryLabel
        hint.numberOfLines = 0
        hint.textAlignment = .center
        hint.translatesAutoresizingMaskIntoConstraints = false

        let field = UITextField()
        field.placeholder = Self.defaultURL
        field.text = savedBase ?? Self.defaultURL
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

        // 从网页「我的」调出来的，要有路退回去（首次进来时下面没有页面，就不给）
        let back = UIButton(type: .system)
        back.setTitle("先不换，退出", for: .normal)
        back.titleLabel?.font = .systemFont(ofSize: 15)
        back.translatesAutoresizingMaskIntoConstraints = false
        back.heightAnchor.constraint(equalToConstant: 40).isActive = true
        back.addTarget(self, action: #selector(closeSetup), for: .touchUpInside)
        back.isHidden = !canCancel

        [title, tip, field, btn, hint, back].forEach { box.addSubview($0) }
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
            btn.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24),

            hint.topAnchor.constraint(equalTo: btn.bottomAnchor, constant: 14),
            hint.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 32),
            hint.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -32),

            back.topAnchor.constraint(equalTo: hint.bottomAnchor, constant: 10),
            back.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24),
            back.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24)
        ])

        self.setupField = field
        self.setupButton = btn
        setupView = box
        if animated { box.alpha = 0; UIView.animate(withDuration: 0.2) { box.alpha = 1 } }
    }

    /// 从「我的」调出来的设置页，退出就把下面已经打开的页面露出来
    @objc private func closeSetup() {
        hideSetup()
        if errorView != nil { errorView?.removeFromSuperview(); errorView = nil }
    }

    private var setupField: UITextField?
    private var setupButton: UIButton?

    @objc private func fieldChanged(_ tf: UITextField) {
        setupButton?.alpha = (tf.text ?? "").isEmpty ? 0.5 : 1
    }

    @objc private func commitSetup() {
        let raw = (setupField?.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let s = raw.isEmpty ? Self.defaultURL : raw
        guard let base = Self.normalizeBase(s) else {
            let a = UIAlertController(title: "地址不对", message: "填成 http://IP:端口 这样", preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "好", style: .default))
            present(a, animated: true)
            return
        }
        UserDefaults.standard.set(base, forKey: Self.serverKey)
        hideSetup()
        // 改完先验一遍：地址填错（比如填了上个月那个 IP）就别让人白等一次加载
        probe(base) { [weak self] ok in
            guard let self = self else { return }
            self.loadLocalPage()
            if !ok {
                self.showSetup(animated: true,
                               reason: "这个地址还是连不上（\(base)）。确认电脑上 push_server.py 在跑，并且手机和电脑连的是同一个 Wi-Fi。",
                               canCancel: true)
            }
        }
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
        title.text = "打不开"
        title.font = .systemFont(ofSize: 20, weight: .semibold)
        title.textAlignment = .center
        title.translatesAutoresizingMaskIntoConstraints = false

        let msg = UILabel()
        msg.text = text + "\n\n数据地址：" + (savedBase ?? "（未设置）")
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
        if savedBase != nil { loadLocalPage() } else { showSetup() }
    }

    @objc private func changeAddress() {
        errorView?.removeFromSuperview(); errorView = nil
        hideSetup()
        showSetup()
    }

    // MARK: - WKNavigationDelegate

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        injectInsets()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let ns = error as NSError
        if ns.code == NSURLErrorCancelled { return }
        showError("连不上：\(ns.localizedDescription)")
    }

    // MARK: - WKUIDelegate

    /// v1939：App Store / 系统外部链接交给系统打开（apps.apple.com、itunes.apple.com、itms-apps 直接唤起 App Store），
    /// 不在壳内 WKWebView 里加载。网页的「去 App Store 更新」按钮走这里。
    private func openExternally(_ url: URL) -> Bool {
        let s = (url.scheme ?? "").lowercased()
        let host = (url.host ?? "").lowercased()
        let store = host == "apps.apple.com" || host.hasSuffix(".apps.apple.com")
            || host == "itunes.apple.com" || host.hasSuffix(".itunes.apple.com")
            || s == "itms-apps" || s == "itms-services"
        if store {
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
            return true
        }
        if s != "http" && s != "https" && s != "file" && s != "about" && s != "data" && s != "blob" {
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
            return true
        }
        return false
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let u = navigationAction.request.url, openExternally(u) {
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = navigationAction.request.url {
            if openExternally(u) { return nil }
            webView.load(URLRequest(url: u))
        }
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

// v1185b：滑返兜底手势要跟 WKWebView 自己的横向手势同时识别，否则抢不过它
extension WebViewController: UIGestureRecognizerDelegate {
    func gestureRecognizer(_ g: UIGestureRecognizer,
                           shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
        return true
    }
}
