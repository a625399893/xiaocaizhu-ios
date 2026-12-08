import UIKit
import Vision
import AVFoundation
import PhotosUI

/// v1173：拍票查奖的原生取景与识别。
///
/// 网页那套 Tesseract 在手机上要跑好几秒、对反光/倾斜的纸质票识别率一般；
/// iOS 自带的 Vision 文字识别又快又准，也不需要再背一份语言包。
/// 这里只在「壳里」生效：网页探测到 `xczocr` 桥就改走它，探测不到仍旧退回网页识别。
///
/// 实票（斜着拍、有反光、号码密）常常被读错一位两位，所以这一版不再「只看数字够不够多」，
/// 而是靠票面本身的硬约束把关：红球 6 个、1-33 且严格升序，蓝球在「-」后面、1-16。
///   1) 每行要 3 个候选，挑第一个能解析成合法一注的；
///   2) 一行都解析不出来时，把这一行从原图裁出来放大 3 倍再认一次；
///   3) 还不行才原样交给网页，最终由人手工补。
final class TicketScanner: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate, PHPickerViewControllerDelegate {

    static let shared = TicketScanner()

    typealias Done = (_ lines: [String]?, _ photo: String?, _ issue: String?, _ error: String?) -> Void

    private weak var host: UIViewController?
    private var onDone: Done?
    private var busy = false
    private var lastImage: UIImage?

    /// 调起系统相机 / 相册，选完就地识别。
    /// - mode: "camera" 拍照、"library" 相册；没有相机（模拟器/权限受限）时自动落到相册
    func scan(from vc: UIViewController, mode: String, done: @escaping Done) {
        guard !busy else { done(nil, nil, nil, "正在识别，请稍等"); return }
        // 相机权限被手动关掉时，直接 present 只会得到黑屏取景；先提示去设置，同时给一个走相册的路
        if mode == "camera" {
            let camSt = AVCaptureDevice.authorizationStatus(for: .video)
            if camSt == .denied || camSt == .restricted {
                let a = UIAlertController(
                    title: camSt == .restricted ? "这台设备用不了相机" : "相机权限没开",
                    message: "到「设置 → 小彩主 → 相机」里允许，就能直接拍票；现在也可以先用相册里的票面照片。",
                    preferredStyle: .alert)
                a.addAction(UIAlertAction(title: "去设置", style: .default) { _ in
                    if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) }
                })
                a.addAction(UIAlertAction(title: "用相册", style: .default) { [weak self] _ in
                    // 等这个 alert 收完再 present，否则同一个 vc 上叠两个 modal 会被系统拒绝
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.18) {
                        self?.scan(from: vc, mode: "library", done: done)
                    }
                })
                a.addAction(UIAlertAction(title: "取消", style: .cancel))
                vc.present(a, animated: true)
                return
            }
        }
        let want: UIImagePickerController.SourceType = (mode == "camera") ? .camera : .photoLibrary
        let type: UIImagePickerController.SourceType =
            UIImagePickerController.isSourceTypeAvailable(want) ? want : .photoLibrary
        host = vc
        onDone = done
        busy = true

        // 1.42：相册改走 PHPicker —— 不用申请「访问全部照片」，不弹权限框；
        //       大图也不会整张塞进内存（系统按需给 UIImage）。相机仍然只能走系统相机。
        if type == .photoLibrary {
            var cfg = PHPickerConfiguration(photoLibrary: .shared())
            cfg.filter = .images
            cfg.selectionLimit = 1
            cfg.preferredAssetRepresentationMode = .current
            let pk = PHPickerViewController(configuration: cfg)
            pk.delegate = self
            pk.modalPresentationStyle = .fullScreen
            vc.present(pk, animated: true)
            return
        }

        let p = UIImagePickerController()
        p.sourceType = type
        p.delegate = self
        p.allowsEditing = false
        p.modalPresentationStyle = .fullScreen
        vc.present(p, animated: true)
    }

    // MARK: - PHPickerViewControllerDelegate（1.42：相册选票）

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true) { [weak self] in
            guard let self = self else { return }
            guard let item = results.first else { self.finish(nil, nil, nil, "cancel"); return }
            let prov = item.itemProvider
            guard prov.canLoadObject(ofClass: UIImage.self) else {
                self.finish(nil, nil, nil, "这张图读不出来，换一张")
                return
            }
            prov.loadObject(ofClass: UIImage.self) { obj, _ in
                DispatchQueue.main.async {
                    guard let img = obj as? UIImage else {
                        self.finish(nil, nil, nil, "这张图读不出来，换一张")
                        return
                    }
                    self.lastImage = img
                    DispatchQueue.global(qos: .userInitiated).async {
                        let r = TicketScanner.recognize(img)
                        DispatchQueue.main.async { self.finish(r.0, r.1, r.2, r.3) }
                    }
                }
            }
        }
    }

    /// 用上一次拍的图重认一遍（网页点「再识别一次」）
    func redo(done: @escaping Done) {
        guard let img = lastImage, !busy else { done(nil, nil, nil, "先拍一张或选一张票面"); return }
        busy = true
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let r = TicketScanner.recognize(img)
            DispatchQueue.main.async {
                self?.busy = false
                done(r.0, r.1, r.2, r.3)
            }
        }
    }

    func hasImage() -> Bool { lastImage != nil }

    /// 1.38：取景框里内嵌拍下的那张图，走同一套 Vision 识别与回填
    func process(_ img: UIImage, done: @escaping Done) {
        lastImage = img
        onDone = done
        busy = true
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let r = TicketScanner.recognize(img)
            DispatchQueue.main.async { self?.finish(r.0, r.1, r.2, r.3) }
        }
    }

    // MARK: - UIImagePickerControllerDelegate

    func imagePickerController(_ picker: UIImagePickerController,
                               didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        let raw = info[.originalImage] as? UIImage
        picker.dismiss(animated: true) { [weak self] in
            guard let self = self else { return }
            guard let img = raw else {
                self.finish(nil, nil, nil, "这张图读不出来，换一张")
                return
            }
            self.lastImage = img
            DispatchQueue.global(qos: .userInitiated).async {
                let r = TicketScanner.recognize(img)
                DispatchQueue.main.async { self.finish(r.0, r.1, r.2, r.3) }
            }
        }
    }

    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        picker.dismiss(animated: true) { [weak self] in
            self?.finish(nil, nil, nil, "cancel")
        }
    }

    private func finish(_ lines: [String]?, _ photo: String?, _ issue: String?, _ error: String?) {
        busy = false
        let cb = onDone
        onDone = nil
        cb?(lines, photo, issue, error)
    }

    // MARK: - 识别

    private struct Line {
        var text: String
        var cands: [String]
        var box: CGRect        // Vision 归一化坐标，原点左下
    }

    /// 返回 (号码行、展示图 dataURL、期号、错误)
    static func recognize(_ img: UIImage) -> ([String]?, String?, String?, String?) {
        guard let fixed = prepare(img), let cg = fixed.cgImage else {
            return (nil, nil, nil, "这张图读不出来，换一张")
        }

        let rows = analyze(cg)
        var out: [String] = []
        var kept: [CGRect] = []
        for r in rows {
            var pick: String? = nil
            for c in r.cands where parseNote(c) != nil { pick = c; break }
            if pick == nil {
                // 这行看着像号码行却解析不出来 → 裁出来放大重认
                if digitCount(r.text) >= 6, let re = retryLine(cg, r.box) { pick = re }
            }
            if pick == nil { pick = r.text }
            guard let t = pick, !t.isEmpty else { continue }
            // 号码行至少 4 位；复式/胆拖的栏目行（红胆/蓝复/倍数…）数字少也要留下
            guard digitCount(t) >= 4 || hasKeyTag(t) else { continue }
            // 只丢「同一物理行被念了两遍」；同一张票重复买同号注（5 张一样的票）必须留住
            if kept.contains(where: { abs($0.midY - r.box.midY) < max(r.box.height, $0.height) * 0.55 }) { continue }
            kept.append(r.box)
            out.append(t)
        }

        let issue = findIssue(out)
        let thumb = downscale(fixed, maxSide: 900)
        var photo = ""
        if let j = thumb.jpegData(compressionQuality: 0.55) {
            photo = "data:image/jpeg;base64," + j.base64EncodedString()
        }
        return (out, photo, issue, "")
    }

    /// 整图识别一次，按纵向从上到下排好（Vision 坐标原点在左下，maxY 越大越靠上）
    private static func analyze(_ cg: CGImage) -> [Line] {
        let req = VNRecognizeTextRequest()
        req.recognitionLevel = .accurate
        req.recognitionLanguages = ["zh-Hans", "en-US"]   // 复式/胆拖票靠「红胆/蓝复/倍数」这些中文栏目来分段
        req.usesLanguageCorrection = false          // 号码不需要语言模型纠错
        req.minimumTextHeight = 0.004

        let handler = VNImageRequestHandler(cgImage: cg, orientation: .up, options: [:])
        do {
            try handler.perform([req])
        } catch {
            return []
        }

        return (req.results ?? []).compactMap { o -> Line? in
            let cs = o.topCandidates(3).map { $0.string.trimmingCharacters(in: .whitespacesAndNewlines) }
            guard let t = cs.first, !t.isEmpty else { return nil }
            return Line(text: t, cands: cs, box: o.boundingBox)
        }.sorted { $0.box.maxY > $1.box.maxY }
    }

    /// 把一行从原图裁出来（四周留点白），放大 3 倍再认 —— 票面号码字号小，原尺寸容易看错一位
    private static func retryLine(_ cg: CGImage, _ box: CGRect) -> String? {
        let W = CGFloat(cg.width), H = CGFloat(cg.height)
        var r = CGRect(x: box.minX * W,
                       y: (1 - box.maxY) * H,
                       width: box.width * W,
                       height: box.height * H)
        r = r.insetBy(dx: -max(6, r.width * 0.03), dy: -max(4, r.height * 0.2))
        let clip = r.intersection(CGRect(x: 0, y: 0, width: W, height: H)).integral
        guard clip.width > 8, clip.height > 6, let crop = cg.cropping(to: clip) else { return nil }
        guard let up = render(UIImage(cgImage: crop), CGSize(width: clip.width * 3, height: clip.height * 3)),
              let upCG = up.cgImage else { return nil }

        for l in analyze(upCG) {
            for c in l.cands where parseNote(c) != nil { return c }
        }
        return nil
    }

    // MARK: - 票面解析（与网页那套同一口径）

    /// 一行文本 → 一注：红 6 + 蓝 1。票面是「①06 10 14 19 22 29-12」，也兼容连成一片的数字
    static func parseNote(_ s: String) -> (reds: [Int], blue: Int)? {
        // ① 票面原格式：连字符右边是蓝球，左边固定 6 个红球（行首圈序号会被末尾 6 个挤掉）
        if let dash = lastDash(s) {
            let left = String(s[s.startIndex..<dash])
            let right = String(s[s.index(after: dash)...])
            let blue = Int(String(right.prefix(while: { $0.isNumber }))) ?? 0
            if blue >= 1, blue <= 16, let reds = reds6(left) { return (reds, blue) }
        }
        // ② 连字符丢了 / 被读成空格：在数字流里找 6+1 的窗口（只认红球升序的）
        let ns = tokens(s).flatMap { widen($0) }
        if ns.count >= 7 {
            for i in 0...(ns.count - 7) {
                let reds = Array(ns[i..<(i + 6)])
                if valid(reds, ns[i + 6]) { return (reds, ns[i + 6]) }
            }
        }
        return nil
    }

    /// 连字符左边那一段 → 6 个红球
    private static func reds6(_ seg: String) -> [Int]? {
        var flat: [Int] = []
        for t in tokens(seg) { flat.append(contentsOf: widen(t)) }
        if flat.count >= 6 {
            let tail = Array(flat.suffix(6))
            if asc(tail) { return tail }
        }
        // 号码连成一片：先剥掉行首那 0-2 位圈序号，再按 6 个数还原
        let digits = Array(seg.filter { $0.isNumber })
        for cut in 0...2 where digits.count - cut >= 6 {
            if let got = splitN(Array(digits.dropFirst(cut)), 6) { return got }
        }
        return nil
    }

    /// 把一串数字切成 need 个数（每段 1-2 位、必须升序）
    private static func splitN(_ ds: [Character], _ need: Int) -> [Int]? {
        if ds.count < need || ds.count > need * 2 { return nil }
        var acc: [Int] = [], pick: [Int]? = nil

        func walk(_ pos: Int) {
            if pick != nil { return }
            if acc.count == need {
                if pos == ds.count { pick = acc }
                return
            }
            let rest = ds.count - pos, left = need - acc.count
            if rest < left || rest > left * 2 { return }
            for len in 1...2 {
                if pos + len > ds.count { continue }
                let n = Int(String(ds[pos..<(pos + len)])) ?? 0
                if n < 1 || n > 33 { continue }
                if let last = acc.last, n <= last { continue }
                acc.append(n)
                walk(pos + len)
                acc.removeLast()
                if pick != nil { return }
            }
        }
        walk(0)
        return pick
    }

    private static func asc(_ a: [Int]) -> Bool {
        for (i, n) in a.enumerated() {
            if n < 1 || n > 33 { return false }
            if i > 0 && n <= a[i - 1] { return false }
        }
        return true
    }

    private static func valid(_ reds: [Int], _ blue: Int) -> Bool {
        guard blue >= 1, blue <= 16, reds.count == 6 else { return false }
        var seen = Set<Int>()
        for (i, n) in reds.enumerated() {
            if n < 1 || n > 33 || seen.contains(n) { return false }
            if i > 0 && n <= reds[i - 1] { return false }      // 票面严格升序
            seen.insert(n)
        }
        return true
    }

    private static func digitCount(_ s: String) -> Int {
        s.reduce(0) { $1.isNumber ? $0 + 1 : $0 }
    }

    /// 复式/胆拖票的栏目行（数字本身很少，但没它整张票就读不懂）
    private static func hasKeyTag(_ s: String) -> Bool {
        for k in ["红胆", "红拖", "红复", "红单", "红球", "蓝拖", "蓝复", "蓝单", "蓝球", "倍数", "玩法"] where s.contains(k) {
            return true
        }
        return false
    }

    /// 切成数字 token（非数字字符当分隔符）
    private static func tokens(_ s: String) -> [String] {
        var out: [String] = [], cur = ""
        for ch in s {
            if ch.isNumber { cur.append(ch) }
            else if !cur.isEmpty { out.append(cur); cur = "" }
        }
        if !cur.isEmpty { out.append(cur) }
        return out
    }

    /// 一个 token 变成一组数：两位以内直接算一个；更长的按两位一组拆（票面就是两位一组印的）
    private static func widen(_ t: String) -> [Int] {
        if t.count <= 2 { return [Int(t) ?? 0] }
        if t.count % 2 == 0 {
            var out: [Int] = [], i = t.startIndex
            while i < t.endIndex {
                let j = t.index(i, offsetBy: 2)
                out.append(Int(t[i..<j]) ?? 0)
                i = j
            }
            return out
        }
        return [Int(t) ?? 0]
    }

    private static func lastDash(_ s: String) -> String.Index? {
        let marks: Set<Character> = ["-", "—", "–", "~", "·"]
        return s.lastIndex(where: { marks.contains($0) })
    }

    /// 期号：票面上是「第2026135期」，只认 20 开头的 7 位
    private static func findIssue(_ lines: [String]) -> String? {
        for s in lines {
            for t in tokens(s) where t.count == 7 && t.hasPrefix("20") {
                return t
            }
        }
        return nil
    }

    // MARK: - 图像预处理

    /// 长边压到 2600 以内（原来 1800 太小，号码会糊）；短边不足 900 时放大，小字才认得出来
    static func prepare(_ img: UIImage) -> UIImage? {
        var w = img.size.width, h = img.size.height
        guard w > 1, h > 1 else { return nil }
        let long = max(w, h), short = min(w, h)
        var sc: CGFloat = 1
        if long > 2600 { sc = 2600 / long }
        else if short < 900 { sc = min(2.6, 900 / short) }
        w = (w * sc).rounded(); h = (h * sc).rounded()
        return render(img, CGSize(width: w, height: h))
    }

    static func downscale(_ img: UIImage, maxSide: CGFloat) -> UIImage {
        let w = img.size.width, h = img.size.height
        let s = min(1, maxSide / max(w, h))
        if s >= 1 { return img }
        return render(img, CGSize(width: (w * s).rounded(), height: (h * s).rounded())) ?? img
    }

    private static func render(_ img: UIImage, _ size: CGSize) -> UIImage? {
        let fmt = UIGraphicsImageRendererFormat.default()
        fmt.scale = 1
        fmt.opaque = true
        return UIGraphicsImageRenderer(size: size, format: fmt).image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(origin: .zero, size: size))
            img.draw(in: CGRect(origin: .zero, size: size))
        }
    }
}
