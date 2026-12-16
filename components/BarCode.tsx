"use client";

import React, { useEffect, useId, useState, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";

type BarcodeScannerProps = {
    onScan: (decodedText: string) => void;
    fps?: number;
    qrboxSize?: number;
    style?: React.CSSProperties;
    openTriggerCount?: number;
};

export default function BarcodeScanner({
    onScan,
    fps = 10,
    qrboxSize = 250,
    style,
    openTriggerCount = 0,
}: BarcodeScannerProps) {
    const readerId = `barcode-reader-${useId().replace(/:/g, "")}`;
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
    const [scannerOpen, setScannerOpen] = useState(false);
    const [cameraError, setCameraError] = useState("");
    const onScanRef = useRef(onScan);
    // Serialize camera start/stop so closing or changing cameras during startup is safe.
    const lifecycleRef = useRef<Promise<void>>(Promise.resolve());

    useEffect(() => {
        onScanRef.current = onScan;
    }, [onScan]);

    useEffect(() => {
        let active = true;
        const loadCameras = async () => {
            try {
                if (!navigator.mediaDevices?.getUserMedia) {
                    throw new Error("Camera unavailable");
                }
                const stream = await navigator.mediaDevices.getUserMedia({ video: true });
                stream.getTracks().forEach((track) => track.stop());
                if (!active) return;
                const mediaDevices = await navigator.mediaDevices.enumerateDevices();
                if (!active) return;
                const cameras = mediaDevices.filter((device) => device.kind === "videoinput");
                setDevices(cameras);
                const rearCamera = cameras.find((device) => /rear|back|environment/i.test(device.label));
                setSelectedDevice(rearCamera?.deviceId || cameras[0]?.deviceId || null);
                if (!cameras.length) setCameraError("No camera found. You can enter the employee code manually.");
            } catch {
                if (active) setCameraError("Camera unavailable. Allow camera access in browser settings, or enter the employee code manually.");
            }
        };
        void loadCameras();
        return () => { active = false; };
    }, []);

    useEffect(() => {
        if (openTriggerCount > 0) setScannerOpen(true);
    }, [openTriggerCount]);

    useEffect(() => {
        if (!scannerOpen || !selectedDevice) return;
        let cancelled = false;
        let scanned = false;
        let scanner: Html5Qrcode | null = null;

        lifecycleRef.current = lifecycleRef.current.then(async () => {
            if (cancelled) return;
            setCameraError("");
            try {
                scanner = new Html5Qrcode(readerId);
                await scanner.start(
                    { deviceId: { exact: selectedDevice } },
                    {
                        fps,
                        qrbox: (width, height) => {
                            const size = Math.min(qrboxSize, Math.floor(width * 0.85), Math.floor(height * 0.85));
                            return { width: size, height: size };
                        },
                    },
                    (decodedText) => {
                        if (cancelled || scanned) return;
                        scanned = true;
                        setScannerOpen(false);
                        onScanRef.current(decodedText);
                    },
                    () => { /* No readable barcode in this frame. */ }
                );
            } catch {
                if (!cancelled) {
                    setCameraError("Unable to start the camera. Try again or enter the employee code manually.");
                    setScannerOpen(false);
                }
            }
        });

        return () => {
            cancelled = true;
            lifecycleRef.current = lifecycleRef.current.then(async () => {
                if (!scanner) return;
                try {
                    if (scanner.isScanning) await scanner.stop();
                    scanner.clear();
                } catch { /* Camera may already be stopped. */ }
            });
        };
    }, [scannerOpen, selectedDevice, fps, qrboxSize, readerId]);

    return (
        <div className="p-2 w-full max-w-md mx-auto">
            {devices.length > 1 && (
                <select
                    aria-label="Scanner camera"
                    value={selectedDevice || ""}
                    onChange={(event) => setSelectedDevice(event.target.value)}
                    className="border p-2 rounded mb-4 w-full"
                >
                    {devices.map((device, index) => (
                        <option key={device.deviceId} value={device.deviceId}>
                            {device.label || `Camera ${index + 1}`}
                        </option>
                    ))}
                </select>
            )}
            <button
                type="button"
                onClick={() => setScannerOpen((open) => !open)}
                disabled={!selectedDevice}
                className="bg-blue-500 text-white py-2 px-4 rounded mb-4 w-full disabled:opacity-50"
            >
                {scannerOpen ? "Close Scanner" : "Open Scanner"}
            </button>
            {cameraError && <p role="alert" className="mb-3 text-sm text-red-600">{cameraError}</p>}
            <div
                id={readerId}
                hidden={!scannerOpen}
                style={{ width: "100%", margin: "0 auto", ...style }}
            />
        </div>
    );
}
