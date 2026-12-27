import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, RefreshCcw, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppSpinner } from '@/components/ui/AppSpinner';
import { Card, CardContent } from '@/components/ui/card';
import { analyzeHealthImage } from '@/services/geminiService';
import { PageHeader } from '@/components/clinical/PageHeader';
import { StatusBadge } from '@/components/clinical/StatusBadge';

interface AIVisionScanProps {
  onBack?: () => void;
}

const AIVisionScan: React.FC<AIVisionScanProps> = ({ onBack }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    try {
      stopCamera();
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setCameraError(null);
    } catch {
      setCameraError('Unable to access camera. Check device camera permissions.');
    }
  }, [stopCamera]);

  useEffect(() => {
    void startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const captureAndAnalyze = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    setIsAnalyzing(true);
    setResult(null);
    stopCamera();

    const context = canvasRef.current.getContext('2d');
    if (!context) {
      setIsAnalyzing(false);
      return;
    }

    canvasRef.current.width = videoRef.current.videoWidth;
    canvasRef.current.height = videoRef.current.videoHeight;
    context.drawImage(videoRef.current, 0, 0, videoRef.current.videoWidth, videoRef.current.videoHeight);

    const base64Image = canvasRef.current.toDataURL('image/jpeg', 0.8).split(',')[1];

    try {
      const analysis = await analyzeHealthImage(base64Image);
      setResult(analysis);
    } catch {
      setResult('Unable to analyze image. Ensure you are connected and try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    void startCamera();
  };

  const handleBack = onBack || (() => window.history.back());

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Clinical document & vision capture"
        description="Photograph lab slips, prescriptions, or visible symptoms to summarize before consulting a doctor."
        actions={
          <Button variant="outline" size="sm" onClick={handleBack}>
            <ArrowLeft size={15} strokeWidth={1.6} className="mr-1.5" />
            Back
          </Button>
        }
      />

      {!result ? (
        <Card className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-border bg-slate-950 shadow-xs md:aspect-video">
          {cameraError ? (
            <div className="p-8 text-center text-white">
              <X size={32} strokeWidth={1.6} className="mx-auto mb-3 text-red-400" />
              <p className="text-sm font-medium">{cameraError}</p>
            </div>
          ) : (
            <>
              <video ref={videoRef} autoPlay playsInline className="h-full w-full object-cover opacity-90" />
              <div className="pointer-events-none absolute inset-6 rounded-lg border border-white/40" />
              <div className="absolute bottom-6 left-0 right-0 flex flex-col items-center gap-3">
                <div className="flex items-center gap-2 rounded-md border border-white/20 bg-slate-950/75 px-3 py-1.5 text-xs text-white">
                  <ShieldCheck size={14} strokeWidth={1.6} />
                  <span>Encrypted TLS upload</span>
                </div>
                <Button
                  type="button"
                  onClick={() => void captureAndAnalyze()}
                  disabled={isAnalyzing}
                  size="lg"
                  className="h-11 rounded-lg px-6"
                >
                  {isAnalyzing ? (
                    <>
                      <AppSpinner className="mr-2" />
                      Analyzing image
                    </>
                  ) : (
                    <>
                      <Camera className="mr-2 h-4 w-4" strokeWidth={1.6} />
                      Capture and analyze
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </Card>
      ) : (
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardContent className="space-y-5 p-6">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <StatusBadge tone="active" label="Summary ready" />
              <Button variant="outline" size="sm" onClick={handleReset}>
                <RefreshCcw size={14} strokeWidth={1.6} className="mr-1.5" />
                Capture another
              </Button>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {result}
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Automated image notes support doctor review and do not replace clinical diagnosis.
      </p>
    </div>
  );
};

export default AIVisionScan;
