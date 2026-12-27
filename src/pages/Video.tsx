import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  ShieldCheck,
  Stethoscope,
  User,
  Video as VideoIcon,
  VideoOff,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { StatusBadge } from '@/components/clinical/StatusBadge';

interface VideoLocationState {
  consultationId?: string;
  doctorName?: string;
  specialty?: string;
}

const Video = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, userRole } = useAuth();
  const routeState = (location.state as VideoLocationState | null) ?? null;

  const consultationId = routeState?.consultationId;
  const doctorName = routeState?.doctorName || 'Attending Clinician';
  const specialty = routeState?.specialty || 'General Practice';

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Array<{ id: string; text: string; createdAt: string }>>([]);

  useEffect(() => {
    let mounted = true;
    const startMedia = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setMediaError('Camera and microphone preview unavailable in this browser.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch {
        if (mounted) {
          setMediaError('Camera or microphone permission blocked. Enable access to preview video.');
        }
      }
    };

    void startMedia();

    return () => {
      mounted = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!consultationId || consultationId.startsWith('local-')) return;
    let active = true;
    supabase
      .from('chat_messages')
      .select('id, message, created_at')
      .eq('consultation_id', consultationId)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (!active || !data) return;
        setNotes(
          data.map((m) => ({
            id: m.id,
            text: m.message,
            createdAt: m.created_at
              ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : '',
          })),
        );
      });
    return () => {
      active = false;
    };
  }, [consultationId]);

  const toggleMic = () => {
    const next = !isMuted;
    setIsMuted(next);
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
  };

  const toggleVideo = () => {
    const next = !isVideoOn;
    setIsVideoOn(next);
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = next;
    });
  };

  const returnToConsultation = () => {
    navigate('/consultation', {
      state: consultationId ? { consultationId } : undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <StatusBadge tone="active" label="Encrypted video consultation" />
          {consultationId && (
            <span className="font-mono text-xs text-muted-foreground">
              #CS-{consultationId.slice(0, 6).toUpperCase()}
            </span>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={returnToConsultation}>
          Return to chat
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:h-[68vh]">
        <Card className="relative flex items-center justify-center overflow-hidden rounded-xl border border-border bg-slate-950 text-white lg:col-span-2 min-h-[340px]">
          <div className="p-6 text-center space-y-2">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl border border-white/15 bg-white/10">
              <Stethoscope size={28} strokeWidth={1.5} />
            </div>
            <p className="text-lg font-medium">
              {userRole === 'Doctor'
                ? 'Patient video feed'
                : `Dr. ${doctorName.replace(/^Dr\.\s*/i, '')}`}
            </p>
            <p className="text-xs text-slate-300">{specialty}</p>
            <p className="flex items-center justify-center gap-1.5 pt-2 text-xs text-slate-400">
              <ShieldCheck size={13} />
              {mediaError || 'Camera and microphone ready. Waiting for remote participant.'}
            </p>
          </div>

          <div className="absolute bottom-4 right-4 flex h-28 w-40 items-center justify-center overflow-hidden rounded-lg border border-white/25 bg-slate-900">
            {isVideoOn && !mediaError ? (
              <video ref={localVideoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
            ) : (
              <div className="text-center text-slate-400">
                <User size={20} className="mx-auto mb-1" />
                <span className="text-xs">{user?.email?.split('@')[0] || 'You'}</span>
              </div>
            )}
          </div>
        </Card>

        <Card className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-medium text-foreground">Session messages</h2>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
            {notes.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Messages shared during this consultation appear here.
              </p>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="rounded-lg border border-border bg-muted/20 p-3 text-xs">
                  {n.createdAt && <p className="font-mono text-[11px] text-muted-foreground mb-1">{n.createdAt}</p>}
                  <p className="text-foreground">{n.text}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="flex justify-center pt-1">
        <div className="inline-flex items-center gap-3 rounded-xl border border-border bg-white px-5 py-2.5 shadow-sm">
          <Button
            size="icon"
            aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            variant={isMuted ? 'destructive' : 'outline'}
            className="h-10 w-10 rounded-lg"
            onClick={toggleMic}
          >
            {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
          </Button>
          <Button
            size="icon"
            aria-label={isVideoOn ? 'Turn off camera' : 'Turn on camera'}
            variant={!isVideoOn ? 'destructive' : 'outline'}
            className="h-10 w-10 rounded-lg"
            onClick={toggleVideo}
          >
            {isVideoOn ? <VideoIcon size={18} /> : <VideoOff size={18} />}
          </Button>
          <Button
            size="icon"
            aria-label="End call"
            variant="destructive"
            className="h-10 w-12 rounded-lg"
            onClick={returnToConsultation}
          >
            <PhoneOff size={18} />
          </Button>
          <Button
            size="icon"
            aria-label="Return to chat"
            variant="outline"
            className="h-10 w-10 rounded-lg"
            onClick={returnToConsultation}
          >
            <MessageSquare size={18} />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Video;
