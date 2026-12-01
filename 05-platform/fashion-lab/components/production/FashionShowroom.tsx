/**
 * FASHION-LAB: LUXURY FASHION SHOWROOM & COMMERCE SYSTEM
 * 
 * Module 9: Presentation, Tech Pack & Digital Fashion Commerce:
 * - Dual Interface: "Customer Boutique Experience" vs "Designer Publishing Studio"
 * - Interactive 3D Product Turntable with Editorial Studio Lighting
 * - Detailed garment specifications, fabric provenance, and Müller & Sohn block metrics
 * - Live Made-to-Measure customization (linked to avatar measurements)
 * - Atelier Shopping Bag & Zero-Waste Checkout Experience
 * - Designer publishing controls, wholesale pricing, marker margin analysis, and tech pack export
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import { emptyGarment, swapInPhysicsDrape, type DrapeStatus } from '@/lib/production/cloth/physicsDrape';
import { DrapeStatusBadge } from './DrapeStatusBadge';
import * as THREE from 'three';
import {
  ShoppingBag,
  Sparkles,
  Check,
  ChevronRight,
  ShieldCheck,
  Sliders,
  DollarSign,
  Layers,
  Ruler,
  Scissors,
  FileText,
  Compass,
  Heart,
  Share2,
  CheckCircle2,
  Package,
  TrendingUp,
  Tag,
  Palette,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useGarmentProject, garmentStore } from '@/lib/production/store';
import {
  createBodyModel,
  createFittedTee,
  createMannequin,
  createStylingTrousers,
  disposeObject,
  teeSpecFromPattern,
  type MannequinStyle,
} from '@/lib/production/avatar3d';
import { useThreeStage, type ThreeStage } from './useThreeStage';
import { TechPackModal } from './TechPackModal';
import { projectHref } from '@/lib/production/stages';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'Custom Fit'];

const COLORWAYS = [
  { name: 'Forest Green', hex: '#245C46' },
  { name: 'Deep Ink', hex: '#18251F' },
  { name: 'Warm Ivory', hex: '#F7F5F0' },
  { name: 'Muted Brass', hex: '#B99B70' },
  { name: 'Midnight Navy', hex: '#1E293B' },
  { name: 'Pure White', hex: '#FFFFFF' },
];

export function FashionShowroom() {
  const project = useGarmentProject();
  const containerRef = useRef<HTMLDivElement>(null);

  // View state: 'boutique' (Customer) vs 'designer' (Designer Studio)
  const [viewRole, setViewRole] = useState<'boutique' | 'designer'>('boutique');
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isTechPackOpen, setIsTechPackOpen] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [bagItemsCount, setBagItemsCount] = useState(0);
  const [retailPrice, setRetailPrice] = useState(185);
  const [orderPlaced, setOrderPlaced] = useState(false);

  // Cost & Production Analytics
  const fabricCostPerMeter = 14.50;
  const fabricMetersUsed = project.cuttingPlan.totalLengthMm / 1000;
  const estimatedFabricCost = Math.round(fabricCostPerMeter * fabricMetersUsed * 100) / 100;
  const trimsCost = 4.20;
  const cuttingSewingCost = 28.00;
  const totalProductionCost = Math.round((estimatedFabricCost + trimsCost + cuttingSewingCost) * 100) / 100;
  const grossMarginPercent = Math.round(((retailPrice - totalProductionCost) / retailPrice) * 100);

  // 3D turntable: same body + fitted garment as the fitting room
  // ?display=dress-form deep-links the dress form (the showroom only renders client-side)
  const [display, setDisplay] = useState<MannequinStyle>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('display') === 'dress-form'
      ? 'dress-form'
      : 'boutique'
  );
  const stageRef = useThreeStage(containerRef, { background: '#F2EFE9' });
  const framedStageRef = useRef<ThreeStage | null>(null);
  const [drape, setDrape] = useState<DrapeStatus>({ state: 'off' });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const body = createBodyModel(project.bodyProfile, { pose: 'relaxed' });
    const root = new THREE.Group();
    root.add(createMannequin(body, { style: display, finish: 'gloss-white' }));
    const garment =
      project.patternSource === 'custom' || !project.patternPieces.length
        ? emptyGarment()
        : createFittedTee(body, teeSpecFromPattern(project.patternPieces, project.bodyProfile), project.fabric);
    root.add(garment.group);
    if (display === 'boutique') root.add(createStylingTrousers(body));
    stage.content.add(root);
    const stopDrape = swapInPhysicsDrape({
      root,
      placeholder: garment,
      body,
      profile: project.bodyProfile,
      pose: 'relaxed',
      pieces: project.patternPieces,
      relationships: project.sewingRelationships,
      placements: project.piecePlacements,
      fabric: project.fabric,
      viewMode: () => 'fabric',
      onGarment: () => {},
      onStatus: setDrape,
    });
    stage.controls.autoRotate = true;
    stage.controls.autoRotateSpeed = 1.2;
    if (framedStageRef.current !== stage) {
      stage.frame(body.height, 'full', 0.35);
      framedStageRef.current = stage;
    }
    return () => {
      stopDrape();
      stage.content.remove(root);
      disposeObject(root);
    };
  }, [stageRef, project.bodyProfile, project.patternPieces, project.sewingRelationships, project.piecePlacements, project.patternSource, project.fabric, display]);

  const handleColorChange = (hex: string) => {
    garmentStore.setFabricColor(hex);
  };

  const handleAddToBag = () => {
    setBagItemsCount((c) => c + 1);
    setIsBagOpen(true);
  };

  const handleCompleteOrder = () => {
    setOrderPlaced(true);
    setTimeout(() => {
      setOrderPlaced(false);
      setIsBagOpen(false);
      setBagItemsCount(0);
    }, 3000);
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto select-none">
      <PageHeader
        title="Showroom"
        description={
          viewRole === 'boutique'
            ? 'Preview the product page your customers will see.'
            : 'Set the price and publish this garment.'
        }
        actions={
          <>
            <SegmentedControl
              label="Showroom view"
              value={viewRole}
              onChange={setViewRole}
              options={[
                { value: 'boutique', label: 'Customer view', icon: ShoppingBag },
                { value: 'designer', label: 'Publishing', icon: TrendingUp },
              ]}
            />
          {/* Bag button */}
          <button
            onClick={() => setIsBagOpen(true)}
            aria-label={`Shopping bag (${bagItemsCount} items)`}
            className="relative size-9 inline-flex items-center justify-center rounded-lg border border-line bg-card text-ink hover:bg-surface transition cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            {bagItemsCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-brand text-white text-xs font-semibold flex items-center justify-center shadow-xs">
                {bagItemsCount}
              </span>
            )}
          </button>
          </>
        }
      />

      {/* CUSTOMER BOUTIQUE EXPERIENCE */}
      {viewRole === 'boutique' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT 7 COLS: 3D Editorial Turntable Display */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-line shadow-xs p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-line pb-4 gap-4">
              <div className="min-w-0 flex-1">
                <span className="text-xs uppercase tracking-widest text-accent font-semibold">
                  Bespoke Collection · Ready-to-Wear
                </span>
                <h2 className="text-xl sm:text-2xl font-semibold text-ink mt-0.5 tracking-tight leading-snug">
                  {project.name}
                </h2>
              </div>
              <div className="text-right shrink-0">
                <div className="text-2xl font-semibold font-mono text-ink">${retailPrice}.00</div>
                <div className="text-xs text-brand font-medium">Bespoke Made-to-Order</div>
              </div>
            </div>

            {/* Interactive 3D Turntable */}
            <div className="relative rounded-2xl overflow-hidden bg-surface border border-line h-[520px]">
              <DrapeStatusBadge status={drape} className="absolute bottom-3 left-3 z-10" />
              <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
                <span className="bg-card/90 backdrop-blur-xs px-2.5 py-1 rounded-full text-xs text-ink-2 border border-line flex items-center gap-1.5">
                  <Compass className="size-3 text-brand" aria-hidden />
                  Drag to turn
                </span>
                <SegmentedControl
                  label="Display on"
                  size="sm"
                  className="bg-card/95 shadow-xs"
                  value={display}
                  onChange={setDisplay}
                  options={[
                    { value: 'boutique', label: 'Mannequin' },
                    { value: 'dress-form', label: 'Dress form' },
                  ]}
                />
              </div>

              <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
            </div>

            {/* Editorial Features Ribbon */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="p-3 rounded-2xl bg-surface border border-line text-center">
                <div className="text-xs font-semibold text-ink">{project.fabric.weightGSM} GSM</div>
                <div className="text-xs text-muted mt-0.5">{project.fabric.name}</div>
              </div>
              <div className="p-3 rounded-2xl bg-surface border border-line text-center">
                <div className="text-xs font-semibold text-brand">Zero-Waste Pattern</div>
                <div className="text-xs text-muted mt-0.5">{project.cuttingPlan.efficiencyPercentage}% Marker Yield</div>
              </div>
              <div className="p-3 rounded-2xl bg-surface border border-line text-center">
                <div className="text-xs font-semibold text-ink">Müller & Sohn</div>
                <div className="text-xs text-muted mt-0.5">Tailored CAD Block</div>
              </div>
            </div>
          </div>

          {/* RIGHT 5 COLS: Purchase, Made-to-Measure & Styling Configuration */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-2xl border border-line p-6 shadow-xs space-y-6">
              {/* Colorway Selection */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold uppercase tracking-wider text-ink">
                    Selected Colorway
                  </label>
                  <span className="text-xs font-mono text-muted">
                    {COLORWAYS.find((c) => c.hex.toLowerCase() === project.fabric.baseColor.toLowerCase())?.name || 'Custom Shade'}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {COLORWAYS.map((c) => {
                    const isSelected = project.fabric.baseColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        onClick={() => handleColorChange(c.hex)}
                        title={c.name}
                        className={`w-8 h-8 rounded-full border transition-all cursor-pointer relative flex items-center justify-center ${
                          isSelected
                            ? 'ring-2 ring-brand ring-offset-2 scale-110 shadow-sm'
                            : 'border-line hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {isSelected && (
                          <Check
                            className={`w-3.5 h-3.5 stroke-[3] ${
                              c.hex === '#FFFFFF' || c.hex === '#F7F5F0' ? 'text-ink' : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}

                  {/* Interactive Custom Hex Color Picker */}
                  <label
                    className="w-8 h-8 rounded-full border-2 border-dashed border-accent/60 hover:border-brand bg-surface hover:bg-white transition-all cursor-pointer relative flex items-center justify-center shadow-2xs"
                    title="Select Custom Shade"
                  >
                    <Palette className="w-3.5 h-3.5 text-accent" />
                    <input
                      type="color"
                      value={project.fabric.baseColor}
                      onChange={(e) => handleColorChange(e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Sizing & Custom Avatar Fit */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold uppercase tracking-wider text-ink">
                    Size Selection
                  </label>
                  <Link
                    href={projectHref(project.id, 'measurements')}
                    className="text-xs font-semibold text-brand hover:underline flex items-center gap-1"
                  >
                    <Ruler className="w-3 h-3" />
                    <span>My Body Profile ({project.bodyProfile.chestGirth}cm)</span>
                  </Link>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {SIZES.map((size) => (
                    <button
                      key={size}
                      onClick={() => setSelectedSize(size)}
                      className={`py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        selectedSize === size
                          ? 'bg-brand border-brand text-white shadow-xs'
                          : 'bg-surface border-line text-ink hover:bg-white'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {/* Garment Details & Provenance */}
              <div className="space-y-2 pt-2 border-t border-line">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">
                  Garment Construction & Material
                </h4>
                <p className="text-xs text-ink-2 leading-relaxed">
                  Precision-cut from <strong>{project.fabric.name}</strong> ({project.fabric.weightGSM} GSM). Featuring clear Mobilon elastic shoulder tape stabilization, 1x1 cotton rib mitered collar, and 2-needle coverstitched 25mm hem.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-ink-2">
                  <div>• 4-Thread Overlock Seams</div>
                  <div>• Preshrunk & Steamed Finish</div>
                  <div>• Carbon-neutral localized cutting</div>
                  <div>• Individual serial tech pack</div>
                </div>
              </div>

              {/* Add to Bag CTA */}
              <div className="space-y-3 pt-4 border-t border-line">
                <button
                  type="button"
                  onClick={handleAddToBag}
                  className="w-full bg-brand hover:bg-brand-hover active:scale-[0.99] text-white py-3.5 px-6 rounded-2xl font-semibold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Atelier Bag — ${retailPrice}.00</span>
                </button>

                <p className="text-center text-xs text-muted">
                  Complimentary carbon-neutral shipping on bespoke garments. Made in 5–7 business days.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DESIGNER PUBLISHING STUDIO INTERFACE */}
      {viewRole === 'designer' && (
        <div className="space-y-6">
          {/* Top Analytics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white rounded-2xl p-5 border border-line shadow-xs space-y-1">
              <span className="text-xs uppercase text-muted">Total Production Cost</span>
              <div className="text-2xl font-semibold font-mono text-ink">${totalProductionCost}</div>
              <p className="text-xs text-ink-2">Fabric (${estimatedFabricCost}) + Trims (${trimsCost}) + Cut/Sew (${cuttingSewingCost})</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-line shadow-xs space-y-1">
              <span className="text-xs uppercase text-muted">Retail Price & Margin</span>
              <div className="text-2xl font-semibold font-mono text-brand">{grossMarginPercent}% Gross</div>
              <p className="text-xs text-ink-2">Based on current ${retailPrice} retail listing</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-line shadow-xs space-y-1">
              <span className="text-xs uppercase text-muted">Fabric Marker Efficiency</span>
              <div className="text-2xl font-semibold font-mono text-ink">{project.cuttingPlan.efficiencyPercentage}%</div>
              <p className="text-xs text-ink-2">Waste: {project.cuttingPlan.wastePercentage}% on 1500mm roll</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-line shadow-xs space-y-1">
              <span className="text-xs uppercase text-muted">Production Status</span>
              <div className="text-2xl font-semibold font-mono text-accent">Stage {project.activeStage}/9</div>
              <p className="text-xs text-ink-2">{isPublished ? 'Published to Marketplace' : 'Ready for Factory Release'}</p>
            </div>
          </div>

          {/* Publishing Controls Panel */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-line shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-line pb-5">
              <div>
                <h3 className="text-lg font-semibold text-ink">Marketplace & Production Release</h3>
                <p className="text-xs text-ink-2 mt-0.5">
                  Publish this style directly to the client commerce catalog or export the factory manufacturing bundle.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsPublished(!isPublished)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    isPublished
                      ? 'bg-brand-soft text-brand border border-brand'
                      : 'bg-brand text-white hover:bg-brand-hover shadow-xs'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>{isPublished ? 'Published (Live)' : 'Publish to Showroom'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsTechPackOpen(true)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-accent/40 bg-accent-soft text-ink hover:bg-accent-soft-hover transition flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-accent" />
                  <span>Export Factory Spec</span>
                </button>
              </div>
            </div>

            {/* Pricing Adjuster */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink-2">Direct-to-Consumer Retail ($):</label>
                <input
                  type="number"
                  value={retailPrice}
                  onChange={(e) => setRetailPrice(Number(e.target.value))}
                  className="w-full bg-surface border border-line rounded-xl px-3.5 py-2 text-sm font-mono font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink-2">Wholesale Margin (40%):</label>
                <div className="w-full bg-surface border border-line rounded-xl px-3.5 py-2 text-sm font-mono font-semibold text-muted">
                  ${Math.round(retailPrice * 0.40)}.00
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink-2">Estimated Net Profit per Piece:</label>
                <div className="w-full bg-brand-soft border border-brand/30 rounded-xl px-3.5 py-2 text-sm font-mono font-semibold text-brand">
                  +${Math.round((retailPrice - totalProductionCost) * 100) / 100}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-out Atelier Shopping Bag Drawer */}
      {isBagOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col justify-between p-6 animate-in slide-in-from-right-full duration-300">
            {/* Header */}
            <div>
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-brand" />
                  <h3 className="text-base font-semibold text-ink">Your Atelier Bag</h3>
                </div>
                <button
                  onClick={() => setIsBagOpen(false)}
                  className="w-8 h-8 rounded-full bg-surface hover:bg-line text-ink flex items-center justify-center font-semibold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Items List */}
              <div className="py-6 space-y-4">
                <div className="p-4 rounded-2xl bg-surface border border-line flex gap-3">
                  <div
                    className="w-16 h-16 rounded-xl border border-line-strong shadow-2xs shrink-0 flex items-center justify-center text-white font-semibold"
                    style={{ backgroundColor: project.fabric.baseColor }}
                  >
                    3D
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-semibold text-ink truncate">{project.name}</h4>
                    <p className="text-xs text-ink-2 mt-0.5">
                      Size: {selectedSize} · {project.fabric.name}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-mono font-semibold text-ink">${retailPrice}.00</span>
                      <span className="text-xs text-brand font-semibold bg-brand-soft px-2 py-0.5 rounded-full">
                        Made to Measure
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Summary & Order Action */}
            <div className="border-t border-line pt-4 space-y-3">
              <div className="flex justify-between text-xs text-ink-2">
                <span>Subtotal:</span>
                <span className="font-mono text-ink font-semibold">${retailPrice}.00</span>
              </div>
              <div className="flex justify-between text-xs text-ink-2">
                <span>Bespoke Tailoring & Nesting:</span>
                <span className="text-brand font-semibold">Included</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-ink pt-2 border-t border-line">
                <span>Total:</span>
                <span className="font-mono">${retailPrice}.00</span>
              </div>

              <button
                type="button"
                onClick={handleCompleteOrder}
                className="w-full bg-brand hover:bg-brand-hover text-white py-3 rounded-xl font-semibold text-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {orderPlaced ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>Order Confirmed! Manufacturing Scheduled</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Complete Zero-Waste Order</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tech Pack Modal */}
      <TechPackModal
        isOpen={isTechPackOpen}
        onClose={() => setIsTechPackOpen(false)}
      />
    </div>
  );
}
