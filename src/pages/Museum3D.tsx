/**
 * The 3D hall. This module (and three.js with it) is only downloaded when the
 * visitor opens /musee-3d. Everything it creates is released on unmount: the
 * render loop, listeners, observers, geometries, materials and the WebGL context
 * itself, so leaving the page gives the GPU memory back.
 */
import { useEffect, useRef, useState } from 'react';
import {
  AmbientLight,
  CylinderGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  WebGLRenderer,
  type Material,
  type BufferGeometry,
} from 'three';
import { useJson, type RoomIndex } from '../lib/data';
import { pick, useLang, useT } from '../lib/i18n';
import { Link, navigate } from '../lib/router';
import { canUseWebGL } from '../lib/settings';
import { Status } from '../components/Status';
import { setGauge, track, trackedListener, trackedObserver } from '../performance/resourceTracker';

const OWNER = 'museum3d';

export default function Museum3D() {
  const t = useT();
  const lang = useLang();
  const { data: rooms, error, loading } = useJson<RoomIndex[]>('/data/rooms.json');
  const [forced, setForced] = useState(false);
  const [webgl] = useState(canUseWebGL);
  const enabled = webgl || forced;

  useEffect(() => {
    document.title = `${t('m3dTitle')} — HUMANITY 2046`;
  }, [t]);

  return (
    <section className="m3d">
      <h1 tabIndex={-1}>{t('m3dTitle')}</h1>
      <Status loading={loading} error={error} />
      {rooms && enabled && (
        <>
          <p className="muted">{t('m3dText')}</p>
          <Hall rooms={rooms} lang={lang} />
        </>
      )}
      {rooms && !enabled && (
        <>
          <p className="muted">{t('m3dFallback')}</p>
          <button className="btn small" onClick={() => setForced(true)}>
            {t('m3dEnable')}
          </button>
        </>
      )}
      {rooms && (
        <nav aria-label={t('rooms')}>
          <ul className="chips">
            {rooms.map((r) => (
              <li key={r.id}>
                <Link className="chip" href={`/salles/${r.id}`} style={{ ['--h' as string]: r.hue }}>
                  {pick(r.title, lang)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  );
}

function Hall({ rooms, lang }: { rooms: RoomIndex[]; lang: 'fr' | 'en' }) {
  const host = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    const releases: Array<() => void> = [];
    const geometries: BufferGeometry[] = [];
    const materials: Material[] = [];

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'low-power', alpha: true });
    } catch {
      el.textContent = 'WebGL unavailable';
      return;
    }
    releases.push(track('webglContext', OWNER));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const scene = new Scene();
    const camera = new PerspectiveCamera(50, 1, 0.1, 100);
    scene.add(new AmbientLight(0xffffff, 0.35));
    const key = new PointLight(0xffffff, 60, 40);
    key.position.set(0, 8, 0);
    scene.add(key);

    // One shared geometry for every pillar keeps GPU buffers to a minimum.
    const pillarGeo = new CylinderGeometry(0.55, 0.7, 3, 24, 1);
    const coreGeo = new IcosahedronGeometry(1.1, 1);
    const floorGeo = new RingGeometry(3.5, 8.5, 64, 1);
    geometries.push(pillarGeo, coreGeo, floorGeo);

    const floorMat = new MeshStandardMaterial({ color: 0x0b0e24, emissive: 0x111640, roughness: 0.9 });
    const floor = new Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const coreMat = new MeshStandardMaterial({ color: 0xffcc00, emissive: 0xff2e63, emissiveIntensity: 0.6, wireframe: true });
    const core = new Mesh(coreGeo, coreMat);
    core.position.y = 2;
    scene.add(core);
    materials.push(floorMat, coreMat);

    const ring = new Group();
    const pillars: Mesh[] = [];
    const R = 6;
    rooms.forEach((room, i) => {
      const a = (i / rooms.length) * Math.PI * 2;
      const color = new Color().setHSL(room.hue / 360, 0.85, 0.55);
      const mat = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.2 });
      materials.push(mat);
      const m = new Mesh(pillarGeo, mat);
      m.position.set(Math.cos(a) * R, 1.5, Math.sin(a) * R);
      m.userData.id = room.id;
      pillars.push(m);
      ring.add(m);
    });
    scene.add(ring);

    /* ---- sizing ---- */
    const resize = () => {
      const w = el.clientWidth || 1;
      const h = Math.max(280, Math.min(560, w * 0.6));
      renderer.setSize(w, h, true);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const [observer, stopObserver] = trackedObserver(new ResizeObserver(resize), OWNER);
    observer.observe(el);
    releases.push(stopObserver);

    /* ---- interaction ---- */
    const ray = new Raycaster();
    const ptr = new Vector2(2, 2); // off-screen until the pointer moves
    let hovered: Mesh | null = null;
    let drag = false;
    let lastX = 0;
    let yaw = 0;
    let velocity = 0.0016; // gentle auto-rotation

    const toNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    const canvas = renderer.domElement;
    releases.push(
      trackedListener(canvas, 'pointermove', ((e: PointerEvent) => {
        toNdc(e);
        if (drag) {
          velocity = (e.clientX - lastX) * 0.0009;
          yaw += velocity * 4;
          lastX = e.clientX;
        }
      }) as EventListener, OWNER),
      trackedListener(canvas, 'pointerdown', ((e: PointerEvent) => {
        drag = true;
        lastX = e.clientX;
      }) as EventListener, OWNER),
      trackedListener(window, 'pointerup', () => (drag = false), OWNER),
      trackedListener(canvas, 'pointerleave', () => ptr.set(2, 2), OWNER),
      trackedListener(canvas, 'click', () => {
        if (hovered) navigate(`/salles/${hovered.userData.id as string}`);
      }, OWNER),
    );

    /* ---- render loop: stops itself when the tab is hidden ---- */
    let raf = 0;
    let releaseRaf: (() => void) | null = null;
    const frame = (time: number) => {
      raf = requestAnimationFrame(frame);
      if (!drag) {
        velocity += (0.0016 - velocity) * 0.02; // ease back to auto-rotation
        yaw += velocity;
      }
      camera.position.set(Math.sin(yaw) * 13, 6.5, Math.cos(yaw) * 13);
      camera.lookAt(0, 1.4, 0);
      core.rotation.y = time * 0.0004;
      core.rotation.x = time * 0.00025;

      ray.setFromCamera(ptr, camera);
      const hit = (ray.intersectObjects(pillars, false)[0]?.object as Mesh | undefined) ?? null;
      if (hit !== hovered) {
        if (hovered) (hovered.material as MeshStandardMaterial).emissiveIntensity = 0.25;
        if (hit) (hit.material as MeshStandardMaterial).emissiveIntensity = 0.9;
        hovered = hit;
        canvas.style.cursor = hit ? 'pointer' : 'grab';
        setHover(hit ? (hit.userData.id as string) : null);
      }
      renderer.render(scene, camera);
    };
    const start = () => {
      if (raf) return;
      releaseRaf = track('raf', OWNER);
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
      releaseRaf?.();
      releaseRaf = null;
    };
    releases.push(trackedListener(document, 'visibilitychange', () => (document.hidden ? stop() : start()), OWNER));
    start();

    const info = renderer.info.memory;
    setGauge('webglGeometry', OWNER, info.geometries);
    setGauge('webglTexture', OWNER, info.textures);
    setGauge('webglProgram', OWNER, renderer.info.programs?.length ?? 0);

    return () => {
      stop();
      releases.forEach((r) => r());
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      setGauge('webglGeometry', OWNER, 0);
      setGauge('webglTexture', OWNER, 0);
      setGauge('webglProgram', OWNER, 0);
    };
  }, [rooms]);

  const room = hover ? rooms.find((r) => r.id === hover) : null;
  return (
    <div className="hall" style={room ? { ['--h' as string]: room.hue } : undefined}>
      <div ref={host} className="hall-canvas" />
      <p className="hall-label" aria-live="polite">
        {room ? `${pick(room.title, lang)} — ${pick(room.tagline, lang)}` : ' '}
      </p>
    </div>
  );
}
