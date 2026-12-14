"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";
import Webcam from "react-webcam";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Camera,
  Upload,
  Trash2,
  SwitchCamera,
  Check,
  RotateCcw,
  Eye,
  CreditCard,
} from "lucide-react";
import { toast } from "sonner";

export interface KycDocumentsValue {
  aadhaarFront: string | null;
  aadhaarBack: string | null;
  panFront: string | null;
}

interface KycDocumentUploadProps {
  value: KycDocumentsValue;
  onChange: (next: KycDocumentsValue) => void;
}

type DocField = keyof KycDocumentsValue;

const DOC_SLOTS: { key: DocField; label: string; hint: string }[] = [
  { key: "aadhaarFront", label: "Aadhaar Card (Front)", hint: "Front side with photo & Aadhaar number" },
  { key: "aadhaarBack", label: "Aadhaar Card (Back)", hint: "Back side with address & QR" },
  { key: "panFront", label: "PAN Card (Front)", hint: "Front side with PAN number & photo" },
];

/** Compress any image File or DataURL via canvas to keep NeonDB storage fast & crisp */
async function compressImageDataUrl(src: string, maxWidth = 1200, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas not supported"));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Failed to process image"));
    img.src = src;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function KycDocumentUpload({ value, onChange }: KycDocumentUploadProps) {
  const [cameraField, setCameraField] = useState<DocField | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [previewModal, setPreviewModal] = useState<{ label: string; src: string } | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const webcamRef = useRef<Webcam>(null);
  const fileInputRefs = useRef<Record<DocField, HTMLInputElement | null>>({
    aadhaarFront: null,
    aadhaarBack: null,
    panFront: null,
  });

  useEffect(() => {
    if (!cameraField) {
      setCapturedPreview(null);
      setCameraError(null);
    }
  }, [cameraField]);

  const handleFileChange = async (field: DocField, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (JPG, PNG, WEBP)");
      return;
    }

    try {
      const raw = await fileToDataUrl(file);
      const compressed = await compressImageDataUrl(raw);
      onChange({ ...value, [field]: compressed });
      toast.success("Document uploaded");
    } catch (err) {
      console.error(err);
      toast.error("Failed to process image");
    } finally {
      e.target.value = "";
    }
  };

  const handleCapture = useCallback(async () => {
    if (!webcamRef.current) return;
    const screenshot = webcamRef.current.getScreenshot();
    if (!screenshot) {
      toast.error("Could not capture photo. Check camera permissions.");
      return;
    }
    try {
      const compressed = await compressImageDataUrl(screenshot);
      setCapturedPreview(compressed);
    } catch {
      toast.error("Failed to process captured photo");
    }
  }, []);

  const handleConfirmCapture = () => {
    if (!cameraField || !capturedPreview) return;
    onChange({ ...value, [cameraField]: capturedPreview });
    toast.success("Photo saved");
    setCameraField(null);
  };

  const handleRemove = (field: DocField) => {
    onChange({ ...value, [field]: null });
  };

  const activeSlot = DOC_SLOTS.find((s) => s.key === cameraField);

  return (
    <div className="space-y-3 pt-2 border-t">
      <div className="flex items-center gap-2">
        <CreditCard className="h-4 w-4 text-blue-600" />
        <h3 className="text-base font-semibold text-slate-800">
          KYC Documents (Aadhaar Front &amp; Back, PAN Card Front)
        </h3>
      </div>
      <p className="text-xs text-muted-foreground">
        Upload an image or take a photo directly with your camera (front or back camera supported).
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {DOC_SLOTS.map((slot) => {
          const imgSrc = value[slot.key];
          return (
            <div
              key={slot.key}
              className="border rounded-xl p-3 bg-slate-50/70 flex flex-col justify-between gap-3"
            >
              <div>
                <Label className="text-sm font-semibold text-slate-800 block">
                  {slot.label}
                </Label>
                <p className="text-[11px] text-slate-500 mt-0.5">{slot.hint}</p>
              </div>

              {/* Preview Box */}
              <div className="relative aspect-[16/10] w-full rounded-lg border-2 border-dashed border-slate-300 bg-white overflow-hidden flex items-center justify-center">
                {imgSrc ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgSrc}
                      alt={slot.label}
                      className="w-full h-full object-contain bg-slate-50"
                    />
                    <div className="absolute top-1.5 right-1.5 flex gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewModal({ label: slot.label, src: imgSrc })}
                        className="p-1.5 bg-white/90 hover:bg-white rounded-md shadow text-slate-700"
                        title="Preview"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(slot.key)}
                        className="p-1.5 bg-red-500/90 hover:bg-red-600 rounded-md shadow text-white"
                        title="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="text-center px-3 text-slate-400">
                    <CreditCard className="h-7 w-7 mx-auto mb-1 opacity-50" />
                    <span className="text-xs">No image uploaded</span>
                  </div>
                )}
              </div>

              {/* Hidden file input */}
              <input
                ref={(el) => {
                  fileInputRefs.current[slot.key] = el;
                }}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(slot.key, e)}
              />

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-xs h-8"
                  onClick={() => fileInputRefs.current[slot.key]?.click()}
                >
                  <Upload className="h-3.5 w-3.5 mr-1" />
                  Upload
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="text-xs h-8"
                  onClick={() => {
                    setFacingMode("environment");
                    setCameraField(slot.key);
                  }}
                >
                  <Camera className="h-3.5 w-3.5 mr-1" />
                  Take Photo
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Camera Capture Dialog */}
      <Dialog open={!!cameraField} onOpenChange={(open) => !open && setCameraField(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-blue-600" />
              Capture {activeSlot?.label}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            {capturedPreview ? (
              <div className="rounded-lg overflow-hidden border bg-black flex items-center justify-center max-h-[360px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={capturedPreview}
                  alt="Captured Preview"
                  className="max-h-[360px] object-contain"
                />
              </div>
            ) : cameraError ? (
              <div className="p-6 text-center rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">
                {cameraError}
              </div>
            ) : (
              <div className="relative rounded-lg overflow-hidden bg-black aspect-[4/3]">
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.9}
                  videoConstraints={{
                    facingMode,
                    width: { ideal: 1280 },
                    height: { ideal: 960 },
                  }}
                  onUserMediaError={(err) => {
                    console.error(err);
                    setCameraError("Unable to access camera. Please allow camera permission or use Upload.");
                  }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2 left-2 bg-black/60 text-white text-[11px] px-2 py-0.5 rounded">
                  {facingMode === "environment" ? "Back Camera" : "Front Camera"}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-row items-center justify-between gap-2 sm:justify-between">
            {capturedPreview ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCapturedPreview(null)}
                >
                  <RotateCcw className="h-4 w-4 mr-1.5" />
                  Retake
                </Button>
                <Button
                  type="button"
                  className="bg-green-600 hover:bg-green-700 text-white"
                  onClick={handleConfirmCapture}
                >
                  <Check className="h-4 w-4 mr-1.5" />
                  Use Photo
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCameraError(null);
                    setFacingMode((m) => (m === "environment" ? "user" : "environment"));
                  }}
                >
                  <SwitchCamera className="h-4 w-4 mr-1.5" />
                  Switch ({facingMode === "environment" ? "Front" : "Back"})
                </Button>
                <Button
                  type="button"
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={handleCapture}
                  disabled={!!cameraError}
                >
                  <Camera className="h-4 w-4 mr-1.5" />
                  Capture
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Full Image Preview Dialog */}
      <Dialog open={!!previewModal} onOpenChange={(open) => !open && setPreviewModal(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{previewModal?.label}</DialogTitle>
          </DialogHeader>
          {previewModal && (
            <div className="flex justify-center bg-slate-100 rounded-lg p-2 max-h-[70vh] overflow-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewModal.src}
                alt={previewModal.label}
                className="max-h-[65vh] object-contain rounded"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
