#!/usr/bin/env python3
"""Create, check, and export a Womp browser game."""
import argparse
import json
from pathlib import Path
import shutil
import sys

ENGINE = Path(__file__).resolve().parents[1] / "src"
BASE_MODULES = ("sdk.js", "graphics.js", "engine.js")

HTML = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Womp Game</title>
<style>
body { margin: 0 auto; padding: 16px; max-width: 960px; background: #131a28; color: #fff; font: 16px system-ui; }
canvas { width: 100%; height: auto; display: block; }
</style>
</head>
<body>
<h1 id="title"></h1>
<p id="status" role="status">Collect all three sparks before time runs out. Move with WASD or the arrow keys.</p>
<p id="round"></p>
<button id="replay" type="button" hidden>Play again</button>
<canvas aria-label="3D game"></canvas>
<script type="module" src="./src/game.js"></script>
</body>
</html>
"""

GAME = """import { Engine } from './womp/engine.js';
import { CollectionRound } from './womp/round.js';
import { moveBody, overlaps } from './womp/collision.js';
import { Scene, boxModel, createRenderer } from './womp/sdk.js';

async function start() {
  const response = await fetch(new URL('../womp.json', import.meta.url));
  if (!response.ok) throw new Error('Game settings could not be loaded.');
  const { title, width, height } = await response.json();
  document.title = title;
  document.querySelector('#title').textContent = title;

  const renderer = createRenderer(document.querySelector('canvas'), { width, height });
  const scene = new Scene({ eye: [4, 4, 6] });
  const mesh = renderer.loadMesh(boxModel());
  const white = renderer.createTexture(1, 1, new Uint8Array([255, 255, 255, 255]));
  const player = scene.add(mesh, white, { tint: [.25, .9, .7] });
  scene.add(mesh, white, { offset: [0, -.7, 0], scale: [9, .2, 9], tint: [.28, .4, .65] });

  const body = { x: 0, z: 0, halfWidth: .5, halfDepth: .5 };
  const obstacles = [{ x: 2, z: 0, halfWidth: .45, halfDepth: 1.1 }];
  scene.add(mesh, white, { offset: [2, 0, 0], scale: [.9, 1, 2.2], tint: [.9, .5, .25] });
  const targets = [[-2, 0], [0, -2], [3.4, 1.9]];
  const pickups = targets.map(([x, z]) => ({
    x, z, halfWidth: .3, halfDepth: .3,
    options: { offset: [x, .06, z], scale: [.35, .35, .35], yaw: .7, tint: [1, .87, .25] }
  }));
  const round = new CollectionRound(pickups.length, 30);
  const readout = document.querySelector('#round');
  const replay = document.querySelector('#replay');
  function updateReadout() {
    const result = round.state === 'won' ? 'Round complete' :
      round.state === 'lost' ? 'Time ran out' : Math.ceil(round.remaining) + ' seconds left';
    const label = round.collected.size + '/' + round.targets + ' sparks · ' + result;
    if (readout.textContent !== label) readout.textContent = label;
    replay.hidden = round.state === 'playing';
  }
  function reset() {
    round.reset();
    body.x = body.z = player.offset[0] = player.offset[2] = player.yaw = 0;
    for (const pickup of pickups) {
      if (pickup.object) scene.remove(pickup.object);
      pickup.object = scene.add(mesh, white, pickup.options);
    }
    updateReadout();
  }
  replay.addEventListener('click', reset);
  reset();
  const clamp = value => Math.max(-4, Math.min(4, value));
  const engine = new Engine({
    update(dt, keys) {
      if (round.state !== 'playing' || document.hidden) return;
      round.tick(dt);
      if (round.state !== 'playing') {
        updateReadout();
        return;
      }
      const { x, z } = keys.movement();
      moveBody(body, x * 3 * dt, z * 3 * dt, obstacles);
      body.x = clamp(body.x);
      body.z = clamp(body.z);
      player.offset[0] = body.x;
      player.offset[2] = body.z;
      if (x || z) player.yaw = Math.atan2(x, z);
      pickups.forEach((pickup, index) => {
        if (overlaps(body, pickup) && round.collect(index)) scene.remove(pickup.object);
      });
      updateReadout();
    },
    render() { scene.render(renderer); }
  });
  engine.start();
}

start().catch(error => {
  document.querySelector('#status').textContent = error.message;
});
"""


def check(project):
    config = json.loads((project / "womp.json").read_text(encoding="utf-8"))
    if not isinstance(config, dict) or config.get("schema") != 1:
        raise ValueError("womp.json must use schema 1.")
    title = config.get("title")
    if not isinstance(title, str) or not title.strip():
        raise ValueError("Set a nonempty project title.")
    for key in ("width", "height"):
        if type(config.get(key)) is not int or not 1 <= config[key] <= 4096:
            raise ValueError(f"{key} must be an integer in the range 1–4096.")
    required = ("index.html", "src/game.js", *(f"src/womp/{name}" for name in BASE_MODULES))
    missing = [name for name in required if not (project / name).is_file()]
    if missing:
        raise ValueError("Missing project files: " + ", ".join(missing))
    return config


def init(project, title):
    if not title.strip():
        raise ValueError("Set a nonempty project title.")
    project.mkdir(parents=True)
    (project / "src/womp").mkdir(parents=True)
    (project / "assets").mkdir()
    for module in (*BASE_MODULES, "collision.js", "round.js", "humanoids.js"):
        shutil.copyfile(ENGINE / module, project / "src/womp" / module)
    (project / "womp.json").write_text(json.dumps(
        {"schema": 1, "title": title, "width": 1280, "height": 720}, indent=2
    ) + "\n", encoding="utf-8")
    (project / "index.html").write_text(HTML, encoding="utf-8")
    (project / "src/game.js").write_text(GAME, encoding="utf-8")


def build(project, output):
    check(project)
    if output.is_relative_to(project):
        raise ValueError("Use a new output directory outside the game project.")
    output.mkdir(parents=True)
    for name in ("index.html", "womp.json"):
        shutil.copyfile(project / name, output / name)
    shutil.copytree(project / "src", output / "src")
    if (project / "assets").is_dir():
        shutil.copytree(project / "assets", output / "assets")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("init", help="Create a new game directory")
    create.add_argument("project", type=Path)
    create.add_argument("--title")
    validate = commands.add_parser("check", help="Check the project configuration and files")
    validate.add_argument("project", type=Path)
    package = commands.add_parser("build", help="Export files for a static web host")
    package.add_argument("project", type=Path)
    package.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    project = args.project.resolve()
    try:
        if args.command == "init":
            init(project, args.title if args.title is not None else project.name)
            print(f"Created {project}")
        elif args.command == "check":
            print(f"Validated {check(project)['title']}")
        else:
            build(project, args.out.resolve())
            print(f"Exported {args.out.resolve()}")
    except (OSError, ValueError) as error:
        print(f"womp: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
