'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { disposeObject } from '@/lib/production/avatar3d';

export type FrameFocus = 'full' | 'upper' | 'detail';

export interface ThreeStage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  /** Put mannequin/garment here; it is disposed with the stage. */
  content: THREE.Group;
  keyLight: THREE.DirectionalLight;
  /** Frames a standing figure of the given height (m). Floor is y = 0. */
  frame(height: number, focus?: FrameFocus, azimuth?: number): void;
  setBackground(color: THREE.ColorRepresentation): void;
  /** Saves the current view as a PNG. */
  snapshot(filename: string): void;
}

/**
 * One Three.js stage for the fitting room, showroom and pattern viewer: renderer, studio
 * lighting with environment reflections, a soft shadow floor at y = 0, orbit controls,
 * resize handling, render loop and complete cleanup.
 *
 * Effects declared after this hook in the same component run after it, so they can
 * read `stageRef.current` directly.
 */
export function useThreeStage(
  containerRef: React.RefObject<HTMLDivElement | null>,
  { background = '#F2EFE9' }: { background?: THREE.ColorRepresentation } = {}
) {
  const stageRef = useRef<ThreeStage | null>(null);
  const backgroundRef = useRef(background);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const width = el.clientWidth || 600;
    const height = el.clientHeight || 600;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(backgroundRef.current);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.55;

    const camera = new THREE.PerspectiveCamera(30, width / height, 0.05, 50);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 0.5;
    controls.maxDistance = 7;
    controls.maxPolarAngle = Math.PI * 0.54;

    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d2c5, 0.55));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
    keyLight.position.set(2.2, 4.2, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -1.4;
    keyLight.shadow.camera.right = 1.4;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -0.4;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 4;
    scene.add(keyLight);
    const fill = new THREE.DirectionalLight(0xfff4e6, 0.55);
    fill.position.set(-3, 2.2, 2);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.9);
    rim.position.set(0.5, 3, -3.5);
    scene.add(rim);

    // Two tall softbox strips (product-photography style long highlights on mannequin and fabric).
    // RectAreaLight casts no shadows; the key light above provides those.
    RectAreaLightUniformsLib.init();
    for (const [x, z, intensity] of [
      [-1.6, 1.6, 1.1],
      [1.9, 1.2, 0.7],
    ] as const) {
      const strip = new THREE.RectAreaLight(0xffffff, intensity, 0.5, 1.8);
      strip.position.set(x, 1.3, z);
      strip.lookAt(0, 1.1, 0);
      scene.add(strip);
    }

    const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.ShadowMaterial({ opacity: 0.16 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const content = new THREE.Group();
    content.name = 'stage_content';
    scene.add(content);

    const frame = (figureHeight: number, focus: FrameFocus = 'full', azimuth = 0) => {
      const spec = {
        full: { y: 0.53, span: 1.12 },
        upper: { y: 0.71, span: 0.56 },
        detail: { y: 0.76, span: 0.3 },
      }[focus];
      const targetY = figureHeight * spec.y;
      const span = figureHeight * spec.span;
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const fitV = span / 2 / Math.tan(vFov / 2);
      const fitH = (span * 0.55) / 2 / (Math.tan(vFov / 2) * camera.aspect);
      const dist = Math.max(fitV, fitH);
      camera.position.set(Math.sin(azimuth) * dist, targetY + span * 0.05, Math.cos(azimuth) * dist);
      controls.target.set(0, targetY, 0);
      controls.update();
    };

    // Post-processing: scene → ambient occlusion (contact darkening in folds and under the arms)
    // → SMAA → OutputPass (applies the renderer's tone mapping + sRGB conversion).
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, width, height);
    gtao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1, thickness: 1, scale: 1, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    gtao.blendIntensity = 0.85;
    composer.addPass(gtao);
    composer.addPass(new SMAAPass());
    composer.addPass(new OutputPass());

    const resize = () => {
      const w = el.clientWidth || width;
      const h = el.clientHeight || height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      controls.update();
      composer.render();
    };
    raf = requestAnimationFrame(loop);

    stageRef.current = {
      scene,
      camera,
      renderer,
      controls,
      content,
      keyLight,
      frame,
      setBackground: (c) => {
        scene.background = new THREE.Color(c);
      },
      snapshot: (filename) => {
        composer.render();
        const a = document.createElement('a');
        a.download = filename;
        a.href = renderer.domElement.toDataURL('image/png');
        a.click();
      },
    };

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      composer.dispose();
      controls.dispose();
      disposeObject(scene);
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      stageRef.current = null;
    };
  }, [containerRef]);

  return stageRef;
}
