"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Shirt, Scissors, RotateCcw, CheckCircle2, Play, Pause } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/field";
import { PanelSection } from "@/components/ui/panel-section";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Swatch } from "@/components/ui/swatch";
import { Tabs } from "@/components/ui/tabs";
import {
  createHumanMannequin,
  MannequinGender,
  buildGarment3DModel,
  ScratchConfig3D,
} from "./garment3DBuilder";
import { getGarment } from "@/lib/studio/garments.js";
import { render3DTextureSVG } from "@/lib/studio/render.js";

// ─── Garment Catalog (tops + bottoms shown in outfit picker) ──────────────────
const TOPS_CATALOG = [
  { id: "track-jacket", name: "Track Jacket", emoji: "🧥" },
  { id: "hoodie", name: "Hoodie", emoji: "👕" },
  { id: "tee", name: "T-Shirt", emoji: "👕" },
  { id: "zip-hoodie", name: "Zip Hoodie", emoji: "🧥" },
  { id: "crewneck", name: "Crewneck", emoji: "👕" },
  { id: "polo", name: "Polo", emoji: "👕" },
  { id: "blazer", name: "Coat/Blazer", emoji: "🧥" },
  { id: "soccer-jersey", name: "Jersey", emoji: "🏅" },
];
const BOTTOMS_CATALOG = [
  { id: "denim-jeans", name: "Wide-Leg Jeans", emoji: "👖" },
  { id: "tailored-trousers", name: "Tailored Trousers", emoji: "👖" },
  { id: "drawstring-jeans", name: "Drawstring Jeans", emoji: "👖" },
  { id: "joggers", name: "Joggers", emoji: "👖" },
];

// ─── Default zone colours per garment kind ────────────────────────────────────
function defaultZones(garmentId: string): Record<string, string> {
  if (garmentId === "denim-jeans" || garmentId === "jeans") {
    return { body: "#6B9AC4", waistband: "#5A88B2", pocket: "#6B9AC4", placket: "#5A88B2", yoke: "#5A88B2", cuff: "#6B9AC4", collar: "#8B5A2B" };
  }
  if (garmentId === "tailored-trousers" || garmentId === "trousers" || garmentId === "trouser" || garmentId === "slacks") {
    return { body: "#2A2D34", waistband: "#20232A", pocket: "#2A2D34", placket: "#20232A", cuff: "#2A2D34", pleat: "#1A1C22" };
  }
  if (garmentId === "drawstring-jeans") {
    return { body: "#2A2D34", waistband: "#24272D", pocket: "#2A2D34", placket: "#24272D", yoke: "#2A2D34", cuff: "#2A2D34", collar: "#1E2024", drawstring: "#E2E8F0" };
  }
  if (garmentId === "joggers") {
    return { body: "#1C1C1C", waistband: "#333", cuff: "#1C1C1C", pocket: "#1C1C1C" };
  }
  if (garmentId === "hoodie" || garmentId === "zip-hoodie") {
    return { body: "#062D24", collar: "#0E6E55", hood: "#0A5040", cuffL: "#0E6E55", cuffR: "#0E6E55", waistband: "#0E6E55" };
  }
  if (garmentId === "tee") {
    return { body: "#062D24", collar: "#0A5040", sleeveL: "#062D24", sleeveR: "#062D24" };
  }
  if (garmentId === "track-jacket") {
    return { body: "#062D24", collar: "#0E6E55", panelL: "#0E6E55", panelR: "#0E6E55", sleeveL: "#062D24", sleeveR: "#062D24" };
  }
  return { body: "#062D24", collar: "#0E6E55" };
}

// ─── Apply zone colors to a mesh group (mirrors Live3DPanel effect 5) ─────────
function applyZoneColorsToGroup(
  group: THREE.Group,
  zoneColors: Record<string, string>
) {
  const primaryColor = zoneColors.body || "#062D24";
  const collarColor = zoneColors.collar || zoneColors.waistband || zoneColors.hemBand || "#0E6E55";
  const hoodColor = zoneColors.hood || collarColor;
  const sleeveLColor = zoneColors.sleeveL || primaryColor;
  const sleeveRColor = zoneColors.sleeveR || sleeveLColor;
  const cuffLColor = zoneColors.cuffL || sleeveLColor;
  const cuffRColor = zoneColors.cuffR || sleeveRColor;
  const sleeveStripeColor = zoneColors.sleeveStripe || zoneColors.shoulderStripe || collarColor || "#FFFFFF";
  const pocketColor = zoneColors.pocket || primaryColor;
  const placketColor = zoneColors.placket || collarColor || "#10B981";
  const drawstringColor = zoneColors.drawstring || zoneColors.laces || "#FFFFFF";
  const zipperColor = zoneColors.zipper || "#FFFFFF";
  const waistbandColor = zoneColors.waistband || zoneColors.hemBand || collarColor || primaryColor;
  const yokeColor = zoneColors.yoke || waistbandColor || primaryColor;
  const bottomCuffColor = zoneColors.cuff || zoneColors.cuffL || collarColor || primaryColor;

  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat) => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      const n = mat.name;
      if (n === "mat_collar") mat.color.set(collarColor);
      else if (n === "mat_hood") mat.color.set(hoodColor);
      else if (n === "mat_sleeve_l" || n === "mat_sleeve") mat.color.set(sleeveLColor);
      else if (n === "mat_sleeve_r") mat.color.set(sleeveRColor);
      else if (n === "mat_cuff_l" || n === "mat_trim") mat.color.set(cuffLColor);
      else if (n === "mat_cuff_r") mat.color.set(cuffRColor);
      else if (n === "mat_sleeve_stripe") mat.color.set(sleeveStripeColor);
      else if (n === "mat_pocket") mat.color.set(pocketColor);
      else if (n === "mat_placket") mat.color.set(placketColor);
      else if (n === "mat_drawstring") mat.color.set(drawstringColor);
      else if (n === "mat_waistband") mat.color.set(waistbandColor);
      else if (n === "mat_yoke") mat.color.set(yokeColor);
      else if (n === "mat_cuff") mat.color.set(bottomCuffColor);
      else if (n === "mat_zipper") mat.color.set(zipperColor);
      else if (n === "mat_inside_lining") mat.color.set(primaryColor).multiplyScalar(0.62);
      mat.needsUpdate = true;
    });
  });
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface OutfitBuilderProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pass the currently designed garment so it appears pre-slotted */
  currentGarmentId: string;
  currentZoneColors: Record<string, string>;
  currentScratchConfig?: ScratchConfig3D;
  currentFrontSvg: string;
  currentBackSvg: string;
}

// ─── Component ────────────────────────────────────────────────────────────────
export function OutfitBuilderModal({
  isOpen,
  onClose,
  currentGarmentId,
  currentZoneColors,
  currentScratchConfig,
  currentFrontSvg,
  currentBackSvg,
}: OutfitBuilderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  // Two mesh groups — one top, one bottom
  const topGroupRef = useRef<THREE.Group | null>(null);
  const bottomGroupRef = useRef<THREE.Group | null>(null);
  const pedestalRef = useRef<THREE.Group | null>(null);
  const turntableGroupRef = useRef<THREE.Group | null>(null);
  const isRotatingRef = useRef(true);

  // Offscreen canvases / textures (top garment)
  const topFrontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const topBackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const topFrontTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const topBackTextureRef = useRef<THREE.CanvasTexture | null>(null);

  // Offscreen canvases / textures (bottom garment)
  const botFrontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const botBackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const botFrontTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const botBackTextureRef = useRef<THREE.CanvasTexture | null>(null);

  const [gltfShirtModel, setGltfShirtModel] = useState<THREE.Group | null>(null);
  const [isRotating, setIsRotating] = useState(true);

  // Outfit slot state
  const currentIsTop = (() => {
    try {
      const g = getGarment(currentGarmentId, {});
      return g.kind === "top" || g.kind === "outerwear";
    } catch {
      return true;
    }
  })();

  const [topId, setTopId] = useState<string>(currentIsTop ? currentGarmentId : "hoodie");
  const [bottomId, setBottomId] = useState<string>(!currentIsTop ? currentGarmentId : "denim-jeans");
  const [topColors, setTopColors] = useState<Record<string, string>>(
    currentIsTop ? currentZoneColors : defaultZones("hoodie")
  );
  const [bottomColors, setBottomColors] = useState<Record<string, string>>(
    !currentIsTop ? currentZoneColors : defaultZones("denim-jeans")
  );
  const [editingSlot, setEditingSlot] = useState<"top" | "bottom">("top");
  const [fitNote, setFitNote] = useState<string | null>(null);
  const [mannequinGender, setMannequinGender] = useState<MannequinGender>("female");

  // ── Init Three.js scene (runs once when modal opens) ────────────────────────
  useEffect(() => {
    if (!isOpen || !containerRef.current) return;

    const w = containerRef.current.clientWidth || 560;
    const h = containerRef.current.clientHeight || 640;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#F0F2F5");
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
    camera.position.set(0, 0.25, 3.10);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    rendererRef.current = renderer;

    while (containerRef.current.firstChild) {
      containerRef.current.removeChild(containerRef.current.firstChild);
    }
    containerRef.current.appendChild(renderer.domElement);

    // OrbitControls — full 360
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.5;
    controls.maxDistance = 6.0;
    controls.maxPolarAngle = Math.PI / 1.6;
    controls.target.set(0, 0.10, 0); // center on torso
    controlsRef.current = controls;

    // Lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd0d5e0, 0.9));
    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 5, 4);
    key.castShadow = true;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xf0f8ff, 1.2);
    fill.position.set(-4, 2, 2);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 1.0);
    rim.position.set(0, 4, -4);
    scene.add(rim);

    // Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.10 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.325;
    floor.receiveShadow = true;
    scene.add(floor);

    // Studio turntable group for synchronized outfit rotation
    const turntable = new THREE.Group();
    turntable.name = "outfit_turntable";
    scene.add(turntable);
    turntableGroupRef.current = turntable;

    // Offscreen canvases — top garment
    const mkCanvas = () => {
      const c = document.createElement("canvas");
      c.width = 1024; c.height = 1024;
      return c;
    };
    const mkTex = (canvas: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(canvas);
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    topFrontCanvasRef.current = mkCanvas();
    topBackCanvasRef.current = mkCanvas();
    topFrontTextureRef.current = mkTex(topFrontCanvasRef.current);
    topBackTextureRef.current = mkTex(topBackCanvasRef.current);

    botFrontCanvasRef.current = mkCanvas();
    botBackCanvasRef.current = mkCanvas();
    botFrontTextureRef.current = mkTex(botFrontCanvasRef.current);
    botBackTextureRef.current = mkTex(botBackCanvasRef.current);

    // Load GLB
    new GLTFLoader().load(
      "/models/t_shirt_mod.glb",
      (gltf) => setGltfShirtModel(gltf.scene),
      undefined,
      (err) => console.warn("GLB:", err)
    );

    // Animation loop
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      if (isRotatingRef.current && turntableGroupRef.current) {
        turntableGroupRef.current.rotation.y += 0.004;
      }
      renderer.render(scene, camera);
    };
    animate();

    // Resize
    const onResize = () => {
      if (!containerRef.current || !renderer || !camera) return;
      const rw = containerRef.current.clientWidth || 560;
      const rh = containerRef.current.clientHeight || 640;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(containerRef.current);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.dispose();
      controls.dispose();
      sceneRef.current = null;
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // ── Rebuild Top mesh whenever topId changes ────────────────────────────────
  const buildTopMesh = useCallback(() => {
    if (!sceneRef.current || !topFrontTextureRef.current) return;
    if (topGroupRef.current && turntableGroupRef.current) {
      turntableGroupRef.current.remove(topGroupRef.current);
      topGroupRef.current.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).geometry.dispose();
      });
      topGroupRef.current = null;
    }
    const group = buildGarment3DModel({
      garmentId: topId,
      category: "Tops",
      frontTexture: topFrontTextureRef.current,
      backTexture: topBackTextureRef.current,
      zoneColors: topColors,
      gltfShirtModel,
      scratchConfig: topId === currentGarmentId ? currentScratchConfig : undefined,
    });
    topGroupRef.current = group;
    turntableGroupRef.current?.add(group);
    applyZoneColorsToGroup(group, topColors);
  }, [topId, gltfShirtModel, topColors, currentGarmentId, currentScratchConfig]);

  // ── Rebuild Bottom mesh whenever bottomId changes ─────────────────────────
  const buildBottomMesh = useCallback(() => {
    if (!sceneRef.current || !botFrontTextureRef.current) return;
    if (bottomGroupRef.current && turntableGroupRef.current) {
      turntableGroupRef.current.remove(bottomGroupRef.current);
      bottomGroupRef.current.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).geometry.dispose();
      });
      bottomGroupRef.current = null;
    }
    const group = buildGarment3DModel({
      garmentId: bottomId,
      category: "Bottoms",
      frontTexture: botFrontTextureRef.current,
      backTexture: botBackTextureRef.current,
      zoneColors: bottomColors,
      gltfShirtModel,
      scratchConfig: bottomId === currentGarmentId ? currentScratchConfig : undefined,
    });
    bottomGroupRef.current = group;
    turntableGroupRef.current?.add(group);
    applyZoneColorsToGroup(group, bottomColors);
  }, [bottomId, gltfShirtModel, bottomColors, currentGarmentId, currentScratchConfig]);

  useEffect(() => {
    if (isOpen && sceneRef.current) buildTopMesh();
  }, [isOpen, buildTopMesh]);

  useEffect(() => {
    if (isOpen && sceneRef.current) buildBottomMesh();
  }, [isOpen, buildBottomMesh]);

  // ── Rebuild Mannequin when gender changes ──────────────────────────────────
  useEffect(() => {
    if (!isOpen || !sceneRef.current || !turntableGroupRef.current) return;
    if (pedestalRef.current) {
      turntableGroupRef.current.remove(pedestalRef.current);
      pedestalRef.current.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          (c as THREE.Mesh).geometry?.dispose();
        }
      });
      pedestalRef.current = null;
    }
    const mannequin = createHumanMannequin(mannequinGender, "Tops", "slate");
    pedestalRef.current = mannequin;
    turntableGroupRef.current.add(mannequin);
  }, [isOpen, mannequinGender]);

  // ── Sync top texture from current design's SVG (if current is top) ─────────
  useEffect(() => {
    if (!isOpen || !topFrontCanvasRef.current || !topFrontTextureRef.current) return;
    if (topId !== currentGarmentId) return;

    const paint = (svgMarkup: string, canvas: HTMLCanvasElement, tex: THREE.CanvasTexture, bg: string) => {
      const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        tex.needsUpdate = true;
        URL.revokeObjectURL(url);
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    };

    const bg = topColors.body || "#062D24";
    if (topFrontCanvasRef.current && topFrontTextureRef.current)
      paint(currentFrontSvg, topFrontCanvasRef.current, topFrontTextureRef.current, bg);
    if (topBackCanvasRef.current && topBackTextureRef.current)
      paint(currentBackSvg, topBackCanvasRef.current, topBackTextureRef.current, bg);
  }, [isOpen, topId, currentGarmentId, currentFrontSvg, currentBackSvg, topColors.body]);

  // ── Sync bottom texture from current design's SVG (if current is bottom) ───
  useEffect(() => {
    if (!isOpen || !botFrontCanvasRef.current || !botFrontTextureRef.current) return;
    if (bottomId !== currentGarmentId) return;

    const paint = (svgMarkup: string, canvas: HTMLCanvasElement, tex: THREE.CanvasTexture, bg: string) => {
      const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        tex.needsUpdate = true;
        URL.revokeObjectURL(url);
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    };

    const bg = bottomColors.body || "#062D24";
    if (botFrontCanvasRef.current && botFrontTextureRef.current)
      paint(currentFrontSvg, botFrontCanvasRef.current, botFrontTextureRef.current, bg);
    if (botBackCanvasRef.current && botBackTextureRef.current)
      paint(currentBackSvg, botBackCanvasRef.current, botBackTextureRef.current, bg);
  }, [isOpen, bottomId, currentGarmentId, currentFrontSvg, currentBackSvg, bottomColors.body]);

  // ── Live-recolor top zone colors ──────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || !topGroupRef.current) return;
    applyZoneColorsToGroup(topGroupRef.current, topColors);
  }, [isOpen, topColors]);

  // ── Live-recolor bottom zone colors ──────────────────────────────────────
  useEffect(() => {
    if (!isOpen || !bottomGroupRef.current) return;
    applyZoneColorsToGroup(bottomGroupRef.current, bottomColors);
  }, [isOpen, bottomColors]);

  // ── Keep isRotating ref in sync ───────────────────────────────────────────
  useEffect(() => {
    isRotatingRef.current = isRotating;
  }, [isRotating]);

  // ── Fit check heuristic ────────────────────────────────────────────────────
  useEffect(() => {
    const notes: string[] = [];
    const topBodyColor = (topColors.body || "#000").toLowerCase();
    const botBodyColor = (bottomColors.body || "#000").toLowerCase();
    if (topBodyColor === botBodyColor) notes.push("Matching monochrome — clean tonal look ✓");
    if ((topId === "track-jacket" || topId === "zip-hoodie") && bottomId === "denim-jeans") {
      notes.push("Classic streetwear pairing ✓");
    }
    if (topId === "blazer" && bottomId === "denim-jeans") {
      notes.push("Smart-casual contrast — works well ✓");
    }
    if (topId === "hoodie" && bottomId === "joggers") {
      notes.push("Comfortable athleisure combo ✓");
    }
    setFitNote(notes.length > 0 ? notes[notes.length - 1] : null);
  }, [topId, bottomId, topColors.body, bottomColors.body]);

  // ── Reset camera ──────────────────────────────────────────────────────────
  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0, 0.25, 3.10);
    controlsRef.current.target.set(0, 0.10, 0);
    controlsRef.current.update();
    if (turntableGroupRef.current) {
      turntableGroupRef.current.rotation.y = 0;
    }
    setIsRotating(true);
  };

  // ── Color editor for active slot ─────────────────────────────────────────
  const activeColors = editingSlot === "top" ? topColors : bottomColors;
  const setActiveColors = editingSlot === "top" ? setTopColors : setBottomColors;

  const COLOR_SWATCHES = [
    "#062D24","#0E6E55","#10B981","#34D399","#FFFFFF","#000000",
    "#1D4ED8","#6B9AC4","#2A2D34","#8B5A2B","#F59E0B","#EF4444",
    "#EC4899","#7C3AED","#64748B","#CBD5E1","#FDE68A","#FCA5A5",
  ];

  if (!isOpen) return null;

  const accentKey = editingSlot === "top" ? "collar" : "waistband";
  const accentFallback = editingSlot === "top" ? "#0E6E55" : "#5A88B2";
  const setAccent = (hex: string) =>
    setActiveColors((prev) => ({
      ...prev,
      [accentKey]: hex,
      [editingSlot === "top" ? "collar" : "yoke"]: hex,
    }));
  const topName = TOPS_CATALOG.find((g) => g.id === topId)?.name || topId;
  const bottomName = BOTTOMS_CATALOG.find((g) => g.id === bottomId)?.name || bottomId;

  return (
    <Dialog
      onClose={onClose}
      title="Outfit builder"
      description="Combine a top and a bottom on a mannequin to check fit and colour."
      className="max-w-5xl h-[90vh] max-h-[820px]"
      bodyClassName="flex"
      headerActions={
        <SegmentedControl
          label="Mannequin"
          size="sm"
          value={mannequinGender}
          onChange={setMannequinGender}
          options={[
            { value: "female", label: "Female" },
            { value: "male", label: "Male" },
            { value: "none", label: "No body" },
          ]}
        />
      }
    >
      {/* Left: garment + colour controls */}
      <div className="w-64 shrink-0 border-r border-line flex flex-col overflow-y-auto bg-surface">
        <Tabs
          label="Outfit piece"
          fill
          className="px-4 bg-card shrink-0"
          value={editingSlot}
          onChange={setEditingSlot}
          options={[
            { value: "top", label: "Top", icon: Shirt },
            { value: "bottom", label: "Bottom", icon: Scissors },
          ]}
        />

        <div className="p-4 flex-1">
          <PanelSection title={editingSlot === "top" ? "Top" : "Bottom"}>
            {editingSlot === "top" ? (
              <Select
                size="sm"
                aria-label="Top garment"
                value={topId}
                onChange={(e) => {
                  setTopId(e.target.value);
                  if (e.target.value !== currentGarmentId) setTopColors(defaultZones(e.target.value));
                }}
              >
                {TOPS_CATALOG.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            ) : (
              <Select
                size="sm"
                aria-label="Bottom garment"
                value={bottomId}
                onChange={(e) => {
                  setBottomId(e.target.value);
                  if (e.target.value !== currentGarmentId) setBottomColors(defaultZones(e.target.value));
                }}
              >
                {BOTTOMS_CATALOG.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            )}
          </PanelSection>

          <PanelSection title="Colours">
            <ColorField
              label="Main"
              value={activeColors.body || "#062D24"}
              onChange={(hex) => setActiveColors((prev) => ({ ...prev, body: hex }))}
            />
            <ColorField
              label={editingSlot === "top" ? "Collar and trim" : "Waistband"}
              value={activeColors[accentKey] || accentFallback}
              onChange={setAccent}
            />
            <div role="group" aria-label="Quick colours" className="grid grid-cols-6 gap-1.5">
              {COLOR_SWATCHES.map((col) => (
                <Swatch
                  key={col}
                  color={col}
                  selected={(activeColors.body || "").toLowerCase() === col.toLowerCase()}
                  onSelect={() => setActiveColors((prev) => ({ ...prev, body: col }))}
                />
              ))}
            </div>
          </PanelSection>

          <PanelSection title="Outfit">
            {[
              { slot: "top" as const, name: topName, color: topColors.body || "#062D24", Icon: Shirt },
              { slot: "bottom" as const, name: bottomName, color: bottomColors.body || "#6B9AC4", Icon: Scissors },
            ].map(({ slot, name, color, Icon }) => (
              <div key={slot} className="flex items-center gap-2 bg-card border border-line rounded-lg p-2">
                <span className="size-6 rounded-md flex items-center justify-center shrink-0" style={{ background: color }} aria-hidden>
                  <Icon className="size-3 text-white" />
                </span>
                <span className="text-xs text-ink truncate flex-1">{name}</span>
                <Button variant="ghost" size="xs" pressed={editingSlot === slot} onClick={() => setEditingSlot(slot)}>
                  Edit
                </Button>
              </div>
            ))}
            {fitNote && (
              <p className="flex items-start gap-1.5 text-xs text-brand bg-brand-soft rounded-lg p-2.5">
                <CheckCircle2 className="size-3.5 shrink-0 mt-px" aria-hidden />
                {fitNote}
              </p>
            )}
          </PanelSection>
        </div>
      </div>

      {/* Right: 3D viewport */}
      <div className="flex-1 relative bg-surface-2 overflow-hidden flex flex-col">
        <div ref={containerRef} className="flex-1 cursor-grab active:cursor-grabbing" />

        <div
          role="toolbar"
          aria-label="View tools"
          className="absolute left-3 top-3 bg-card/95 backdrop-blur-sm border border-line rounded-lg p-0.5 flex flex-col gap-0.5 shadow-xs z-10"
        >
          <Button variant="ghost" size="icon-sm" onClick={resetCamera} aria-label="Reset camera" title="Reset camera">
            <RotateCcw aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            pressed={isRotating}
            onClick={() => setIsRotating(!isRotating)}
            aria-label="Turntable"
            title={isRotating ? "Stop turntable" : "Start turntable"}
          >
            {isRotating ? <Pause aria-hidden /> : <Play aria-hidden />}
          </Button>
        </div>

        <div className="absolute right-3 top-3 bg-card/95 border border-line rounded-lg px-3 py-2 shadow-xs z-10">
          <p className="text-xs font-medium text-ink">
            {topName} <span className="text-muted font-normal">+</span> {bottomName}
          </p>
        </div>

        <p className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none bg-ink/60 text-white text-xs px-3 py-1.5 rounded-full backdrop-blur-sm whitespace-nowrap">
          Drag to orbit · scroll to zoom
        </p>
      </div>
    </Dialog>
  );
}

/** Colour well + hex text input for one colour. */
function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-ink-2">{label}</p>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} colour picker`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="size-7 rounded-md border border-line-strong cursor-pointer bg-card p-0.5"
        />
        <Input size="sm" aria-label={`${label} hex value`} className="font-mono" value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}
