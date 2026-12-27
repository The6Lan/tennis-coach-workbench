// 生成 1024 图标 PNG：深色圆角底 + 网球黄绿球 + 白色缝线
import AppKit
import Foundation

let out = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "icon-1024.png"
let size: CGFloat = 1024
let img = NSImage(size: NSSize(width: size, height: size))
img.lockFocus()
let ctx = NSGraphicsContext.current!.cgContext
ctx.setShouldAntialias(true)

// 背景圆角方块
let bgRect = NSRect(x: 40, y: 40, width: 944, height: 944)
let bg = NSBezierPath(roundedRect: bgRect, xRadius: 216, yRadius: 216)
NSColor(calibratedRed: 0.114, green: 0.114, blue: 0.106, alpha: 1).setFill()
bg.fill()

// 球
let ballRect = NSRect(x: 212, y: 212, width: 600, height: 600)
let ball = NSBezierPath(ovalIn: ballRect)
NSColor(calibratedRed: 0.839, green: 0.949, blue: 0.420, alpha: 1).setFill()
ball.fill()

// 缝线：两条白色弧线
NSColor(calibratedRed: 0.969, green: 0.961, blue: 0.933, alpha: 1).setStroke()
let seam = NSBezierPath()
seam.lineWidth = 38
seam.lineCapStyle = .round
seam.move(to: NSPoint(x: 322, y: 742))
seam.curve(to: NSPoint(x: 512, y: 212), controlPoint1: NSPoint(x: 452, y: 610), controlPoint2: NSPoint(x: 560, y: 392))
seam.stroke()
let seam2 = NSBezierPath()
seam2.lineWidth = 38
seam2.lineCapStyle = .round
seam2.move(to: NSPoint(x: 702, y: 282))
seam2.curve(to: NSPoint(x: 512, y: 812), controlPoint1: NSPoint(x: 572, y: 414), controlPoint2: NSPoint(x: 464, y: 632))
seam2.stroke()

img.unlockFocus()
let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
let png = rep.representation(using: .png, properties: [:])!
try! png.write(to: URL(fileURLWithPath: out))
print("saved", out)
