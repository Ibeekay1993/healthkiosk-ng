import { supabase } from '@/integrations/supabase/client';
import { extractEdgeFunctionErrorMessage } from '@/lib/supabaseFunctionErrors';

export interface MessageInput {
  role: string;
  content: string;
}

export interface GeminiVitalInput {
  label?: string;
  value?: string | number;
  unit?: string;
}

export interface ConsultationResponse {
  text: string;
  isReadyForResolution: boolean;
  triageSummary?: string;
  recommendedSpecialty?: string;
  groundingChunks?: Array<Record<string, unknown>>;
  error?: boolean;
}

export const getHealthConsultation = async (
  history: MessageInput[],
  currentVitals: GeminiVitalInput[] = [],
): Promise<ConsultationResponse> => {
  try {
    const { data, error } = await supabase.functions.invoke('gemini', {
      body: { history, currentVitals },
    });

    if (error) {
      const serverMessage = await extractEdgeFunctionErrorMessage(
        error,
        'AI triage is temporarily unavailable on the server. Tap "Request doctor" to connect directly.',
      );
      throw new Error(serverMessage);
    }

    if (data?.error) {
      throw new Error(String(data.error));
    }

    return {
      text: data?.text || 'How are you feeling today?',
      isReadyForResolution: Boolean(data?.isReadyForResolution),
      triageSummary: data?.triageSummary,
      recommendedSpecialty: data?.recommendedSpecialty || 'General Physician',
      groundingChunks: Array.isArray(data?.groundingChunks) ? data.groundingChunks : undefined,
    };
  } catch (error) {
    console.error('AI Triage Error:', error);
    const rawMsg = error instanceof Error ? error.message.trim() : '';
    const isLikelyOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const message = isLikelyOffline
      ? 'You appear to be offline. Reconnect and try again.'
      : rawMsg && rawMsg !== 'Failed to fetch'
        ? rawMsg
        : 'AI triage is temporarily unavailable. Tap "Move to doctor" or "Request doctor" to speak with a clinician directly.';
    return {
      text: message,
      isReadyForResolution: false,
      error: true,
    };
  }
};

export const recommendSpecialty = async (symptoms: string): Promise<string> => {
  try {
    const { data, error } = await supabase.functions.invoke('gemini', {
      body: {
        history: [
          {
            role: 'user',
            content: `Analyze these symptoms and return JSON: "${symptoms}". Recommend specialty from: General Physician, Pediatrician, Cardiologist, Dermatologist.`,
          },
        ],
        currentVitals: [],
      },
    });
    if (error) throw error;
    return data?.recommendedSpecialty || 'General Physician';
  } catch (error) {
    console.error('Specialty Recommendation Error:', error);
    return 'General Physician';
  }
};

export const analyzeHealthImage = async (base64Image: string): Promise<string> => {
  try {
    const { data, error } = await supabase.functions.invoke('gemini', {
      body: { mode: 'vision', imageBase64: base64Image },
    });
    if (error) {
      const serverMessage = await extractEdgeFunctionErrorMessage(
        error,
        'Image analysis is temporarily unavailable on the server. Please try again later.',
      );
      throw new Error(serverMessage);
    }
    return data?.text || 'Could not analyze the image.';
  } catch (error) {
    console.error('AI Vision Error:', error);
    return error instanceof Error && error.message
      ? error.message
      : 'Error processing image. Please try again.';
  }
};

export interface AiHandoffSummary {
  summary: string;
  recommendedSpecialty: string;
}

function buildFallbackHandoffSummary(
  transcript: MessageInput[],
  vitals: GeminiVitalInput[] = [],
): AiHandoffSummary {
  const userNotes = transcript
    .filter((m) => m.role === 'user' || m.role === 'patient')
    .map((m) => m.content.trim())
    .filter((t) => t.length > 0 && !/^(hi|hello|hey|good morning|good afternoon|good evening)[!. ]*$/i.test(t));

  const aiNotes = transcript
    .filter((m) => m.role === 'model' || m.role === 'assistant')
    .map((m) => m.content.trim())
    .filter((t) => t.length > 20 && !/connection to health service|having trouble connecting|i'm connecting you/i.test(t));

  const parts: string[] = [];
  if (userNotes.length > 0) {
    parts.push(`Patient reported: ${userNotes.slice(0, 4).join('; ')}.`);
  }
  if (aiNotes.length > 0) {
    parts.push(`Last AI intake note: ${aiNotes[aiNotes.length - 1].slice(0, 240)}`);
  }
  const vitalParts = vitals
    .filter((v) => v.value !== undefined && String(v.value).trim() !== '')
    .map((v) => `${v.label}: ${v.value}${v.unit ? ` ${v.unit}` : ''}`);
  if (vitalParts.length > 0) {
    parts.push(`Vitals: ${vitalParts.join(', ')}.`);
  }

  return {
    summary: parts.join(' ').trim() || 'Patient requested a doctor consultation from AI triage.',
    recommendedSpecialty: 'General Physician',
  };
}

export const summarizeAiTriageForDoctor = async (
  transcript: MessageInput[],
  vitals: GeminiVitalInput[] = [],
): Promise<AiHandoffSummary> => {
  const cleanTranscript = transcript
    .map((m) => ({
      role: m.role === 'user' || m.role === 'patient' ? 'user' : 'assistant',
      content: String(m.content || '').trim(),
    }))
    .filter((m) => m.content.length > 0)
    .slice(-16);

  const fallback = buildFallbackHandoffSummary(cleanTranscript, vitals);
  if (cleanTranscript.length === 0) return fallback;

  try {
    const { data, error } = await supabase.functions.invoke('gemini', {
      body: {
        history: [
          ...cleanTranscript,
          {
            role: 'user',
            content:
              'Clinician handoff task: Summarize the patient symptoms, duration, severity, and key intake findings above for the attending doctor in 2-3 concise clinical sentences inside "triageSummary". Do not greet the patient.',
          },
        ],
        currentVitals: vitals,
      },
    });

    if (error || data?.error) return fallback;

    const summary =
      typeof data?.triageSummary === 'string' && data.triageSummary.trim().length > 12
        ? data.triageSummary.trim()
        : typeof data?.text === 'string' && data.text.trim().length > 20
          ? data.text.trim()
          : fallback.summary;

    return {
      summary,
      recommendedSpecialty:
        typeof data?.recommendedSpecialty === 'string' && data.recommendedSpecialty.trim()
          ? data.recommendedSpecialty.trim()
          : fallback.recommendedSpecialty,
    };
  } catch {
    return fallback;
  }
};
