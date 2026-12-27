// Re-export everything from the main service file for backward compatibility
export { getHealthConsultation, analyzeHealthImage, recommendSpecialty } from '@/services/geminiService';
export type { ConsultationResponse } from '@/services/geminiService';

// Simple message type for the gemini service (different from the full Message in types.ts)
export interface Message {
  role: 'user' | 'assistant' | 'system' | 'model';
  content: string;
  id?: string;
  timestamp?: Date;
  senderName?: string;
}
