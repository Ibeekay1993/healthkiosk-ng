import { supabase } from '@/integrations/supabase/client';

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
}

export const getHealthConsultation = async (
  history: MessageInput[],
  currentVitals: GeminiVitalInput[] = [],
): Promise<ConsultationResponse> => {
  try {
    const { data, error } = await supabase.functions.invoke('gemini', {
      body: { history, currentVitals },
    });

    if (error) throw error;

    return {
      text: data?.text || 'How are you feeling today?',
      isReadyForResolution: Boolean(data?.isReadyForResolution),
      triageSummary: data?.triageSummary,
      recommendedSpecialty: data?.recommendedSpecialty || 'General Physician',
      groundingChunks: Array.isArray(data?.groundingChunks) ? data.groundingChunks : undefined,
    };
  } catch (error) {
    console.error('Gemini Error:', error);
    return {
      text: 'Connection to health service is unstable. Please check your network.',
      isReadyForResolution: false,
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
    if (error) throw error;
    return data?.text || 'Could not analyze the image.';
  } catch (error) {
    console.error('AI Vision Error:', error);
    return 'Error processing image. Please try again.';
  }
};
