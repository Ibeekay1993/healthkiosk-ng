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
