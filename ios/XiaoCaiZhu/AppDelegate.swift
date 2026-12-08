import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.backgroundColor = .white
        w.rootViewController = WebViewController()
        w.makeKeyAndVisible()
        self.window = w
        // 1.37：相机 / 相册授权在启动时就问完，拍票页点按钮不再等授权框
        PermissionWarmup.start()
        return true
    }
}
