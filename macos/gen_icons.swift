import Cocoa

func drawHJIcon(size: Int) -> Data? {
    let s = CGFloat(size)
    guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: size,
        pixelsHigh: size,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    ) else { return nil }

    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let ctx = NSGraphicsContext.current!.cgContext

    // Rounded dark SOC background
    let bgRect = CGRect(x: s * 0.04, y: s * 0.04, width: s * 0.92, height: s * 0.92)
    let bgPath = CGPath(roundedRect: bgRect, cornerWidth: s * 0.2, cornerHeight: s * 0.2, transform: nil)
    ctx.addPath(bgPath)
    ctx.setFillColor(NSColor(red: 11/255, green: 15/255, blue: 23/255, alpha: 1).cgColor)
    ctx.fillPath()

    // Outer subtle border
    ctx.addPath(bgPath)
    ctx.setStrokeColor(NSColor(red: 56/255, green: 189/255, blue: 248/255, alpha: 0.45).cgColor)
    ctx.setLineWidth(max(1.5, s * 0.015))
    ctx.strokePath()

    // Hexagon Shield
    let cx = s * 0.5, cy = s * 0.5, r = s * 0.36
    let hex = CGMutablePath()
    for i in 0..<6 {
        let angle = CGFloat.pi / 2.0 + CGFloat(i) * (CGFloat.pi / 3.0)
        let px = cx + r * cos(angle)
        let py = cy + r * sin(angle)
        if i == 0 { hex.move(to: CGPoint(x: px, y: py)) }
        else { hex.addLine(to: CGPoint(x: px, y: py)) }
    }
    hex.closeSubpath()

    ctx.addPath(hex)
    ctx.setFillColor(NSColor(red: 18/255, green: 24/255, blue: 38/255, alpha: 1).cgColor)
    ctx.fillPath()

    ctx.addPath(hex)
    ctx.setStrokeColor(NSColor(red: 56/255, green: 189/255, blue: 248/255, alpha: 1).cgColor)
    ctx.setLineWidth(max(2.0, s * 0.04))
    ctx.strokePath()

    // "HJ" Text
    let attrs: [NSAttributedString.Key: Any] = [
        .font: NSFont.systemFont(ofSize: s * 0.30, weight: .heavy),
        .foregroundColor: NSColor(red: 230/255, green: 237/255, blue: 247/255, alpha: 1)
    ]
    let str = NSAttributedString(string: "HJ", attributes: attrs)
    let strSize = str.size()
    str.draw(at: NSPoint(x: (s - strSize.width) / 2, y: (s - strSize.height) / 2))

    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])
}

let args = CommandLine.arguments
if args.count >= 3 {
    let outDir = args[1]
    let icoPath = args[2]
    let iconsetDir = outDir + "/AppIcon.iconset"
    try? FileManager.default.createDirectory(atPath: iconsetDir, withIntermediateDirectories: true)

    let macSizes: [(String, Int)] = [
        ("icon_16x16.png", 16), ("icon_16x16@2x.png", 32),
        ("icon_32x32.png", 32), ("icon_32x32@2x.png", 64),
        ("icon_128x128.png", 128), ("icon_128x128@2x.png", 256),
        ("icon_256x256.png", 256), ("icon_256x256@2x.png", 512),
        ("icon_512x512.png", 512), ("icon_512x512@2x.png", 1024)
    ]
    for (name, px) in macSizes {
        if let d = drawHJIcon(size: px) {
            try? d.write(to: URL(fileURLWithPath: iconsetDir + "/" + name))
        }
    }

    // Build Windows ICO containing PNG-encoded 256, 48, 32, 16 icons
    let winSizes = [16, 32, 48, 256]
    var pngs: [(Int, Data)] = []
    for px in winSizes {
        if let d = drawHJIcon(size: px) { pngs.append((px, d)) }
    }
    var ico = Data()
    // ICONDIR: reserved=0, type=1, count
    ico.append(contentsOf: [0, 0, 1, 0, UInt8(pngs.count), 0])
    var offset = 6 + pngs.count * 16
    for (px, d) in pngs {
        let dim: UInt8 = px >= 256 ? 0 : UInt8(px)
        ico.append(dim); ico.append(dim); ico.append(0); ico.append(0)
        ico.append(contentsOf: [1, 0, 32, 0]) // planes=1, bpp=32
        var sz = UInt32(d.count).littleEndian
        ico.append(Data(bytes: &sz, count: 4))
        var off = UInt32(offset).littleEndian
        ico.append(Data(bytes: &off, count: 4))
        offset += d.count
    }
    for (_, d) in pngs { ico.append(d) }
    try? ico.write(to: URL(fileURLWithPath: icoPath))
}
