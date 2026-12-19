import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import modelUrl from "./assets/xbox360-controller-hd.glb?url";
import { BADGES } from "./model";

/* ==========================================================================
   The real Xbox 360 pad, rendered from the HD GLB the project owner supplied.

   The GLB is one mesh, so the buttons are invisible hit targets projected
   from measured model-space points. Hovering or focusing a row lights a ring
   on the real button; nothing white floats over the controller.
   Drag for a full 360-degree orbit, wheel/pinch to zoom. The list stays the
   accessible, keyboard-driven control surface.
   ========================================================================== */

type Anchor = {
  /** Button centre on the model surface, in metres. */
  p: readonly [x: number, y: number, z: number];
  /** Surface normal, used to hide targets on the far side of the pad. */
  n: readonly [x: number, y: number, z: number];
  /** Halo sprite size; the ring itself is about 0.68 of this. */
  size: number;
  /** Which half of the orbit can see this control. Bumpers sit above the
      triggers, so the two cannot both be on screen at once. */
  view?: "top" | "back";
};

// Model space is metres, Y up, top face +Y. Face buttons, D-pad arms and
// sticks come from the loose mesh components in the GLB; the five text-node
// transforms gave the original anchors. The shoulders and triggers use their
// front-edge components.
const ANCHORS: Record<string, Anchor> = {
  lefttrigger: { p: [-0.04434, 0.02396, -0.05318], n: [0, 0.1, -0.99], size: 0.026, view: "back" },
  righttrigger: { p: [0.03787, 0.02404, -0.05675], n: [0, 0.1, -0.99], size: 0.026, view: "back" },
  leftshoulder: { p: [-0.04044, 0.04316, -0.05456], n: [0, 0, -1], size: 0.022, view: "back" },
  rightshoulder: { p: [0.03662, 0.04280, -0.05763], n: [0, 0, -1], size: 0.022, view: "back" },
  leftstick: { p: [-0.0462, 0.0633, -0.0265], n: [0, 1, 0], size: 0.05 },
  rightstick: { p: [0.0179, 0.0633, 0.0012], n: [0, 1, 0], size: 0.05 },
  dpup: { p: [-0.0252, 0.0591, -0.0072], n: [0, 1, 0], size: 0.024 },
  dpdown: { p: [-0.0236, 0.0591, 0.0158], n: [0, 1, 0], size: 0.024 },
  dpleft: { p: [-0.0363, 0.0591, 0.0049], n: [0, 1, 0], size: 0.024 },
  dpright: { p: [-0.0125, 0.0591, 0.0036], n: [0, 1, 0], size: 0.024 },
  back: { p: [-0.0184, 0.054, -0.0243], n: [0, 1, 0], size: 0.028 },
  start: { p: [0.0136, 0.054, -0.0257], n: [0, 1, 0], size: 0.028 },
  guide: { p: [-0.0024, 0.053, -0.025], n: [0, 1, 0], size: 0.032 },
  y: { p: [0.04111, 0.0483, -0.039115], n: [0, 1, 0], size: 0.026 },
  x: { p: [0.030301, 0.0488, -0.026234], n: [0, 1, 0], size: 0.026 },
  b: { p: [0.053803, 0.0458, -0.028378], n: [0, 1, 0], size: 0.026 },
  a: { p: [0.042995, 0.0462, -0.015497], n: [0, 1, 0], size: 0.026 }
};

/** A soft green ring, drawn once and shared by every target. */
function haloTexture(color: string) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const centre = size / 2;
  context.strokeStyle = color;
  context.lineWidth = 12;
  context.shadowColor = color;
  context.shadowBlur = 30;
  context.beginPath();
  context.arc(centre, centre, size * 0.34, 0, Math.PI * 2);
  context.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const HOTSPOT_IDS = Object.keys(ANCHORS).sort(
  (a, b) => Number(a.includes("trigger")) - Number(b.includes("trigger"))
);

export function ControllerModel3D({
  active,
  onPick,
  onHover,
  fallback
}: {
  active: string | null;
  onPick: (output: string) => void;
  onHover: (output: string | null) => void;
  fallback?: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hotspots = useRef(new Map<string, HTMLButtonElement>());
  const activeRef = useRef(active);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.82;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
    // Open looking down at the top face from above, as before the rear
    // trigger-test view. The full 360 orbit below still reaches the triggers
    // when needed.
    camera.position.set(0, 0.27, 0.11);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.025, -0.002);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.12;
    controls.maxDistance = 0.48;
    // Full 360 orbit: the triggers live under the top shell, so the camera
    // must be able to go below the pad to see them.
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI - 0.05;
    controls.update();

    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(0.22, 0.35, 0.25);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.05;
    key.shadow.camera.far = 1;
    key.shadow.camera.left = -0.22;
    key.shadow.camera.right = 0.22;
    key.shadow.camera.top = 0.22;
    key.shadow.camera.bottom = -0.22;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x9fc9ff, 0.7);
    fill.position.set(-0.25, 0.2, 0.1);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffffff, 0.9);
    rim.position.set(0, 0.12, -0.3);
    scene.add(rim);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x101010, 0.5));

    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    scene.environmentIntensity = 0.32;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.6),
      new THREE.ShadowMaterial({ opacity: 0.38 })
    );
    shadow.material.depthWrite = false;
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.0006;
    shadow.receiveShadow = true;
    scene.add(shadow);

    const focus = getComputedStyle(document.documentElement)
      .getPropertyValue("--xn-color-focus")
      .trim();
    const texture = focus ? haloTexture(focus) : null;
    const halos = new Map<string, THREE.Sprite>();

    if (texture) {
      for (const [id, anchor] of Object.entries(ANCHORS)) {
        if (
          id === "leftshoulder" ||
          id === "rightshoulder" ||
          id === "lefttrigger" ||
          id === "righttrigger"
        ) {
          continue;
        }
        const material = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          opacity: 0.9,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const sprite = new THREE.Sprite(material);
        sprite.position.set(...anchor.p);
        sprite.scale.set(anchor.size, anchor.size, 1);
        sprite.visible = false;
        scene.add(sprite);
        halos.set(id, sprite);
      }
    }

    const anchors = Object.entries(ANCHORS).map(([id, anchor]) => ({
      id,
      point: new THREE.Vector3(...anchor.p),
      normal: new THREE.Vector3(...anchor.n).normalize(),
      size: anchor.size,
      view: anchor.view
    }));

    const highlights = new Map<string, THREE.Mesh>();
    let model: THREE.Object3D | null = null;
    let controllerMesh: THREE.Mesh | null = null;
    let frame = 0;
    let stopped = false;

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (stopped) return;
        model = gltf.scene;
        model.traverse((object) => {
          if ((object as THREE.Mesh).isMesh) {
            object.castShadow = true;
            object.receiveShadow = true;
            const mesh = object as THREE.Mesh;
            const count = mesh.geometry?.attributes.position?.count ?? 0;
            const current =
              controllerMesh?.geometry?.attributes.position?.count ?? 0;
            if (count > current) controllerMesh = mesh;
          }
        });
        scene.add(model);
        // The bumpers are separate loose parts of the same mesh. Highlight the
        // actual part instead of drawing a circle over a bar-shaped button.
        if (controllerMesh) {
          const geometry = controllerMesh.geometry as THREE.BufferGeometry;
          const position = geometry.attributes.position as THREE.BufferAttribute;
          const index = geometry.index;
          if (index) {
            const parent = new Int32Array(position.count);
            for (let i = 0; i < parent.length; i++) parent[i] = i;
            const find = (value: number): number => {
              let root = value;
              while (parent[root] !== root) {
                parent[root] = parent[parent[root]];
                root = parent[root];
              }
              return root;
            };
            const union = (a: number, b: number) => {
              const ra = find(a);
              const rb = find(b);
              if (ra !== rb) parent[rb] = ra;
            };
            for (let i = 0; i < index.count; i += 3) {
              union(index.getX(i), index.getX(i + 1));
              union(index.getX(i + 1), index.getX(i + 2));
            }
            const groups = new Map<number, number[]>();
            for (let i = 0; i < position.count; i++) {
              const root = find(i);
              const list = groups.get(root);
              if (list) list.push(i);
              else groups.set(root, [i]);
            }
            const centroids = new Map<
              number,
              { x: number; y: number; z: number; count: number }
            >();
            for (const [root, vertices] of groups) {
              if (vertices.length < 20) continue;
              let x = 0;
              let y = 0;
              let z = 0;
              for (const vertex of vertices) {
                x += position.getX(vertex);
                y += position.getY(vertex);
                z += position.getZ(vertex);
              }
              centroids.set(root, {
                x: x / vertices.length,
                y: y / vertices.length,
                z: z / vertices.length,
                count: vertices.length
              });
            }
            const targets: Record<string, readonly [number, number, number]> = {
              leftshoulder: [-0.04044, 0.04316, -0.05456],
              rightshoulder: [0.03662, 0.0428, -0.05763],
              lefttrigger: [-0.04434, 0.02396, -0.05318],
              righttrigger: [0.03787, 0.02404, -0.05675]
            };
            for (const [id, target] of Object.entries(targets)) {
              let bestRoot = -1;
              let bestDistance = Infinity;
              for (const [root, centre] of centroids) {
                const distance =
                  (centre.x - target[0]) ** 2 +
                  (centre.y - target[1]) ** 2 +
                  (centre.z - target[2]) ** 2;
                if (distance < bestDistance) {
                  bestDistance = distance;
                  bestRoot = root;
                }
              }
              if (bestRoot < 0 || Math.sqrt(bestDistance) > 0.01) continue;
              const triangles: number[] = [];
              for (let i = 0; i < index.count; i += 3) {
                if (find(index.getX(i)) === bestRoot) {
                  triangles.push(
                    index.getX(i),
                    index.getX(i + 1),
                    index.getX(i + 2)
                  );
                }
              }
              if (!triangles.length) continue;
              const highlightGeometry = new THREE.BufferGeometry();
              for (const name of ["position", "normal", "uv"]) {
                const attribute = geometry.attributes[name];
                if (attribute) highlightGeometry.setAttribute(name, attribute);
              }
              highlightGeometry.setIndex(triangles);
              highlightGeometry.computeBoundingSphere();
              const highlightMaterial = new THREE.MeshBasicMaterial({
                color: 0x52b043,
                transparent: true,
                opacity: 0.72,
                depthTest: false,
                depthWrite: false,
                side: THREE.DoubleSide
              });
              const highlight = new THREE.Mesh(
                highlightGeometry,
                highlightMaterial
              );
              highlight.visible = false;
              highlight.frustumCulled = false;
              highlight.renderOrder = 2;
              controllerMesh.add(highlight);
              highlights.set(id, highlight);
            }

          }
        }
        setReady(true);
      },
      undefined,
      () => {
        if (stopped) return;
        stopped = true;
        setFailed(true);
      }
    );

    const render = () => {
      if (stopped) return;
      frame = requestAnimationFrame(render);
      controls.update();
      renderer.render(scene, camera);

      const width = host.clientWidth;
      const height = host.clientHeight;
      const activeId = activeRef.current;
      const now = performance.now() / 1000;

      for (const anchor of anchors) {
        const element = hotspots.current.get(anchor.id);
        const halo = halos.get(anchor.id);
        if (!element) continue;

        if (!model) {
          element.style.pointerEvents = "none";
          if (halo) halo.visible = false;
          continue;
        }

        const world = anchor.point.clone().applyMatrix4(model.matrixWorld);
        const direction = camera.position.clone().sub(world).normalize();
        const facing = anchor.normal.dot(direction) > 0.08;
        const point = world.clone().project(camera);
        // Bumpers and triggers are stacked on the far edge. A bumper is only
        // readable from the top half of the orbit; its trigger is only
        // readable from the back half. This keeps the two rings from landing
        // on top of each other.
        const side =
          !anchor.view ||
          (anchor.view === "top" && camera.position.z > 0.02) ||
          (anchor.view === "back" && camera.position.z < -0.02);
        const visible = facing && side && point.z < 1;

        element.style.left = `${(point.x * 0.5 + 0.5) * width}px`;
        element.style.top = `${(-point.y * 0.5 + 0.5) * height}px`;
        element.style.pointerEvents = visible ? "auto" : "none";

        const selected = visible && activeId === anchor.id;
        if (halo) {
          halo.visible = selected;
          if (selected) {
            const pulse = 1 + Math.sin(now * 5) * 0.06;
            halo.scale.set(anchor.size * pulse, anchor.size * pulse, 1);
          }
        }
        const highlight = highlights.get(anchor.id);
        if (highlight) {
          highlight.visible = selected;
          if (selected) {
            const material = highlight.material as THREE.MeshBasicMaterial;
            material.opacity = 0.58 + Math.sin(now * 5) * 0.12;
          }
        }
      }
    };
    render();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      for (const halo of halos.values()) {
        (halo.material as THREE.SpriteMaterial).dispose();
      }
      texture?.dispose();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          if (!material) continue;
          for (const value of Object.values(material)) {
            if ((value as THREE.Texture)?.isTexture) (value as THREE.Texture).dispose();
          }
          material.dispose();
        }
      });
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  if (failed) return <>{fallback}</>;

  return (
    <div className="x1-lab-pad3d" ref={hostRef} aria-hidden="true">
      <canvas ref={canvasRef} />
      {!ready ? <div className="x1-lab-pad3d-loading" /> : null}
      {HOTSPOT_IDS.map((id) => (
        <button
          key={id}
          type="button"
          tabIndex={-1}
          className="x1-lab-pad3d-hotspot"
          data-output={id}
          data-active={active === id ? "true" : undefined}
          ref={(element) => {
            if (element) hotspots.current.set(id, element);
            else hotspots.current.delete(id);
          }}
          onMouseEnter={() => onHover(id)}
          onMouseLeave={() => onHover(null)}
          onClick={() => onPick(id)}
          aria-label={BADGES[id] ?? id}
        >
          {id === "leftshoulder" ||
          id === "rightshoulder" ||
          id === "lefttrigger" ||
          id === "righttrigger" ? (
            <span className="x1-lab-pad3d-tag">{BADGES[id]}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
