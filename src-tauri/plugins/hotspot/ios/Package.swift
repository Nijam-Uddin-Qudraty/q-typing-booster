// swift-tools-version:5.3
import PackageDescription

let package = Package(
    name: "tauri-plugin-hotspot",
    platforms: [
        .macOS(.v10_13),
        .iOS(.v13),
    ],
    products: [
        .library(
            name: "tauri-plugin-hotspot",
            type: .static,
            targets: ["tauri-plugin-hotspot"])
    ],
    dependencies: [
        .package(name: "Tauri", path: "../.tauri/tauri-api")
    ],
    targets: [
        .target(
            name: "tauri-plugin-hotspot",
            dependencies: [
                .byName(name: "Tauri")
            ],
            path: "Sources")
    ]
)
