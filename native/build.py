"""Cross-build the Windows x64 DLL and capture its build inputs."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

SOURCE = Path(__file__).resolve().parent


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--headers", type=Path, required=True, help="Vulkan-Headers include directory")
    parser.add_argument("--zig", default="zig")
    parser.add_argument("--glslang", default="glslangValidator")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--revision", required=True, help="Source commit ID")
    args = parser.parse_args()
    headers = args.headers.resolve()
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    zig = Path(shutil.which(args.zig) or args.zig).resolve()
    glslang = Path(shutil.which(args.glslang) or args.glslang).resolve()

    with tempfile.TemporaryDirectory() as temporary:
        work = Path(temporary)
        shader_lines = []
        shader_digests = {}
        for name in ("cube.vert", "cube.frag"):
            spirv = work / (name + ".spv")
            subprocess.run([glslang, "-V", "--target-env", "vulkan1.0", SOURCE / name,
                            "-o", spirv], check=True)
            shader_digests[name] = digest(spirv)
            data = spirv.read_bytes()
            words = struct.unpack(f"<{len(data) // 4}I", data)
            body = ",\n".join("    " + ", ".join(f"0x{word:08x}u" for word in words[i:i+8])
                              for i in range(0, len(words), 8))
            symbol = name.replace(".", "_")
            shader_lines.append(f"static const uint32_t {symbol}[] = {{\n{body}\n}};")
        (work / "shaders.inc").write_text("\n".join(shader_lines), encoding="utf-8")
        dll = out / "WompVulkan.dll"
        flags = ["cc", "-target", "x86_64-windows-gnu", "-shared", "-O2", "-s",
                 "-std=c11", "-Wall", "-Wextra", "-Werror"]
        subprocess.run([zig, *flags, "-I", headers, "-I", work, SOURCE / "womp.c",
                        "-o", dll, f"-Wl,--out-implib,{out / 'libWompVulkan.dll.a'}"], check=True)

    shutil.copyfile(SOURCE / "womp.h", out / "womp.h")
    artifacts = [dll, out / "libWompVulkan.dll.a", out / "womp.h"]
    provenance = {
        "source": {
            "repository": "https://github.com/ANNIX-AMMU/WompGamesEngine",
            "revision": args.revision,
            "files": {name: digest(SOURCE / name) for name in
                      ("build.py", "womp.h", "womp.c", "cube.vert", "cube.frag")},
        },
        "target": "x86_64-windows-gnu",
        "tools": {
            "zig": {"version": subprocess.check_output([zig, "version"], text=True).strip(),
                    "sha256": digest(zig)},
            "glslang": {"version": subprocess.check_output([glslang, "--version"], text=True).strip(),
                        "sha256": digest(glslang)},
        },
        "vulkan_headers": {path.relative_to(headers).as_posix(): digest(path)
                           for path in sorted(headers.rglob("*.h"))},
        "build": {"compiler_flags": flags, "shader_target": "vulkan1.0", "spirv_sha256": shader_digests},
        "artifacts": {path.name: digest(path) for path in artifacts},
    }
    metadata = out / "build-provenance.json"
    metadata.write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
    (out / "SHA256SUMS").write_text(
        "".join(f"{digest(path)}  {path.name}\n" for path in [*artifacts, metadata]), encoding="utf-8")


if __name__ == "__main__":
    main()
