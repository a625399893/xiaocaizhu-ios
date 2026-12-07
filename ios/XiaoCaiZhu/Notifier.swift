import Foundation
import UserNotifications

/// 开奖提醒（v1170）：纯本地通知，不依赖服务端推送，也不需要后台刷新
/// 双色球每周二 / 四 / 日 21:15 开奖，21:09 提前 6 分钟提醒（和网页里的提醒口径一致）
/// 用日历触发器，系统到点直接弹，App 不在前台也能收到
final class Notifier: NSObject, UNUserNotificationCenterDelegate {

    static let shared = Notifier()

    private static let onKey = "xcz.notify.on"
    /// 周二(3) / 周四(5) / 周日(1)，Calendar 的 weekday 里 1 是周日
    private static let weekdays: [(String, Int)] = [
        ("xcz.draw.tue", 3),
        ("xcz.draw.thu", 5),
        ("xcz.draw.sun", 1)
    ]

    /// 开关状态（本地持久化，网页的开关直接读它，不再两套各记一份）
    var isOn: Bool {
        get { UserDefaults.standard.bool(forKey: Self.onKey) }
        set { UserDefaults.standard.set(newValue, forKey: Self.onKey) }
    }

    /// 启动时接代理 + 校正状态
    func prepare() {
        UNUserNotificationCenter.current().delegate = self
        // 系统里把通知关掉了，就别让 App 里的开关显示「已开启」
        UNUserNotificationCenter.current().getNotificationSettings { [weak self] st in
            guard let self = self else { return }
            if st.authorizationStatus == .denied && self.isOn {
                DispatchQueue.main.async { self.isOn = false }
            }
        }
        // 每次启动重排一次：清掉可能残留的旧文案，也让「删了重装」后能自愈
        if isOn { schedule() }
    }

    /// 开 / 关。回调里的 Bool 表示「现在最终是开着还是关着」
    func setEnabled(_ on: Bool, completion: @escaping (Bool) -> Void) {
        guard on else {
            isOn = false
            cancel()
            completion(false)
            return
        }
        let c = UNUserNotificationCenter.current()
        c.getNotificationSettings { [weak self] st in
            guard let self = self else { return }
            switch st.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                DispatchQueue.main.async { self.isOn = true; self.schedule(); completion(true) }
            case .denied:
                // 之前拒过，系统不会再弹权限框，只能去设置里开
                DispatchQueue.main.async { self.isOn = false; completion(false) }
            default:
                c.requestAuthorization(options: [.alert, .sound, .badge]) { ok, _ in
                    DispatchQueue.main.async {
                        self.isOn = ok
                        if ok { self.schedule() }
                        completion(ok)
                    }
                }
            }
        }
    }

    /// 撤掉所有提醒（打开 / 关闭 / 测试三类一起清）
    func cancel() {
        let ids = Self.weekdays.map { $0.0 } + ["xcz.test"]
        let c = UNUserNotificationCenter.current()
        c.removePendingNotificationRequests(withIdentifiers: ids)
        c.removeDeliveredNotifications(withIdentifiers: ids)
    }

    /// 三条每周重复的提醒
    func schedule() {
        let c = UNUserNotificationCenter.current()
        c.removePendingNotificationRequests(withIdentifiers: Self.weekdays.map { $0.0 })
        for (id, wd) in Self.weekdays {
            let content = UNMutableNotificationContent()
            content.title = "双色球 · 今晚开奖"
            content.body = "21:15 开奖，21:14 开始直播。打开小彩主看最新号码。"
            content.sound = .default
            content.threadIdentifier = "xcz.draw"
            var dc = DateComponents()
            dc.weekday = wd
            dc.hour = 21
            dc.minute = 9
            let trigger = UNCalendarNotificationTrigger(dateMatching: dc, repeats: true)
            c.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
        }
    }

    /// 5 秒后发一条测试提醒，让人当场看到通道是通的
    func test() {
        let content = UNMutableNotificationContent()
        content.title = "双色球 · 测试提醒"
        content.body = "看到这条就说明提醒通道正常，开奖日 21:09 会这样提醒你。"
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "xcz.test", content: content, trigger: trigger))
    }

    /// 首页倒计时卡上的「设置提醒」：按用户选的提前分钟数，只为下一期排一条一次性提醒
    func scheduleOnce(at date: Date, issue: String, minutes: Int, completion: @escaping (Bool) -> Void) {
        guard date.timeIntervalSinceNow > 5 else { completion(false); return }
        let c = UNUserNotificationCenter.current()
        let put = {
            let content = UNMutableNotificationContent()
            content.title = "双色球 · 第 \(issue) 期快开奖了"
            content.body = "21:15 开奖，还有 \(minutes) 分钟。打开小彩主看最新号码。"
            content.sound = .default
            var dc = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: date)
            dc.timeZone = TimeZone.current
            let trigger = UNCalendarNotificationTrigger(dateMatching: dc, repeats: false)
            c.removePendingNotificationRequests(withIdentifiers: ["xcz.once"])
            c.add(UNNotificationRequest(identifier: "xcz.once", content: content, trigger: trigger))
            DispatchQueue.main.async { completion(true) }
        }
        c.getNotificationSettings { st in
            switch st.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                put()
            case .denied:
                DispatchQueue.main.async { completion(false) }
            default:
                c.requestAuthorization(options: [.alert, .sound, .badge]) { ok, _ in
                    if ok { put() } else { DispatchQueue.main.async { completion(false) } }
                }
            }
        }
    }

    func cancelOnce() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["xcz.once"])
        UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: ["xcz.once"])
    }

    // MARK: - 前台也弹

    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        if #available(iOS 14.0, *) {
            completionHandler([.banner, .sound, .list])
        } else {
            completionHandler([.alert, .sound])
        }
    }
}
