import React, { useEffect, useRef, useState } from 'react';

const CYAN = 0x67e8f9;
const GOLD = 0xfacc15;
const VIOLET = 0xa78bfa;

function symbolHash(value) {
  let hash = 2166136261;
  for (const character of value) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function assetNodes(assets) {
  return (Array.isArray(assets) ? assets : [])
    .filter(asset => asset && typeof asset.sym === 'string' && asset.sym.trim())
    .map(asset => ({ symbol: asset.sym.toUpperCase(), change: asset.change24h }))
    .filter((asset, i, all) => all.findIndex(other => other.symbol === asset.symbol) === i)
    .slice(0, 6);
}

/**
 * Market nodes represent the existing displayed assets, not measured peers or geography.
 * A verified advancing block may pulse the core; no synthetic transaction flow is shown.
 * The parent preserves its approved SVG topology until WebGL successfully renders.
 */
export default function NodeTopologyScene({ assets, verifiedHead, onReady }) {
  const mount = useRef(null);
  const [ready, setReady] = useState(false);
  const readyCallback = useRef(onReady);
  const data = useRef({ nodes: assetNodes(assets), verifiedHead });
  const interaction = useRef({ rotation: 0, dragging: false, x: 0 });
  useEffect(() => { readyCallback.current = onReady; }, [onReady]);
  useEffect(() => { data.current = { nodes: assetNodes(assets), verifiedHead }; }, [assets, verifiedHead]);

  useEffect(() => {
    const host = mount.current;
    if (!host) return undefined;
    let dead = false, disposed = false, cleanup = () => {};
    const start = async () => {
      let renderer, observer, resizeObserver, raf = 0, group, geometry, material;
      const disposables = new Set();
      const nodes = [];
      let visible = true, previousHead = null, pulseAt = -Infinity, lastFrame = 0;
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      cleanup = () => {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(raf);
        observer?.disconnect();
        resizeObserver?.disconnect();
        document.removeEventListener('visibilitychange', refresh);
        motion.removeEventListener?.('change', refresh);
        host.removeEventListener('webglcontextlost', contextLost, true);
        window.removeEventListener('resize', resize);
        for (const resource of disposables) resource.dispose?.();
        renderer?.dispose();
        renderer?.domElement.remove();
      };
      let scene, camera, core, ring, THREE;
      function contextLost(event) {
        event.preventDefault();
        setReady(false);
        readyCallback.current?.(false);
        cleanup();
      }
      function resize() {
        if (!renderer || disposed) return;
        const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        if (motion.matches && visible) renderer.render(scene, camera);
      }
      function refresh() {
        if (dead || disposed || !renderer) return;
        cancelAnimationFrame(raf);
        raf = 0;
        if (!visible || document.hidden) return;
        raf = requestAnimationFrame(frame);
      }
      function updateNodes() {
        const current = data.current.nodes;
        for (let i = 0; i < nodes.length; i++) {
          const entry = nodes[i], asset = current[i];
          entry.mesh.visible = Boolean(asset);
          entry.link.visible = Boolean(asset);
          if (!asset) continue;
          if (entry.symbol !== asset.symbol) {
            const h = symbolHash(asset.symbol);
            const phi = Math.acos(2 * ((h % 997) / 997) - 1);
            const theta = (h % 360) * Math.PI / 180;
            const p = new THREE.Vector3().setFromSphericalCoords(1.67, phi, theta);
            entry.mesh.position.copy(p);
            const middle = p.clone().multiplyScalar(.62).add(new THREE.Vector3(0, .34, 0));
            const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,0,0), middle, p);
            entry.link.geometry.setFromPoints(curve.getPoints(24));
            entry.symbol = asset.symbol;
          }
          const change = asset.change == null || asset.change === '' ? NaN : Number(asset.change);
          entry.mesh.material.color.set(Number.isFinite(change) ? (change < 0 ? VIOLET : CYAN) : GOLD);
          entry.link.material.color.copy(entry.mesh.material.color);
        }
      }
      function frame(now) {
        if (dead || disposed || !renderer || !visible || document.hidden) return;
        if (motion.matches && lastFrame && now - lastFrame < 250) {
          raf = requestAnimationFrame(frame);
          return;
        }
        const delta = lastFrame ? Math.min(.05, (now - lastFrame) / 1000) : 0;
        lastFrame = now;
        updateNodes();
        const head = data.current.verifiedHead;
        if (Number.isSafeInteger(head) && head > 0) {
          if (previousHead != null && head > previousHead && !motion.matches) pulseAt = now;
          previousHead = head;
        } else {
          previousHead = null;
          pulseAt = -Infinity;
        }
        const pulse = Math.max(0, 1 - (now - pulseAt) / 900);
        core.scale.setScalar(1 + pulse * .16);
        ring.material.opacity = .10 + pulse * .35;
        ring.scale.setScalar(1 + (pulse > 0 ? (1 - pulse) * .8 : 0));
        if (!motion.matches && !interaction.current.dragging) interaction.current.rotation += delta * .12;
        group.rotation.y = interaction.current.rotation;
        renderer.render(scene, camera);
        // Reduced motion renders at a low rate so genuine data changes remain visible.
        raf = requestAnimationFrame(frame);
      }
      try {
        THREE = await import('three');
        if (dead) return;
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;';
        renderer.domElement.setAttribute('aria-hidden','true');
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(37, 1, .1, 50);
        camera.position.set(0, 0, 6.6);
        group = new THREE.Group();
        group.rotation.x = .18;
        scene.add(group);
        const track = resource => (disposables.add(resource), resource);
        geometry = track(new THREE.SphereGeometry(1.42, 32, 20));
        material = track(new THREE.MeshBasicMaterial({ color: 0x0b3253, transparent: true, opacity: .42 }));
        group.add(new THREE.Mesh(geometry, material));
        const grid = new THREE.LineSegments(
          track(new THREE.WireframeGeometry(geometry)),
          track(new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: .12 }))
        );
        group.add(grid);
        // Orbital lines retain the original cyan/gold visual language.
        for (let i = 0; i < 3; i++) {
          const orbit = new THREE.Mesh(
            track(new THREE.TorusGeometry(1.78 + i * .05, .008, 6, 90)),
            track(new THREE.MeshBasicMaterial({ color: i === 1 ? GOLD : CYAN, transparent: true, opacity: .27 }))
          );
          orbit.rotation.set(.62 + i * .75, .5 * i, .4 * i);
          group.add(orbit);
        }
        core = new THREE.Mesh(
          track(new THREE.IcosahedronGeometry(.42, 1)),
          track(new THREE.MeshBasicMaterial({ color: GOLD, wireframe: true, transparent: true, opacity: .65 }))
        );
        group.add(core);
        ring = new THREE.Mesh(
          track(new THREE.TorusGeometry(.75, .015, 6, 64)),
          track(new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: .10 }))
        );
        group.add(ring);
        const pointGeometry = track(new THREE.SphereGeometry(.085, 12, 8));
        for (let i = 0; i < 6; i++) {
          const mesh = new THREE.Mesh(pointGeometry, track(new THREE.MeshBasicMaterial({color:CYAN})));
          const link = new THREE.Line(track(new THREE.BufferGeometry()), track(new THREE.LineBasicMaterial({color:CYAN, transparent:true, opacity:.50})));
          mesh.visible = link.visible = false;
          group.add(mesh, link);
          nodes.push({ mesh, link, symbol: null });
        }
        host.appendChild(renderer.domElement);
        host.addEventListener('webglcontextlost', contextLost, true);
        document.addEventListener('visibilitychange', refresh);
        motion.addEventListener?.('change', refresh);
        if (typeof ResizeObserver === 'function') {
          resizeObserver = new ResizeObserver(resize);
          resizeObserver.observe(host);
        } else window.addEventListener('resize', resize);
        if (typeof IntersectionObserver === 'function') {
          observer = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; refresh(); });
          observer.observe(host);
        }
        resize();
        updateNodes();
        renderer.render(scene, camera);
        setReady(true);
        readyCallback.current?.(true);
        refresh();
      } catch {
        cleanup();
        if (!dead) { setReady(false); readyCallback.current?.(false); }
      }
    };
    start();
    return () => { dead = true; cleanup(); };
  }, []);

  const rotate = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    interaction.current.rotation += event.key === 'ArrowLeft' ? -.18 : .18;
  };
  return (
    <div ref={mount} className="absolute inset-[4%] z-[5] rounded-full outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80"
      role="img" aria-label="3D market topology: asset nodes, illustrative positions; use arrow keys or drag to rotate"
      tabIndex={ready ? 0 : -1} aria-hidden={!ready} style={{touchAction:'pan-y', pointerEvents:ready ? 'auto' : 'none'}} data-node-topology-renderer="three-webgl"
      onKeyDown={rotate}
      onPointerDown={event => {
        interaction.current.dragging = true;
        interaction.current.x = event.clientX;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={event => {
        if (!interaction.current.dragging) return;
        interaction.current.rotation += (event.clientX - interaction.current.x) * .007;
        interaction.current.x = event.clientX;
      }}
      onPointerUp={() => { interaction.current.dragging = false; }}
      onPointerCancel={() => { interaction.current.dragging = false; }}
      onLostPointerCapture={() => { interaction.current.dragging = false; }} />
  );
}
