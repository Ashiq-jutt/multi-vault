// Encodes the rendered scene PNGs into an H.264 MP4 using AVFoundation.
// Cross-fades between scenes and applies a slow push-in so the result reads as a
// product film rather than a slideshow. No external tooling required.

import AVFoundation
import CoreGraphics
import Foundation
import ImageIO

var W = 1920, H = 1080
var BITRATE = 12_000_000
let FPS: Double = 30
let PUSH: Double = 0.030   // Ken Burns: total scale added across a scene's hold

struct Scene { let name: String; let hold: Double }

func die(_ message: String) -> Never {
    FileHandle.standardError.write(("error: " + message + "\n").data(using: .utf8)!)
    exit(1)
}

let args = CommandLine.arguments
guard args.count >= 4 else { die("usage: encode <framesDir> <timing.json> <output.mp4> [width height mbps]") }
if args.count >= 7 {
    W = Int(args[4]) ?? W
    H = Int(args[5]) ?? H
    BITRATE = Int((Double(args[6]) ?? 12) * 1_000_000)
}
let framesDir = URL(fileURLWithPath: args[1], isDirectory: true)
let timingURL = URL(fileURLWithPath: args[2])
let outURL = URL(fileURLWithPath: args[3])

// ---- timing -----------------------------------------------------------------

guard
    let timingData = try? Data(contentsOf: timingURL),
    let timing = try? JSONSerialization.jsonObject(with: timingData) as? [String: Any],
    let xfade = timing["xfade"] as? Double,
    let rawScenes = timing["scenes"] as? [[String: Any]]
else { die("could not read \(timingURL.path)") }

let scenes: [Scene] = rawScenes.compactMap {
    guard let n = $0["name"] as? String, let h = $0["hold"] as? Double else { return nil }
    return Scene(name: n, hold: h)
}
guard !scenes.isEmpty else { die("no scenes in timing file") }

// start[i] = start[i-1] + hold[i-1] - xfade, so neighbours overlap by exactly xfade
var starts: [Double] = [0]
for i in 1..<scenes.count { starts.append(starts[i - 1] + scenes[i - 1].hold - xfade) }
let duration = starts[scenes.count - 1] + scenes[scenes.count - 1].hold

// ---- images -----------------------------------------------------------------

func load(_ name: String) -> CGImage {
    let url = framesDir.appendingPathComponent(name + ".png")
    guard
        let src = CGImageSourceCreateWithURL(url as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(src, 0, nil)
    else { die("could not load \(url.path)") }
    return img
}

let backgrounds: [CGImage] = scenes.map { load($0.name + "-bg") }
let captions: [CGImage] = scenes.map { load($0.name + "-tx") }
let wordmark = load("brand")

// ---- writer -----------------------------------------------------------------

try? FileManager.default.removeItem(at: outURL)
guard let writer = try? AVAssetWriter(outputURL: outURL, fileType: .mp4) else { die("could not create writer") }

let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: W,
    AVVideoHeightKey: H,
    AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: BITRATE,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalKey: 60,
        AVVideoAllowFrameReorderingKey: true,
    ],
])
input.expectsMediaDataInRealTime = false

let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: W,
    kCVPixelBufferHeightKey as String: H,
    kCVPixelBufferCGImageCompatibilityKey as String: true,
])

guard writer.canAdd(input) else { die("writer rejected the video input") }
writer.add(input)
guard writer.startWriting() else { die("startWriting failed: \(writer.error?.localizedDescription ?? "unknown")") }
writer.startSession(atSourceTime: .zero)

let colorSpace = CGColorSpaceCreateDeviceRGB()
let bitmapInfo = CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue

/// Cubic ease-in-out — a linear cross-fade reads as a slide change, this reads as a cut-in.
func ease(_ t: Double) -> Double {
    let x = min(max(t, 0), 1)
    return x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2
}

let totalFrames = Int((duration * FPS).rounded())
var appended = 0

for frame in 0..<totalFrames {
    let t = Double(frame) / FPS

    while !input.isReadyForMoreMediaData { usleep(2000) }

    guard let pool = adaptor.pixelBufferPool else { die("no pixel buffer pool") }
    var maybeBuffer: CVPixelBuffer?
    guard CVPixelBufferPoolCreatePixelBuffer(nil, pool, &maybeBuffer) == kCVReturnSuccess,
          let buffer = maybeBuffer else { die("could not allocate pixel buffer") }

    CVPixelBufferLockBaseAddress(buffer, [])
    guard let base = CVPixelBufferGetBaseAddress(buffer),
          let ctx = CGContext(data: base, width: W, height: H, bitsPerComponent: 8,
                              bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
                              space: colorSpace, bitmapInfo: bitmapInfo)
    else { die("could not create a drawing context") }

    ctx.setFillColor(red: 0.043, green: 0.051, blue: 0.086, alpha: 1)
    ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))

    // Pass 1 — backgrounds and devices, slow cross-dissolve with a gentle push-in.
    for i in 0..<scenes.count {
        let start = starts[i], end = start + scenes[i].hold
        guard t >= start - 0.0001, t < end else { continue }

        var alpha = 1.0
        if i > 0, t < start + xfade { alpha = ease((t - start) / xfade) }
        if i < scenes.count - 1, t > end - xfade { alpha = min(alpha, 1 - ease((t - (end - xfade)) / xfade)) }
        if alpha <= 0.001 { continue }

        let progress = (t - start) / scenes[i].hold
        let scale = 1.0 + PUSH * progress
        let w = Double(W) * scale, h = Double(H) * scale
        let rect = CGRect(x: (Double(W) - w) / 2, y: (Double(H) - h) / 2, width: w, height: h)

        ctx.setAlpha(alpha)
        ctx.draw(backgrounds[i], in: rect)
        ctx.setAlpha(1)
    }

    // Pass 2 — captions, swapped faster than the background so headlines never
    // sit on top of each other, with a short slide to give the change direction.
    for i in 0..<scenes.count {
        let start = starts[i], end = start + scenes[i].hold
        let isLast = i == scenes.count - 1

        let inStart = start + (i == 0 ? 0.15 : xfade * 0.75)
        let inEnd = inStart + 0.34
        let outStart = isLast ? end - 0.50 : end - xfade - 0.06
        let outEnd = outStart + (isLast ? 0.50 : 0.20)

        guard t >= inStart, t < outEnd else { continue }

        var alpha = 1.0
        var dy = 0.0
        if t < inEnd {
            let p = ease((t - inStart) / (inEnd - inStart))
            alpha = p
            dy = 22 * (1 - p)
        }
        if t >= outStart {
            let p = ease((t - outStart) / (outEnd - outStart))
            alpha = min(alpha, 1 - p)
            dy = -12 * p
        }
        if alpha <= 0.001 { continue }

        ctx.setAlpha(alpha)
        ctx.draw(captions[i], in: CGRect(x: 0, y: dy, width: Double(W), height: Double(H)))
        ctx.setAlpha(1)
    }

    // Pass 3 — the wordmark, static and unscaled so it never ghosts.
    ctx.draw(wordmark, in: CGRect(x: 0, y: 0, width: Double(W), height: Double(H)))

    CVPixelBufferUnlockBaseAddress(buffer, [])

    let time = CMTime(value: CMTimeValue(frame), timescale: CMTimeScale(FPS))
    guard adaptor.append(buffer, withPresentationTime: time) else {
        die("append failed at frame \(frame): \(writer.error?.localizedDescription ?? "unknown")")
    }
    appended += 1

    if frame % 150 == 0 {
        FileHandle.standardError.write("  \(frame)/\(totalFrames)\n".data(using: .utf8)!)
    }
}

input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()

if writer.status != .completed { die("finishWriting: \(writer.error?.localizedDescription ?? "unknown")") }
print(String(format: "wrote %@ — %d frames, %.1fs", outURL.lastPathComponent, appended, duration))
