import UIKit
import Vision

/// v1171：拍票查奖的原生取景与识别。
///
/// 网页那套 Tesseract 在手机上要跑好几秒、对反光/倾斜的纸质票识别率一般；
/// iOS 自带的 Vision 文字识别又快又准，也不需要再背一份语言包。
/// 这里只在「壳里」生效：网页探测到 `xczocr` 桥就改走它，探测不到仍旧退回网页识别。
final class TicketScanner: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {

    static let shared = TicketScanner()

    typealias Done = (_ lines: [String]?, _ photo: String?, _ error: String?) -> Void

    private weak var host: UIViewController?
    private var onDone: Done?
    private var busy = false
    private var lastImage: UIImage?

    /// 调起系统相机 / 相册，选完就地识别。
    /// - mode: "camera" 拍照、"library" 相册；没有相机（模拟器/权限受限）时自动落到相册
    func scan(from vc: UIViewController, mode: String, done: @escaping Done) {
        guard !busy else { done(nil, nil, "正在识别，请稍等"); return }
        let want: UIImagePickerController.SourceType = (mode == "camera") ? .camera : .photoLibrary
        let type: UIImagePickerController.SourceType =
            UIImagePickerController.isSourceTypeAvailable(want) ? want : .photoLibrary
        host = vc
        onDone = done
        busy = true

        let p = UIImagePickerController()
        p.sourceType = type
        p.delegate = self
        p.allowsEditing = false
        p.modalPresentationStyle = .fullScreen
        vc.present(p, animated: true)
    }

    /// 用上一次拍的图重认一遍（网页点「再识别一次」）
    func redo(done: @escaping Done) {
        guard let img = lastImage, !busy else { done(nil, nil, "先拍一张或选一张票面"); return }
        busy = true
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let r = TicketScanner.recognize(img)
            DispatchQueue.main.async {
                self?.busy = false
                done(r.0, r.1, r.2)
            }
        }
    }

    func hasImage() -> Bool { lastImage != nil }

    // MARK: - UIImagePickerControllerDelegate

    func imagePickerController(_ picker: UIImagePickerController,
                               didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        let raw = info[.originalImage] as? UIImage
        picker.dismiss(animated: true) { [weak self] in
            guard let self = self else { return }
            guard let img = raw else {
                self.finish(nil, nil, "这张图读不出来，换一张")
                return
            }
            self.lastImage = img
            DispatchQueue.global(qos: .userInitiated).async {
                let r = TicketScanner.recognize(img)
                DispatchQueue.main.async { self.finish(r.0, r.1, r.2) }
            }
        }
    }

    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        picker.dismiss(animated: true) { [weak self] in
            self?.finish(nil, nil, "cancel")
        }
    }

    private func finish(_ lines: [String]?, _ photo: String?, _ error: String?) {
        busy = false
        let cb = onDone
        onDone = nil
        cb?(lines, photo, error)
    }

    // MARK: - 识别

    /// 返回 (号码行、展示图 dataURL、错误)
    static func recognize(_ img: UIImage) -> ([String]?, String?, String?) {
        guard let fixed = prepare(img), let cg = fixed.cgImage else {
            return (nil, nil, "这张图读不出来，换一张")
        }

        let req = VNRecognizeTextRequest()
        req.recognitionLevel = .accurate
        req.recognitionLanguages = ["en-US"]
        req.usesLanguageCorrection = false          // 号码不需要语言模型纠错
        req.minimumTextHeight = 0.006

        let handler = VNImageRequestHandler(cgImage: cg, orientation: .up, options: [:])
        do {
            try handler.perform([req])
        } catch {
            return (nil, nil, "识别没跑起来，换一张或手动录入")
        }

        // Vision 的坐标原点在左下，maxY 越大越靠上
        let obs = (req.results ?? []).sorted { $0.boundingBox.maxY > $1.boundingBox.maxY }
        var lines: [String] = []
        for o in obs {
            guard let c = o.topCandidates(1).first else { continue }
            let s = c.string.trimmingCharacters(in: .whitespacesAndNewlines)
            // 只要数字够多的行：票面号码行至少 4 位数字，标题/提示行丢掉
            let digits = s.reduce(0) { $1.isNumber ? $0 + 1 : $0 }
            if digits >= 4 && !lines.contains(s) { lines.append(s) }
        }

        let thumb = downscale(fixed, maxSide: 900)
        var photo = ""
        if let j = thumb.jpegData(compressionQuality: 0.55) {
            photo = "data:image/jpeg;base64," + j.base64EncodedString()
        }
        return (lines, photo, "")
    }

    /// 长边压到 1800 以内；短边不足 900 时放大（票面小字放大才认得出来）
    static func prepare(_ img: UIImage) -> UIImage? {
        var w = img.size.width, h = img.size.height
        guard w > 1, h > 1 else { return nil }
        let long = max(w, h), short = min(w, h)
        var sc: CGFloat = 1
        if long > 1800 { sc = 1800 / long }
        else if short < 900 { sc = min(2.4, 900 / short) }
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
