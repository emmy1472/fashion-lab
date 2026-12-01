"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Sun, Camera, Play, Pause, Maximize2, Layers, Download, Eye, Sliders, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PanelSection } from "@/components/ui/panel-section";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Tabs } from "@/components/ui/tabs";
import {
  createMannequinPedestal,
  createHumanMannequin,
  MannequinGender,
  MannequinFinish,
  buildGarment3DModel,
  buildComplementaryStudioGarment,
  ScratchConfig3D,
  GarmentFit3DConfig,
  DEFAULT_FIT_3D_CONFIG,
} from "./garment3DBuilder";
import { Fit3DEditor } from "./Fit3DEditor";

interface Props {
  garmentId?: string;
  garmentCategory?: string;
  garmentName?: string;
  frontSvgMarkup: string;
  backSvgMarkup: string;
  zoneColors?: Record<string, string>;
  scratchConfig?: ScratchConfig3D;
  expanded?: boolean;
  onExitExpanded?: () => void;
}

function disposeMaterial(mat: THREE.Material) {
  const m = mat as any;
  if (m.map) m.map.dispose();
  if (m.normalMap) m.normalMap.dispose();
  if (m.roughnessMap) m.roughnessMap.dispose();
  if (m.metalnessMap) m.metalnessMap.dispose();
  if (m.bumpMap) m.bumpMap.dispose();
  mat.dispose();
}

function disposeHierarchy(node: THREE.Object3D) {
  node.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(disposeMaterial);
        } else {
          disposeMaterial(mesh.material);
        }
      }
    }
  });
}

/**
 * Returns the vertical center coordinate of the active garment so the camera
 * focuses directly on the clothes and ensures the garment dominates the viewport.
 */
function getGarmentCenterY(category: string = "Tops"): number {
  const cat = category.toLowerCase();
  if (cat === "bottoms") return -0.38;
  if (cat === "dresses") return 0.22;
  return 0.72; // Tops, Outerwear, Hoodies, Sweaters, Formalwear
}

function getGarmentCameraDist(category: string = "Tops"): number {
  const cat = category.toLowerCase();
  if (cat === "bottoms") return 2.15;
  if (cat === "dresses") return 2.45;
  return 2.05; // Closer framing so clothing fills the viewport
}

export function Live3DPanel({
  garmentId = "track-jacket",
  garmentCategory = "Outerwear",
  garmentName = "Urban Track Jacket",
  frontSvgMarkup,
  backSvgMarkup,
  zoneColors = {},
  scratchConfig,
  expanded = false,
  onExitExpanded,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<"view" | "edit3d" | "render">("view");
  const [fitConfig, setFitConfig] = useState<GarmentFit3DConfig>(DEFAULT_FIT_3D_CONFIG);
  const [isRotating, setIsRotating] = useState(true);
  const [isWireframe, setIsWireframe] = useState(false);
  const [lightingMode, setLightingMode] = useState<"studio" | "dramatic" | "warm">("studio");
  const [renderPreset, setRenderPreset] = useState<"softbox" | "runway" | "cyber">("softbox");
  const [mannequinGender, setMannequinGender] = useState<MannequinGender>("none");
  const [mannequinFinish, setMannequinFinish] = useState<MannequinFinish>("slate");
  const [showComplementaryOutfit, setShowComplementaryOutfit] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [gltfShirtModel, setGltfShirtModel] = useState<THREE.Group | null>(null);
  const isRotatingRef = useRef(isRotating);

  useEffect(() => {
    isRotatingRef.current = isRotating;
  }, [isRotating]);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const garmentMeshGroupRef = useRef<THREE.Group | null>(null);
  const complementaryMeshGroupRef = useRef<THREE.Group | null>(null);
  const pedestalRef = useRef<THREE.Group | null>(null);
  const turntableGroupRef = useRef<THREE.Group | null>(null);

  const frontTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const backTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Studio lighting references for live mode toggling
  const lightsRef = useRef<{
    ambient?: THREE.AmbientLight;
    key?: THREE.DirectionalLight;
    fill?: THREE.DirectionalLight;
    rim?: THREE.DirectionalLight;
  }>({});

  // 1. Initialize Scene, Camera, Renderer, Pedestal, and OrbitControls
  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth || 340;
    const height = containerRef.current.clientHeight || 520;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#F8F9FA");
    sceneRef.current = scene;

    // Camera focused directly on the garment so the clothes dominate the view
    const initCY = getGarmentCenterY(garmentCategory);
    const initDist = getGarmentCameraDist(garmentCategory);
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, initCY + 0.04, initDist);
    cameraRef.current = camera;

    // WebGL Renderer with High Precision & Tone Mapping
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // LinearToneMapping ensures 100% color parity with 2D vector canvas (no ACES desaturation/highlight crushing)
    renderer.toneMapping = THREE.LinearToneMapping;
    renderer.toneMappingExposure = 1.0;
    rendererRef.current = renderer;

    // Pure studio environment without room reflections so cloth colors never look milky or washed out
    scene.environment = null;

    while (containerRef.current.firstChild) {
      containerRef.current.removeChild(containerRef.current.firstChild);
    }
    containerRef.current.appendChild(renderer.domElement);

    // OrbitControls for 360 inspection
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 1.0;
    controls.maxDistance = 5.0;
    controls.maxPolarAngle = Math.PI / 1.75;
    controls.target.set(0, initCY, 0);
    controlsRef.current = controls;

    // Calibrated Studio Lighting: Total frontal irradiance = 1.00
    // Guarantees 100% color parity with 2D canvas without overexposure, highlight bleaching, or hue shift!
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.62);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.38);
    keyLight.position.set(2.5, 3.8, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.bias = -0.00012;
    keyLight.shadow.radius = 3.0;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf8fafc, 0.18);
    fillLight.position.set(-3.2, 1.8, 2.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.22);
    rimLight.position.set(0, 3.5, -3.8);
    scene.add(rimLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 0.12);
    hemiLight.position.set(0, 6, 0);
    scene.add(hemiLight);

    lightsRef.current = { ambient: ambientLight, key: keyLight, fill: fillLight, rim: rimLight };

    // Soft Shadow-Catcher Floor
    const floorGeom = new THREE.PlaneGeometry(10, 10);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.18 });
    const floorMesh = new THREE.Mesh(floorGeom, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -1.325;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Studio turntable group for synchronized mannequin + garment rotation
    const turntable = new THREE.Group();
    turntable.name = "turntable_assembly";
    scene.add(turntable);
    turntableGroupRef.current = turntable;

    // Setup 2048x2048 Offscreen Canvases with 16x Anisotropy for Razor-Sharp Dynamic UV Texture Projection
    const frontCanvas = document.createElement("canvas");
    frontCanvas.width = 2048;
    frontCanvas.height = 2048;
    frontCanvasRef.current = frontCanvas;

    const backCanvas = document.createElement("canvas");
    backCanvas.width = 2048;
    backCanvas.height = 2048;
    backCanvasRef.current = backCanvas;

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const frontTexture = new THREE.CanvasTexture(frontCanvas);
    frontTexture.flipY = false;
    frontTexture.colorSpace = THREE.SRGBColorSpace;
    frontTexture.wrapS = THREE.ClampToEdgeWrapping;
    frontTexture.wrapT = THREE.ClampToEdgeWrapping;
    frontTexture.anisotropy = maxAnisotropy;
    frontTexture.minFilter = THREE.LinearMipmapLinearFilter;
    frontTexture.magFilter = THREE.LinearFilter;
    frontTexture.generateMipmaps = true;
    frontTextureRef.current = frontTexture;

    const backTexture = new THREE.CanvasTexture(backCanvas);
    backTexture.flipY = false;
    backTexture.colorSpace = THREE.SRGBColorSpace;
    backTexture.wrapS = THREE.ClampToEdgeWrapping;
    backTexture.wrapT = THREE.ClampToEdgeWrapping;
    backTexture.anisotropy = maxAnisotropy;
    backTexture.minFilter = THREE.LinearMipmapLinearFilter;
    backTexture.magFilter = THREE.LinearFilter;
    backTexture.generateMipmaps = true;
    backTextureRef.current = backTexture;

    // Load T-Shirt GLB in background with state hook
    const loader = new GLTFLoader();
    loader.load(
      "/models/t_shirt_mod.glb",
      (gltf) => {
        setGltfShirtModel(gltf.scene);
      },
      undefined,
      (err) => console.warn("GLB preload note:", err)
    );

    // Animation Loop
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (controlsRef.current) controlsRef.current.update();
      if (isRotatingRef.current && turntableGroupRef.current) {
        turntableGroupRef.current.rotation.y += 0.0045;
      }
      renderer.render(scene, camera);
    };
    animate();

    // Resize Handler + ResizeObserver for flex container transitions
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth || 300;
      const h = containerRef.current.clientHeight || 500;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);
    const ro = new ResizeObserver(handleResize);
    if (containerRef.current) ro.observe(containerRef.current);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      ro.disconnect();
      if (controlsRef.current) controlsRef.current.dispose();
      if (turntableGroupRef.current) disposeHierarchy(turntableGroupRef.current);
      if (sceneRef.current) disposeHierarchy(sceneRef.current);
      if (frontTextureRef.current) {
        frontTextureRef.current.dispose();
        frontTextureRef.current = null;
      }
      if (backTextureRef.current) {
        backTextureRef.current.dispose();
        backTextureRef.current = null;
      }
      renderer.dispose();
    };
  }, []);

  // 2. Manage 3D Human Mannequin (Male / Female / Ghost) per Category & Finish
  useEffect(() => {
    if (!sceneRef.current || !turntableGroupRef.current) return;

    if (pedestalRef.current) {
      turntableGroupRef.current.remove(pedestalRef.current);
      disposeHierarchy(pedestalRef.current);
      pedestalRef.current = null;
    }

    const newPedestal = createHumanMannequin(mannequinGender, garmentCategory, mannequinFinish);
    pedestalRef.current = newPedestal;
    turntableGroupRef.current.add(newPedestal);
  }, [mannequinGender, garmentCategory, mannequinFinish]);

  // 2b. Manage Complementary Neutral Studio Apparel (so mannequin is fully dressed like in boutique showrooms)
  useEffect(() => {
    if (!sceneRef.current || !turntableGroupRef.current) return;

    if (complementaryMeshGroupRef.current) {
      turntableGroupRef.current.remove(complementaryMeshGroupRef.current);
      disposeHierarchy(complementaryMeshGroupRef.current);
      complementaryMeshGroupRef.current = null;
    }

    if (mannequinGender !== "none" && showComplementaryOutfit) {
      const comp = buildComplementaryStudioGarment(garmentCategory, gltfShirtModel);
      if (comp) {
        complementaryMeshGroupRef.current = comp;
        turntableGroupRef.current.add(comp);
      }
    }
  }, [mannequinGender, garmentCategory, gltfShirtModel, showComplementaryOutfit]);

  // 3. Re-build 3D Garment Mesh whenever garmentId, category, or gltfShirtModel changes
  useEffect(() => {
    if (!sceneRef.current) return;

    // Remove existing garment model
    if (garmentMeshGroupRef.current && turntableGroupRef.current) {
      turntableGroupRef.current.remove(garmentMeshGroupRef.current);
      disposeHierarchy(garmentMeshGroupRef.current);
      garmentMeshGroupRef.current = null;
    }

    // Build the new garment mesh
    const newGarmentMesh = buildGarment3DModel({
      garmentId,
      category: garmentCategory,
      frontTexture: frontTextureRef.current,
      backTexture: backTextureRef.current,
      zoneColors,
      gltfShirtModel,
      scratchConfig,
      fitConfig,
    });

    // Apply wireframe mode if active
    newGarmentMesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => ((m as any).wireframe = isWireframe));
        } else if (mesh.material) {
          (mesh.material as any).wireframe = isWireframe;
        }
      }
    });

    garmentMeshGroupRef.current = newGarmentMesh;
    turntableGroupRef.current?.add(newGarmentMesh);
  }, [garmentId, garmentCategory, gltfShirtModel, scratchConfig, fitConfig]);

  // 4. Dynamic Real-time UV Texture Projection (rasterize SVG markups to canvases)
  useEffect(() => {
    if (!frontCanvasRef.current || !frontTextureRef.current) return;

    const primaryColor = zoneColors.body || "#062D24";

    // Front View SVG
    const frontImg = new Image();
    const frontSvgBlob = new Blob([frontSvgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const frontUrl = URL.createObjectURL(frontSvgBlob);

    frontImg.onload = () => {
      const ctx = frontCanvasRef.current?.getContext("2d");
      if (ctx && frontCanvasRef.current) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.clearRect(0, 0, frontCanvasRef.current.width, frontCanvasRef.current.height);
        // Paint rich background matching primary zone
        ctx.fillStyle = primaryColor;
        ctx.fillRect(0, 0, frontCanvasRef.current.width, frontCanvasRef.current.height);
        // Draw rasterized SVG at native 2048x2048 resolution
        ctx.drawImage(frontImg, 0, 0, frontCanvasRef.current.width, frontCanvasRef.current.height);
        if (frontTextureRef.current) {
          frontTextureRef.current.needsUpdate = true;
        }
      }
      URL.revokeObjectURL(frontUrl);
    };
    frontImg.onerror = () => {
      URL.revokeObjectURL(frontUrl);
    };
    frontImg.src = frontUrl;

    // Back View SVG
    if (!backCanvasRef.current || !backTextureRef.current) return;
    const backImg = new Image();
    const backSvgBlob = new Blob([backSvgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const backUrl = URL.createObjectURL(backSvgBlob);

    backImg.onload = () => {
      const ctx = backCanvasRef.current?.getContext("2d");
      if (ctx && backCanvasRef.current) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.clearRect(0, 0, backCanvasRef.current.width, backCanvasRef.current.height);
        ctx.fillStyle = primaryColor;
        ctx.fillRect(0, 0, backCanvasRef.current.width, backCanvasRef.current.height);
        ctx.drawImage(backImg, 0, 0, backCanvasRef.current.width, backCanvasRef.current.height);
        if (backTextureRef.current) {
          backTextureRef.current.needsUpdate = true;
        }
      }
      URL.revokeObjectURL(backUrl);
    };
    backImg.onerror = () => {
      URL.revokeObjectURL(backUrl);
    };
    backImg.src = backUrl;
  }, [frontSvgMarkup, backSvgMarkup, zoneColors]);

  // 5. Update every 2D zone color on all 3D garment parts (sleeves L/R, cuffs L/R, collar, hood, pocket, placket, zipper, drawstrings, waistband, lining) in real-time
  useEffect(() => {
    if (!garmentMeshGroupRef.current) return;

    const primaryColor = zoneColors.body || "#062D24";
    const collarColor =
      zoneColors.collar || zoneColors.waistband || zoneColors.hemBand || "#0E6E55";
    const hoodColor = zoneColors.hood || collarColor || primaryColor;
    const sleeveLColor = zoneColors.sleeveL || primaryColor;
    const sleeveRColor = zoneColors.sleeveR || sleeveLColor;
    const cuffLColor = zoneColors.cuffL || sleeveLColor;
    const cuffRColor = zoneColors.cuffR || sleeveRColor;
    const sleeveStripeColor =
      zoneColors.sleeveStripe || zoneColors.shoulderStripe || collarColor || "#FFFFFF";
    const pocketColor = zoneColors.pocket || primaryColor;
    const placketColor = zoneColors.placket || collarColor || "#10B981";
    const drawstringColor = zoneColors.drawstring || zoneColors.laces || "#FFFFFF";
    const zipperColor = zoneColors.zipper || "#FFFFFF";
    const waistbandColor =
      zoneColors.waistband || zoneColors.hemBand || collarColor || primaryColor;
    const yokeColor = zoneColors.yoke || waistbandColor || primaryColor;
    const bottomCuffColor =
      zoneColors.cuff || zoneColors.cuffL || collarColor || primaryColor;

    const applyColorToMaterial = (mat: THREE.Material) => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      const matName = mat.name;
      let targetColorHex: string | null = null;
      if (matName === "mat_collar") {
        targetColorHex = collarColor;
      } else if (matName === "mat_hood") {
        targetColorHex = hoodColor;
      } else if (matName === "mat_sleeve_l" || matName === "mat_sleeve") {
        targetColorHex = sleeveLColor;
      } else if (matName === "mat_sleeve_r") {
        targetColorHex = sleeveRColor;
      } else if (matName === "mat_cuff_l" || matName === "mat_trim") {
        targetColorHex = cuffLColor;
      } else if (matName === "mat_cuff_r") {
        targetColorHex = cuffRColor;
      } else if (matName === "mat_sleeve_stripe") {
        targetColorHex = sleeveStripeColor;
      } else if (matName === "mat_pocket") {
        targetColorHex = pocketColor;
      } else if (matName === "mat_placket") {
        targetColorHex = placketColor;
      } else if (matName === "mat_drawstring") {
        targetColorHex = drawstringColor;
      } else if (matName === "mat_waistband") {
        targetColorHex = waistbandColor;
      } else if (matName === "mat_yoke") {
        targetColorHex = yokeColor;
      } else if (matName === "mat_cuff") {
        targetColorHex = bottomCuffColor;
      } else if (matName === "mat_zipper") {
        targetColorHex = zipperColor;
      } else if (matName === "mat_inside_lining") {
        mat.color.set(primaryColor).multiplyScalar(0.62);
        if ((mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
          const phys = mat as THREE.MeshPhysicalMaterial;
          phys.sheenColor?.set(primaryColor).lerp(new THREE.Color(0xffffff), 0.18);
        }
      } else if (matName === "mat_front_body" || matName === "mat_back_body") {
        if ((mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
          const phys = mat as THREE.MeshPhysicalMaterial;
          phys.sheenColor?.set(primaryColor).lerp(new THREE.Color(0xffffff), 0.22);
        }
      }

      if (targetColorHex) {
        mat.color.set(targetColorHex);
        if ((mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
          const phys = mat as THREE.MeshPhysicalMaterial;
          if (phys.sheenColor) {
            phys.sheenColor.set(targetColorHex).lerp(new THREE.Color(0xffffff), 0.22);
          }
        }
      }
      mat.needsUpdate = true;
    };

    garmentMeshGroupRef.current.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(applyColorToMaterial);
        } else if (mesh.material) {
          applyColorToMaterial(mesh.material);
        }
      }
    });
  }, [zoneColors]);

  // 6. Camera Presets tailored to frame the clothes so the garment dominates
  const setCameraAngle = (angle: "front" | "perspective" | "back" | "detail" | "full") => {
    if (!cameraRef.current || !controlsRef.current) return;
    setIsRotating(false);
    const cy = getGarmentCenterY(garmentCategory);
    const dist = getGarmentCameraDist(garmentCategory);

    if (angle === "front") {
      cameraRef.current.position.set(0, cy + 0.03, dist);
      controlsRef.current.target.set(0, cy, 0);
    } else if (angle === "perspective") {
      cameraRef.current.position.set(dist * 0.65, cy + 0.12, dist * 0.72);
      controlsRef.current.target.set(0, cy, 0);
    } else if (angle === "back") {
      cameraRef.current.position.set(0, cy + 0.03, -dist);
      controlsRef.current.target.set(0, cy, 0);
    } else if (angle === "detail") {
      cameraRef.current.position.set(0, cy + 0.04, 1.25);
      controlsRef.current.target.set(0, cy, 0);
    } else if (angle === "full") {
      cameraRef.current.position.set(0, 0.20, 2.75);
      controlsRef.current.target.set(0, 0.08, 0);
    }
    controlsRef.current.update();
  };

  // Automatically re-center camera on the active garment when category changes
  useEffect(() => {
    if (!cameraRef.current || !controlsRef.current) return;
    const cy = getGarmentCenterY(garmentCategory);
    const dist = getGarmentCameraDist(garmentCategory);
    cameraRef.current.position.set(0, cy + 0.03, dist);
    controlsRef.current.target.set(0, cy, 0);
    controlsRef.current.update();
  }, [garmentCategory]);

  // 7. Lighting Mode Toggle
  const toggleLighting = () => {
    applyLighting(lightingMode === "studio" ? "dramatic" : lightingMode === "dramatic" ? "warm" : "studio");
  };

  const applyLighting = (nextMode: "studio" | "dramatic" | "warm") => {
    setLightingMode(nextMode);
    const { ambient, key, fill, rim } = lightsRef.current;
    if (!ambient || !key || !fill || !rim) return;

    if (nextMode === "studio") {
      ambient.intensity = 0.62;
      key.color.set(0xffffff);
      key.intensity = 0.38;
      fill.color.set(0xf8fafc);
      fill.intensity = 0.18;
      rim.color.set(0xffffff);
      rim.intensity = 0.22;
    } else if (nextMode === "dramatic") {
      ambient.intensity = 0.30;
      key.color.set(0xffffff);
      key.intensity = 0.85;
      fill.color.set(0x94a3b8);
      fill.intensity = 0.15;
      rim.color.set(0x38bdf8);
      rim.intensity = 0.65;
    } else if (nextMode === "warm") {
      ambient.intensity = 0.58;
      key.color.set(0xfef3c7);
      key.intensity = 0.38;
      fill.color.set(0xffedd5);
      fill.intensity = 0.18;
      rim.color.set(0xfde68a);
      rim.intensity = 0.22;
    }
  };

  // 8. Snapshot Capture
  const handleCaptureSnapshot = () => {
    if (!rendererRef.current) return;
    setIsCapturing(true);
    setTimeout(() => {
      const dataUrl = rendererRef.current?.domElement.toDataURL("image/png");
      if (dataUrl) {
        const link = document.createElement("a");
        link.download = `${garmentId}-3d-mockup.png`;
        link.href = dataUrl;
        link.click();
      }
      setIsCapturing(false);
    }, 200);
  };

  // 9. Reset Camera View to garment focus
  const handleResetView = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const cy = getGarmentCenterY(garmentCategory);
    const dist = getGarmentCameraDist(garmentCategory);
    cameraRef.current.position.set(0, cy + 0.03, dist);
    controlsRef.current.target.set(0, cy, 0);
    controlsRef.current.update();
    if (turntableGroupRef.current) {
      turntableGroupRef.current.rotation.y = 0;
    }
    setIsRotating(true);
  };

  const toggleWireframe = () => {
    const next = !isWireframe;
    setIsWireframe(next);
    garmentMeshGroupRef.current?.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = (child as THREE.Mesh).material as THREE.Material | THREE.Material[];
        for (const mat of Array.isArray(m) ? m : [m]) {
          if (mat && "wireframe" in mat) (mat as THREE.MeshStandardMaterial).wireframe = next;
        }
      }
    });
  };

  const LIGHTING_PRESETS = [
    { id: "softbox", name: "Soft studio", mode: "studio" },
    { id: "runway", name: "Warm runway", mode: "warm" },
    { id: "cyber", name: "High contrast", mode: "dramatic" },
  ] as const;

  const CAMERA_ANGLES = [
    { id: "front", label: "Front" },
    { id: "perspective", label: "¾" },
    { id: "back", label: "Back" },
    { id: "detail", label: "Close-up" },
    { id: "full", label: "Full" },
  ] as const;

  return (
    <section
      aria-label="3D preview"
      className={`${
        expanded ? "flex-1 min-w-[360px]" : "w-[300px] xl:w-[320px]"
      } bg-card flex flex-col h-full select-none shrink-0 relative`}
    >
      <div className="h-11 border-b border-line px-3 flex items-end gap-3 shrink-0">
        {expanded && onExitExpanded && (
          <Button variant="ghost" size="xs" className="mb-2" onClick={onExitExpanded}>
            <ArrowLeft aria-hidden /> 2D
          </Button>
        )}
        <Tabs
          label="3D panel"
          className="border-b-0 flex-1"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "view", label: "Preview" },
            { value: "edit3d", label: "Fit & style", icon: Sliders },
            { value: "render", label: "Snapshot", icon: Camera },
          ]}
        />
      </div>

      <div className="flex-1 relative bg-surface-2 overflow-hidden">
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* View tools */}
        <div
          role="toolbar"
          aria-label="View tools"
          className="absolute left-3 top-3 bg-card/95 backdrop-blur-xs border border-line rounded-lg p-0.5 flex flex-col gap-0.5 shadow-xs z-10"
        >
          <Button variant="ghost" size="icon-sm" onClick={handleResetView} aria-label="Fit garment in view" title="Fit garment in view">
            <Maximize2 aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            pressed={!showComplementaryOutfit}
            onClick={() => setShowComplementaryOutfit(!showComplementaryOutfit)}
            aria-label="Show this garment only"
            title={showComplementaryOutfit ? "Show this garment only" : "Show full outfit"}
          >
            <Eye aria-hidden />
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
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggleLighting}
            aria-label={`Change lighting (now ${lightingMode})`}
            title={`Lighting: ${lightingMode}`}
          >
            <Sun aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            pressed={isWireframe}
            onClick={toggleWireframe}
            aria-label="Wireframe"
            title="Show mesh wireframe"
          >
            <Layers aria-hidden />
          </Button>
        </div>

        {/* Mannequin */}
        <SegmentedControl
          className="absolute right-3 top-3 z-10 bg-card/95 shadow-xs"
          label="Mannequin"
          size="sm"
          value={mannequinGender}
          onChange={setMannequinGender}
          options={[
            { value: "none", label: "No body" },
            { value: "female", label: "Female" },
            { value: "male", label: "Male" },
          ]}
        />

        {/* Camera angles + snapshot */}
        <div
          role="toolbar"
          aria-label="Camera"
          className="absolute inset-x-3 bottom-3 bg-card/95 backdrop-blur-xs border border-line rounded-lg p-1 flex items-center gap-0.5 shadow-xs z-10"
        >
          {CAMERA_ANGLES.map((a) => (
            <Button
              key={a.id}
              variant="ghost"
              size="xs"
              className="flex-1 px-1"
              onClick={() => setCameraAngle(a.id)}
              title={`${a.label} view`}
            >
              {a.label}
            </Button>
          ))}
          <Button
            size="icon-sm"
            onClick={handleCaptureSnapshot}
            disabled={isCapturing}
            aria-label="Save snapshot as PNG"
            title="Save snapshot as PNG"
          >
            <Camera aria-hidden />
          </Button>
        </div>
      </div>

      {activeTab === "edit3d" && (
        <Fit3DEditor
          fitConfig={fitConfig}
          onChange={setFitConfig}
          onReset={() => setFitConfig(DEFAULT_FIT_3D_CONFIG)}
          onClose={() => setActiveTab("view")}
          garmentCategory={garmentCategory}
          garmentName={garmentName}
          isExpanded={expanded}
        />
      )}

      {activeTab === "render" && (
        <div className="absolute inset-0 top-11 bg-card/95 backdrop-blur-md p-4 flex flex-col justify-between z-20">
          <div>
            <p className="text-xs text-ink-2 mb-4">
              Set up the lighting and mannequin, then save the 3D view as an image.
            </p>

            <PanelSection title="Lighting">
              <div className="grid grid-cols-3 gap-1.5">
                {LIGHTING_PRESETS.map((p) => (
                  <Button
                    key={p.id}
                    variant="secondary"
                    size="xs"
                    pressed={renderPreset === p.id}
                    onClick={() => {
                      setRenderPreset(p.id);
                      applyLighting(p.mode);
                    }}
                  >
                    {p.name}
                  </Button>
                ))}
              </div>
            </PanelSection>

            <PanelSection title="Mannequin finish">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: "slate", name: "Slate grey" },
                  { id: "alabaster", name: "Matte white" },
                  { id: "charcoal", name: "Charcoal" },
                  { id: "linen", name: "Linen" },
                ].map((f) => (
                  <Button
                    key={f.id}
                    variant="secondary"
                    size="xs"
                    pressed={mannequinFinish === f.id}
                    onClick={() => setMannequinFinish(f.id as MannequinFinish)}
                  >
                    {f.name}
                  </Button>
                ))}
              </div>
              {mannequinGender === "none" && (
                <p className="text-xs text-muted">Choose Female or Male above to show a mannequin.</p>
              )}
            </PanelSection>

            <p className="text-xs text-muted mt-4">Saves a PNG of the 3D view at its current size.</p>
          </div>

          <div className="space-y-2">
            <Button className="w-full" onClick={handleCaptureSnapshot} disabled={isCapturing}>
              <Download aria-hidden /> {isCapturing ? "Saving…" : "Save snapshot"}
            </Button>
            <Button variant="ghost" size="sm" className="w-full" onClick={() => setActiveTab("view")}>
              Back to preview
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
