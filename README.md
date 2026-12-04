# 小彩主 iOS 安装包（ipa）打包说明

工程已经做好放在 `ios/`，构建脚本在 `.github/workflows/ios-ipa.yml`。本机是 Windows，编不了，所以走 GitHub 云端 macOS 编译 → 产物下回本机 → 本机用 Sideloadly 自签装进 iPhone。

## 一、已经准备好的东西

| 文件 | 作用 |
| --- | --- |
| `ios/project.yml` | Xcode 工程描述（XcodeGen 用，CI 里现场生成 .xcodeproj） |
| `ios/XiaoCaiZhu/AppDelegate.swift` | 启动入口 |
| `ios/XiaoCaiZhu/WebViewController.swift` | 全屏 WKWebView 壳：首次填服务器地址、下拉刷新、加载失败可改地址、支持网页 alert/confirm |
| `ios/XiaoCaiZhu/Assets.xcassets` | AppIcon 全套 12 个尺寸（1.4 那张图标）+ 启动图 + 启动底色 |
| `.github/workflows/ios-ipa.yml` | 云端构建：装 XcodeGen → 生成工程 → 不签名编译 → 打成 ipa → 上传产物 |

关键参数：

- Bundle ID：`com.xiaocaizhu.app`（撞车就改这一个字段）
- 显示名：小彩主　版本：1.4（1）
- 最低系统：iOS 14
- 内置默认地址：`http://192.168.0.238:8899/index.html`（首次进 App 可以改成别的，改完记住）

## 二、上传到 GitHub（只传两个目录）

**不要传整个工程目录。**`data/users.json` 里有账号数据，`backups/` 里是旧包，都不该进仓库。

1. 登录 GitHub，新建仓库，选 **Private**
2. 点「Add file → Upload files」
3. 把 `ios` 文件夹和 `.github` 文件夹一起拖进去（已打包成 `小彩主-iOS工程.zip`，解压后就是这两个目录 + 本说明）
4. Commit

## 三、触发构建

1. 仓库页 → **Actions** 标签（第一次会提示启用，点启用）
2. 左侧选「打包 iOS IPA」→ 右侧 **Run workflow** → Run
3. 等约 5–8 分钟。第一次要 `brew install xcodegen`，会慢一点
4. 跑完进这次运行记录，页面底部 **Artifacts → 小彩主-ipa** 下载，解压得到 `小彩主-unsigned.ipa`

失败的话：Artifacts 里还有 `build-log`，把里面最后几十行发我，我改。

## 四、装进 iPhone（本机 Windows 完成）

1. 电脑装 [Sideloadly](https://sideloadly.io/)（Windows 版）+ iTunes（或 Apple 设备驱动，Sideloadly 里会提示）
2. iPhone 用数据线连电脑，手机点「信任此电脑」
3. Sideloadly 里：IPA 选刚下载的 `小彩主-unsigned.ipa`，Apple ID 填你自己的，Start
4. 手机上：设置 → 通用 → VPN 与设备管理 → 选中你的 Apple ID → 信任
5. 桌面出现小彩主，点开 → 填服务器地址（和电脑上跑的那份一致）

注意：

- 免费 Apple ID 签的名 **7 天过期**，过期后 App 打不开，重新连电脑走一遍第 3 步即可，数据不丢
- 免费签名同时最多 3 个 App、同一个 App 最多 3 台设备
- 想永久不过期需要 Apple 开发者账号（99 美元/年），那就改成导出 p12 存进 GitHub Secrets，让 CI 直接签好，不用每次都插线

## 五、地址怎么填

- 手机和电脑同一 Wi-Fi：填 `http://192.168.0.238:8899/index.html`
- 不在同一网络：填公网隧道地址（`https://xxxx.tunnelmole.net/index.html`）。但隧道每次重启都会变，写死了就失效——不适合长期用
- 长期用建议把站点放到固定域名/服务器上，再把 App 内置地址改掉重打一版

## 六、要改什么告诉我

- 换 Bundle ID、换显示名、换默认地址
- 加启动页文案、加底部导航、加状态栏样式
- 接开发者账号做永久签名
