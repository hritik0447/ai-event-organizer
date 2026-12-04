"use client";

import { useState, useEffect, useRef } from "react";
import { QrCode, Loader2, CheckCircle, XCircle, Keyboard } from "lucide-react";
import { useConvexMutation, getErrorMessage } from "@/hooks/use-convex-query";
import { api } from "@/convex/_generated/api";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// Ignore the same code for this long after scanning it (the camera keeps
// seeing the QR while the person is still holding their phone up).
const SAME_CODE_COOLDOWN_MS = 4000;

export default function QRScannerModal({ isOpen, onClose, eventId }) {
  const [scannerReady, setScannerReady] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [manualCode, setManualCode] = useState("");
  const [lastResult, setLastResult] = useState(null); // { success, message }
  const [checkedInCount, setCheckedInCount] = useState(0);

  const busyRef = useRef(false);
  const lastScanRef = useRef({ code: null, at: 0 });

  const { mutate: checkInAttendee, isLoading } = useConvexMutation(
    api.registrations.checkInAttendee
  );

  // Keep the latest handler in a ref so the scanner (created once) always
  // calls the current version.
  const handleCheckInRef = useRef(null);
  handleCheckInRef.current = async (rawCode) => {
    const qrCode = rawCode.trim();
    if (!qrCode || busyRef.current) return;

    busyRef.current = true;
    try {
      const result = await checkInAttendee({ qrCode, eventId });
      setLastResult({ success: result.success, message: result.message });
      if (result.success) {
        setCheckedInCount((c) => c + 1);
        toast.success(`✅ ${result.message}`);
        navigator.vibrate?.(100);
      } else {
        toast.error(result.message || "Check-in failed");
        navigator.vibrate?.([80, 60, 80]);
      }
    } catch (error) {
      const message = getErrorMessage(error, "Invalid ticket");
      setLastResult({ success: false, message });
      toast.error(message);
    } finally {
      busyRef.current = false;
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    let scanner = null;
    let cancelled = false;

    const initScanner = async () => {
      try {
        const { Html5QrcodeScanner } = await import("html5-qrcode");
        if (cancelled) return;

        scanner = new Html5QrcodeScanner(
          "qr-reader",
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0,
            showTorchButtonIfSupported: true,
            videoConstraints: { facingMode: "environment" },
          },
          false
        );

        // Scanner stays open so organizers can check people in one after
        // another (before, it closed after every single scan).
        const onScanSuccess = (decodedText) => {
          const now = Date.now();
          const last = lastScanRef.current;
          if (last.code === decodedText && now - last.at < SAME_CODE_COOLDOWN_MS) {
            return;
          }
          lastScanRef.current = { code: decodedText, at: now };
          handleCheckInRef.current?.(decodedText);
        };

        scanner.render(onScanSuccess, () => {});
        setScannerReady(true);
        setCameraError(null);
      } catch (error) {
        console.error("Failed to initialize scanner:", error);
        if (!cancelled) {
          setCameraError(
            "Couldn't start the camera. Allow camera access, or enter the ticket ID below."
          );
        }
      }
    };

    initScanner();

    return () => {
      cancelled = true;
      if (scanner) scanner.clear().catch(() => {});
      setScannerReady(false);
    };
  }, [isOpen]);

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    await handleCheckInRef.current(manualCode);
    setManualCode("");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-purple-500" />
            Check-In Attendees
          </DialogTitle>
          <DialogDescription>
            Scan tickets one after another, or type a ticket ID.
            {checkedInCount > 0 && ` ${checkedInCount} checked in this session.`}
          </DialogDescription>
        </DialogHeader>

        {cameraError ? (
          <div className="text-red-500 text-sm">{cameraError}</div>
        ) : (
          <>
            <div id="qr-reader" className="w-full" style={{ minHeight: "300px" }} />
            {!scannerReady && (
              <div className="flex items-center justify-center py-2">
                <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
                <span className="ml-2 text-sm text-muted-foreground">
                  Starting camera...
                </span>
              </div>
            )}
          </>
        )}

        {lastResult && (
          <div
            className={`flex items-center gap-2 rounded-lg p-3 text-sm ${
              lastResult.success
                ? "bg-green-500/15 text-green-400"
                : "bg-red-500/15 text-red-400"
            }`}
          >
            {lastResult.success ? (
              <CheckCircle className="w-5 h-5 shrink-0" />
            ) : (
              <XCircle className="w-5 h-5 shrink-0" />
            )}
            <span>{lastResult.message}</span>
          </div>
        )}

        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label className="text-sm text-muted-foreground flex items-center gap-2">
            <Keyboard className="w-4 h-4" />
            Manual entry
          </label>
          <div className="flex gap-2">
            <Input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="EVT-..."
              className="font-mono"
              autoCapitalize="characters"
            />
            <Button type="submit" disabled={isLoading || !manualCode.trim()}>
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Check in"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
