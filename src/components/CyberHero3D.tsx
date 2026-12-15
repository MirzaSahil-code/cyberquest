import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

function createShieldShape(scale: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 1.35 * scale);
  s.bezierCurveTo(0.55 * scale, 1.32 * scale, 1.02 * scale, 1.08 * scale, 1.05 * scale, 0.96 * scale);
  s.bezierCurveTo(1.06 * scale, 0.25 * scale, 0.88 * scale, -0.58 * scale, 0, -1.36 * scale);
  s.bezierCurveTo(-0.88 * scale, -0.58 * scale, -1.06 * scale, 0.25 * scale, -1.05 * scale, 0.96 * scale);
  s.bezierCurveTo(-1.02 * scale, 1.08 * scale, -0.55 * scale, 1.32 * scale, 0, 1.35 * scale);
  return s;
}

export function CyberHero3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);
  const [interactionMode, setInteractionMode] = useState<'rotate' | 'move'>('rotate');
  const [isDragging, setIsDragging] = useState(false);

  const modeRef = useRef<'rotate' | 'move'>('rotate');
  const resetActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    modeRef.current = interactionMode;
  }, [interactionMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 520, container.clientHeight || 460);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 520) / (container.clientHeight || 460),
      0.1,
      100,
    );
    camera.position.set(0, 0.15, 6.2);

    // Environment reflections for metallic shield surfaces
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Studio three-point lighting
    const ambientLight = new THREE.AmbientLight(0x9aa9be, 0.65);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x00f5a0, 2.2);
    keyLight.position.set(3.5, 4.2, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00cfff, 1.9);
    rimLight.position.set(-4.2, -2.0, 3.0);
    scene.add(rimLight);

    const violetBack = new THREE.PointLight(0x7867ff, 2.8, 12);
    violetBack.position.set(0, 1.8, -2.8);
    scene.add(violetBack);

    // Disposables registry
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    // Master assembly group
    const masterGroup = new THREE.Group();
    scene.add(masterGroup);

    // 1. Holographic Digital Globe
    const globeGroup = new THREE.Group();
    masterGroup.add(globeGroup);

    const globeGeo = new THREE.IcosahedronGeometry(2.05, 2);
    geometries.push(globeGeo);
    const globeMat = new THREE.MeshBasicMaterial({
      color: 0x00cfff,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
    });
    materials.push(globeMat);
    const holographicGlobe = new THREE.Mesh(globeGeo, globeMat);
    globeGroup.add(holographicGlobe);

    // 2. Instanced network nodes along Fibonacci sphere
    const nodeCount = isSoftwareGl ? 32 : 54;
    const nodeGeo = new THREE.SphereGeometry(0.036, 10, 10);
    geometries.push(nodeGeo);
    const nodeMat = new THREE.MeshBasicMaterial({
      color: 0x00f5a0,
      transparent: true,
      opacity: 0.9,
    });
    materials.push(nodeMat);
    const nodeInstanced = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
    const dummyObj = new THREE.Object3D();
    const goldenRatio = (1 + Math.sqrt(5)) / 2;
    const nodePositions: THREE.Vector3[] = [];
    for (let i = 0; i < nodeCount; i++) {
      const theta = (2 * Math.PI * i) / goldenRatio;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / nodeCount);
      const r = 2.08;
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);
      nodePositions.push(new THREE.Vector3(x, y, z));
      dummyObj.position.set(x, y, z);
      dummyObj.scale.setScalar(i % 5 === 0 ? 1.45 : 0.85);
      dummyObj.updateMatrix();
      nodeInstanced.setMatrixAt(i, dummyObj.matrix);
    }
    nodeInstanced.instanceMatrix.needsUpdate = true;
    globeGroup.add(nodeInstanced);

    // 3. Abstract network connections between nearby nodes
    const linkCoords: number[] = [];
    for (let i = 0; i < nodePositions.length; i++) {
      for (let j = i + 1; j < nodePositions.length; j++) {
        if (nodePositions[i].distanceTo(nodePositions[j]) < 1.35) {
          linkCoords.push(
            nodePositions[i].x,
            nodePositions[i].y,
            nodePositions[i].z,
            nodePositions[j].x,
            nodePositions[j].y,
            nodePositions[j].z,
          );
        }
      }
    }
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.Float32BufferAttribute(linkCoords, 3));
    geometries.push(linkGeo);
    const linkMat = new THREE.LineBasicMaterial({
      color: 0x00cfff,
      transparent: true,
      opacity: 0.24,
    });
    materials.push(linkMat);
    const networkLinks = new THREE.LineSegments(linkGeo, linkMat);
    globeGroup.add(networkLinks);

    // 4. Orbital security rings
    const ringGeo1 = new THREE.TorusGeometry(2.42, 0.012, 12, 96);
    geometries.push(ringGeo1);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x00f5a0,
      transparent: true,
      opacity: 0.42,
    });
    materials.push(ringMat1);
    const orbitRing1 = new THREE.Mesh(ringGeo1, ringMat1);
    orbitRing1.rotation.set(Math.PI * 0.38, Math.PI * 0.14, 0);
    masterGroup.add(orbitRing1);

    const ringGeo2 = new THREE.TorusGeometry(2.65, 0.009, 10, 96);
    geometries.push(ringGeo2);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x7867ff,
      transparent: true,
      opacity: 0.32,
    });
    materials.push(ringMat2);
    const orbitRing2 = new THREE.Mesh(ringGeo2, ringMat2);
    orbitRing2.rotation.set(-Math.PI * 0.34, Math.PI * 0.28, 0.2);
    masterGroup.add(orbitRing2);

    // 5. Composite 3D Cybersecurity Shield Group (independent drag & rotation)
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(0, 0.04, 0.25);
    masterGroup.add(shieldGroup);

    // Outer metallic titanium bezel shield
    const outerShape = createShieldShape(1.0);
    const outerExtrude = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 3,
    });
    outerExtrude.center();
    geometries.push(outerExtrude);
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x16243d,
      metalness: 0.86,
      roughness: 0.24,
    });
    materials.push(titaniumMat);
    const outerShieldMesh = new THREE.Mesh(outerExtrude, titaniumMat);
    shieldGroup.add(outerShieldMesh);

    // Inner obsidian-emerald shield face
    const innerShape = createShieldShape(0.84);
    const innerExtrude = new THREE.ExtrudeGeometry(innerShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    innerExtrude.center();
    geometries.push(innerExtrude);
    const innerGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x071422,
      metalness: 0.45,
      roughness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      emissive: 0x003324,
      emissiveIntensity: 0.55,
    });
    materials.push(innerGlassMat);
    const innerShieldMesh = new THREE.Mesh(innerExtrude, innerGlassMat);
    innerShieldMesh.position.z = 0.03;
    shieldGroup.add(innerShieldMesh);

    // Glowing emerald edge trim contour
    const contourPoints = outerShape.getPoints(48).map((p) => new THREE.Vector3(p.x * 0.9, p.y * 0.9, 0.165));
    const contourGeo = new THREE.BufferGeometry().setFromPoints(contourPoints);
    geometries.push(contourGeo);
    const contourMat = new THREE.LineBasicMaterial({
      color: 0x00f5a0,
      transparent: true,
      opacity: 0.85,
    });
    materials.push(contourMat);
    const contourLine = new THREE.LineLoop(contourGeo, contourMat);
    shieldGroup.add(contourLine);

    // Central crystalline security lock core
    const crestRingGeo = new THREE.TorusGeometry(0.42, 0.026, 14, 48);
    geometries.push(crestRingGeo);
    const crestRingMat = new THREE.MeshStandardMaterial({
      color: 0x00f5a0,
      emissive: 0x00f5a0,
      emissiveIntensity: 0.75,
      metalness: 0.65,
      roughness: 0.2,
    });
    materials.push(crestRingMat);
    const crestRing = new THREE.Mesh(crestRingGeo, crestRingMat);
    crestRing.position.z = 0.19;
    shieldGroup.add(crestRing);

    const coreCrystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    geometries.push(coreCrystalGeo);
    const coreCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x00cfff,
      emissive: 0x00f5a0,
      emissiveIntensity: 0.5,
      metalness: 0.8,
      roughness: 0.15,
    });
    materials.push(coreCrystalMat);
    const coreCrystal = new THREE.Mesh(coreCrystalGeo, coreCrystalMat);
    coreCrystal.position.z = 0.24;
    shieldGroup.add(coreCrystal);

    // 6. Subtle drifting particle data stream
    const particleCount = isSoftwareGl ? 60 : 120;
    const pCoords = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pCoords[i * 3] = (Math.random() - 0.5) * 7.5;
      pCoords[i * 3 + 1] = (Math.random() - 0.5) * 5.2;
      pCoords[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.8;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pCoords, 3));
    geometries.push(pGeo);
    const pMat = new THREE.PointsMaterial({
      color: 0x00f5a0,
      size: 0.028,
      transparent: true,
      opacity: 0.55,
    });
    materials.push(pMat);
    const dataParticles = new THREE.Points(pGeo, pMat);
    scene.add(dataParticles);

    // Interactive Moveable & Rotatable Shield State
    let activePointerId: number | null = null;
    let lastClientX = 0;
    let lastClientY = 0;
    let dragAction: 'rotate' | 'move' = 'rotate';

    let targetRotX = 0;
    let targetRotY = 0;
    let velRotX = 0;
    let velRotY = 0;

    let targetShieldX = 0;
    let targetShieldY = 0.04;
    let hoverTiltX = 0;
    let hoverTiltY = 0;

    resetActionRef.current = () => {
      targetRotX = 0;
      targetRotY = 0;
      velRotX = 0;
      velRotY = 0;
      targetShieldX = 0;
      targetShieldY = 0.04;
      hoverTiltX = 0;
      hoverTiltY = 0;
      if (prefersReducedMotion) {
        masterGroup.rotation.set(0, 0, 0);
        shieldGroup.position.set(0, 0.04, 0.25);
        renderer.render(scene, camera);
      }
    };

    const handlePointerDown = (ev: PointerEvent) => {
      activePointerId = ev.pointerId;
      lastClientX = ev.clientX;
      lastClientY = ev.clientY;
      dragAction = ev.shiftKey || ev.button === 2 || modeRef.current === 'move' ? 'move' : 'rotate';
      velRotX = 0;
      velRotY = 0;
      setIsDragging(true);
      try {
        container.setPointerCapture(ev.pointerId);
      } catch {
        // Ignore capture errors on synthetic events
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      if (activePointerId === ev.pointerId) {
        const dx = ev.clientX - lastClientX;
        const dy = ev.clientY - lastClientY;
        lastClientX = ev.clientX;
        lastClientY = ev.clientY;

        if (dragAction === 'move') {
          targetShieldX = Math.max(-1.65, Math.min(1.65, targetShieldX + dx * 0.0085));
          targetShieldY = Math.max(-1.05, Math.min(1.15, targetShieldY - dy * 0.0085));
          hoverTiltY = Math.max(-0.35, Math.min(0.35, dx * 0.025));
          hoverTiltX = Math.max(-0.28, Math.min(0.28, dy * 0.025));
        } else {
          const dRotY = dx * 0.011;
          const dRotX = dy * 0.009;
          targetRotY += dRotY;
          targetRotX = Math.max(-1.25, Math.min(1.25, targetRotX + dRotX));
          velRotY = dRotY * 0.55;
          velRotX = dRotX * 0.55;
        }

        if (prefersReducedMotion) {
          masterGroup.rotation.set(targetRotX, targetRotY, 0);
          shieldGroup.position.set(targetShieldX, targetShieldY, 0.25);
          renderer.render(scene, camera);
        }
        return;
      }

      // Gentle hover tilt when pointer is hovering freely
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
      hoverTiltY = nx * 0.18;
      hoverTiltX = -ny * 0.14;
    };

    const stopDragging = (ev: PointerEvent) => {
      if (activePointerId !== ev.pointerId) return;
      activePointerId = null;
      setIsDragging(false);
      try {
        if (container.hasPointerCapture(ev.pointerId)) {
          container.releasePointerCapture(ev.pointerId);
        }
      } catch {
        // ignore
      }
    };

    const handlePointerLeave = () => {
      hoverTiltX = 0;
      hoverTiltY = 0;
    };

    const handleContextMenu = (ev: MouseEvent) => {
      ev.preventDefault();
    };

    container.addEventListener('pointerdown', handlePointerDown);
    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerup', stopDragging);
    container.addEventListener('pointercancel', stopDragging);
    container.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    container.addEventListener('contextmenu', handleContextMenu);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Context loss handling
    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastTime = performance.now();

    const afterDraw = (onReady: () => void) => {
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(onReady);
        return;
      }
      const gl2 = gl as WebGL2RenderingContext;
      const sync = typeof gl2.fenceSync === 'function' ? gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        timerId = window.setTimeout(onReady, 32);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl2.deleteSync(sync);
          return;
        }
        const status = gl2.clientWaitSync(sync, 0, 0);
        if (status === gl2.TIMEOUT_EXPIRED) {
          timerId = window.setTimeout(poll, 4);
        } else {
          gl2.deleteSync(sync);
          onReady();
        }
      };
      timerId = window.setTimeout(poll, 16);
    };

    const renderFrame = (now: number) => {
      if (disposed || contextLost) return;
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsed += dt;

      // Subtle continuous orbital motion
      globeGroup.rotation.y += dt * 0.16;
      globeGroup.rotation.x = Math.sin(elapsed * 0.35) * 0.08;
      orbitRing1.rotation.z += dt * 0.22;
      orbitRing2.rotation.z -= dt * 0.18;
      coreCrystal.rotation.y += dt * 0.9;
      coreCrystal.rotation.x = Math.sin(elapsed * 1.1) * 0.2;
      dataParticles.rotation.y -= dt * 0.04;

      // Rotational inertia after drag release
      if (activePointerId === null) {
        targetRotY += velRotY;
        targetRotX = Math.max(-1.25, Math.min(1.25, targetRotX + velRotX));
        const damping = Math.pow(0.92, dt * 60);
        velRotY *= damping;
        velRotX *= damping;
      }

      // Smoothly move 3D Defense Shield position + idle float
      const floatY = activePointerId !== null && dragAction === 'move' ? 0 : Math.sin(elapsed * 1.5) * 0.055;
      shieldGroup.position.x += (targetShieldX - shieldGroup.position.x) * Math.min(1, dt * 10);
      shieldGroup.position.y += (targetShieldY + floatY - shieldGroup.position.y) * Math.min(1, dt * 10);
      shieldGroup.rotation.y += (hoverTiltY - shieldGroup.rotation.y) * Math.min(1, dt * 6);
      shieldGroup.rotation.x += (hoverTiltX - shieldGroup.rotation.x) * Math.min(1, dt * 6);

      // Smooth master scene orientation
      masterGroup.rotation.y += (targetRotY - masterGroup.rotation.y) * Math.min(1, dt * 8);
      masterGroup.rotation.x += (targetRotX - masterGroup.rotation.x) * Math.min(1, dt * 8);

      renderer.render(scene, camera);
    };

    const loop = () => {
      if (disposed) return;
      renderFrame(performance.now());
      if (!prefersReducedMotion) {
        afterDraw(loop);
      }
    };

    if (prefersReducedMotion) {
      renderer.render(scene, camera);
    } else {
      loop();
    }

    return () => {
      disposed = true;
      resetActionRef.current = null;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      ro.disconnect();
      container.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerup', stopDragging);
      container.removeEventListener('pointercancel', stopDragging);
      container.removeEventListener('pointerleave', handlePointerLeave);
      container.removeEventListener('contextmenu', handleContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallbackActive) {
    return (
      <div className="w-full h-full min-h-[340px] flex items-center justify-center rounded-2xl bg-[#0A1220] border border-[#00F5A0]/25 p-8">
        <div className="text-center space-y-3">
          <div className="mx-auto w-24 h-24 rounded-2xl bg-gradient-to-br from-[#00F5A0]/20 to-[#00CFFF]/20 border border-[#00F5A0]/40 flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#00F5A0]" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M32 6L54 15v16c0 14.5-9.4 24.5-22 28C19.4 55.5 10 45.5 10 31V15L32 6z" />
              <circle cx="32" cy="30" r="8" stroke="#00CFFF" />
            </svg>
          </div>
          <p className="text-sm font-display font-semibold text-[#F5F8FF]">CyberQuest Defense Shield</p>
          <p className="text-xs text-[#9AA9BE]">Interactive Zero-to-Master Security Architecture</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[360px] lg:min-h-[460px]">
      <div
        ref={mountRef}
        aria-label="Interactive moveable 3D cybersecurity defense shield and holographic network globe"
        className={`w-full h-full min-h-[360px] lg:min-h-[460px] select-none touch-none ${
          isDragging
            ? 'cursor-grabbing'
            : interactionMode === 'move'
              ? 'cursor-move'
              : 'cursor-grab'
        }`}
      />

      {/* Interactive 3D Shield Controls */}
      <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1 p-1 rounded-xl bg-[#05080D]/85 border border-slate-700/80 backdrop-blur-md text-[11px] font-mono">
        <button
          type="button"
          onClick={() => setInteractionMode('rotate')}
          className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
            interactionMode === 'rotate'
              ? 'bg-[#00E676] text-[#05080D] font-semibold'
              : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
          }`}
        >
          Rotate
        </button>
        <button
          type="button"
          onClick={() => setInteractionMode('move')}
          className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
            interactionMode === 'move'
              ? 'bg-[#00D9FF] text-[#05080D] font-semibold'
              : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
          }`}
        >
          Move
        </button>
        <button
          type="button"
          onClick={() => resetActionRef.current?.()}
          className="px-2 py-1 rounded-lg text-[#9AA9BE] hover:text-[#F5F8FF] hover:bg-slate-800/80 transition-colors cursor-pointer"
          title="Center 3D Shield"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
