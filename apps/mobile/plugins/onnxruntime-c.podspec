Pod::Spec.new do |spec|
  spec.name                 = "onnxruntime-c"
  spec.version              = "1.24.3"
  spec.summary              = "ONNX Runtime C/C++ Pod"
  spec.description          = "A pod for the ONNX Runtime C/C++ library."
  spec.homepage             = "https://github.com/microsoft/onnxruntime"
  spec.license              = { :type => "MIT", :file => "LICENSE" }
  spec.authors              = { "ONNX Runtime" => "onnxruntime@microsoft.com" }

  # The upstream 1.24.3 archive host currently presents a certificate for the
  # wrong domain. This pinned mirror publishes the original archive; verify it
  # against the recorded SHA-256 before CocoaPods extracts any build input.
  spec.source = {
    :http => "https://github.com/a-ghorbani/pocketpal-ai/releases/download/deps-onnxruntime-c-1.24.3/pod-archive-onnxruntime-c-1.24.3.zip",
    :sha256 => "b7eedc45932bac758ffd057cac0feb3f682269e47750b159e4c865145cbf0a8e"
  }

  spec.platforms            = { :ios => "15.1", :osx => "14.0" }
  spec.vendored_frameworks  = "onnxruntime.xcframework"
  spec.static_framework     = true
  spec.weak_frameworks      = ["CoreML"]
  spec.source_files         = "Headers/*.h"
  spec.preserve_paths       = ["LICENSE"]
  spec.libraries            = "c++"
  spec.pod_target_xcconfig  = {
    "OTHER_CPLUSPLUSFLAGS" => "-fvisibility=hidden -fvisibility-inlines-hidden"
  }
end
