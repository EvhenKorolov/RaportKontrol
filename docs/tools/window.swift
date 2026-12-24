// swift window.swift size          — включить самый подходящий размер экрана
// swift window.swift id <процесс>  — номер видимого окна программы для screencapture -l
import AppKit
let a = CommandLine.arguments
if a[1] == "size" {
    let d = CGMainDisplayID()
    let modes = (CGDisplayCopyAllDisplayModes(d, nil) as? [CGDisplayMode]) ?? []
    let fit = modes.filter { $0.width >= 1440 && $0.height >= 900 }.min { $0.width * $0.height < $1.width * $1.height }
    if let m = fit { CGDisplaySetDisplayMode(d, m, nil) }
    print("display \(CGDisplayPixelsWide(d))x\(CGDisplayPixelsHigh(d)), modes: \(modes.map { "\($0.width)x\($0.height)" })")
} else {
    let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] ?? []
    for w in list where (w[kCGWindowOwnerPID as String] as? Int) == Int(a[2]) && (w[kCGWindowLayer as String] as? Int) == 0 {
        print(w[kCGWindowNumber as String] as! Int)
        break
    }
}
