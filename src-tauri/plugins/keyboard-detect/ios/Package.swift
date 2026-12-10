// swift-tools-version:5.3
import PackageDescription

let package = Package(
    name: "tauri-plugin-keyboard-detect",
    platforms: [
        .macOS(.v10_13),
        .iOS(.v13),
    ],
    products: [
        .library(
            name: "tauri-plugin-keyboard-detect",
            type: .static,
            targets: ["tauri-plugin-keyboard-detect"])
    ],
    dependencies: [
        .package(name: "Tauri", path: "../.tauri/tauri-api")
    ],
    targets: [
        .target(
            name: "tauri-plugin-keyboard-detect",
            dependencies: [
                .byName(name: "Tauri")
            ],
            path: "Sources")
    ]
)
