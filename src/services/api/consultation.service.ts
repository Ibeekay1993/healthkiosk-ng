import { supabase } from '@/integrations/supabase/client';
import type { PaymentRailId } from '@/lib/paymentRails';

export interface ConsultationMessage {
  id: string;
  text: string;
  sender: 'patient' | 'doctor' | 'ai';
  timestamp: Date;
}

export type ConsultationStage =
  | 'ai-triage'
  | 'doctor-assigned'
  | 'live-chat'
  | 'consultation-ended';

export type ConsultationStatus =
  | 'pending'
  | 'awaiting_doctor'
  | 'in_progress'
  | 'awaiting_patient_confirmation'
  | 'completed'
  | 'cancelled';

export interface AiTranscriptEntry {
  role: 'user' | 'model';
  content: string;
}

export interface LoadedConsultation {
  id: string;
  patientId?: string;
  consultationFee?: number | null;
  status: ConsultationStatus;
  paymentMethod?: PaymentRailId;
  patientName?: string;
  doctorInfo: { name: string; specialty: string } | null;
  stage: ConsultationStage;
  messages: ConsultationMessage[];
  aiSummary: string | null;
  aiRecommendedSpecialty: string | null;
  aiSeverity: string | null;
  aiTranscript: AiTranscriptEntry[];
  clinicalNotes: string | null;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function mapStatusToStage(
  status: ConsultationStatus,
  isDoctorUser: boolean,
): ConsultationStage {
  if (status === 'in_progress') return 'live-chat';
  if (status === 'awaiting_doctor') return 'doctor-assigned';
  if (status === 'awaiting_patient_confirmation' || status === 'completed') {
    return 'consultation-ended';
  }
  return isDoctorUser ? 'live-chat' : 'ai-triage';
}

export const ConsultationService = {
  async loadById(
    cid: string,
    isDoctorUser: boolean,
  ): Promise<LoadedConsultation | null> {
    const { data: existing, error } = await supabase
      .from('consultations')
      .select('*, patients(full_name), doctors(full_name, specialization)')
      .eq('id', cid)
      .maybeSingle();

    if (error || !existing) return null;

    const c = existing as unknown as {
      id: string;
      patient_id: string | null;
      consultation_fee: number | null;
      status: string | null;
      symptoms: string | null;
      diagnosis?: string | null;
      payment_method: string | null;
      chat_transcript?: unknown;
      severity?: string | null;
      ai_triage_result?: {
        summary?: string | null;
        recommendedSpecialty?: string | null;
        severity?: string | null;
      } | null;
      patients?: { full_name?: string | null } | null;
      doctors?: { full_name?: string | null; specialization?: string | null } | null;
    };

    const status = (c.status as ConsultationStatus) || 'pending';
    const stage = mapStatusToStage(status, isDoctorUser);

    const { data: historyRows } = await supabase
      .from('chat_messages')
      .select('id, message, sender_type, created_at')
      .eq('consultation_id', c.id)
      .order('created_at', { ascending: true })
      .limit(100);

    const rawTranscript: AiTranscriptEntry[] = Array.isArray(c.chat_transcript)
      ? (c.chat_transcript as Array<{ role?: string; content?: string }>)
          .filter((item) => typeof item?.content === 'string' && item.content.trim().length > 0)
          .map((item) => ({
            role: item.role === 'user' || item.role === 'patient' ? 'user' : 'model',
            content: String(item.content),
          }))
      : [];

    const aiRows: AiTranscriptEntry[] = (historyRows || [])
      .filter((row) => row.sender_type === 'ai' || row.sender_type === 'assistant')
      .map((row) => ({ role: 'model' as const, content: row.message }));

    const isDoctorOrQueued =
      isDoctorUser || status === 'awaiting_doctor' || status === 'in_progress' || status === 'completed';

    const messages: ConsultationMessage[] = (historyRows || [])
      .filter((row) =>
        isDoctorOrQueued
          ? row.sender_type === 'doctor' || row.sender_type === 'patient'
          : true,
      )
      .map((row) => ({
        id: row.id,
        text: row.message,
        sender:
          row.sender_type === 'doctor' || row.sender_type === 'patient'
            ? row.sender_type
            : 'ai',
        timestamp: row.created_at ? new Date(row.created_at) : new Date(),
      }));

    const aiTranscript: AiTranscriptEntry[] =
      rawTranscript.length > 0
        ? rawTranscript
        : isDoctorOrQueued && aiRows.length > 0
          ? (historyRows || []).map((row) => ({
              role: row.sender_type === 'patient' ? 'user' : 'model',
              content: row.message,
            }))
          : [];

    const rawSummary = typeof c.ai_triage_result?.summary === 'string'
      ? c.ai_triage_result.summary.trim()
      : '';
    const lastAiEntry = [...aiTranscript]
      .reverse()
      .find(
        (entry) =>
          entry.role === 'model' &&
          entry.content.trim().length > 20 &&
          !/connection to health service|having trouble connecting|i'm connecting you/i.test(
            entry.content,
          ),
      );
    const aiSummary =
      rawSummary ||
      (lastAiEntry ? lastAiEntry.content.trim() : null) ||
      c.symptoms ||
      null;

    return {
      id: c.id,
      patientId: c.patient_id || undefined,
      consultationFee: c.consultation_fee,
      status,
      paymentMethod: (c.payment_method as PaymentRailId) || undefined,
      patientName: c.patients?.full_name || undefined,
      doctorInfo: c.doctors?.full_name
        ? {
            name: c.doctors.full_name,
            specialty: c.doctors.specialization || 'General Physician',
          }
        : null,
      stage,
      messages,
      aiSummary,
      aiRecommendedSpecialty: c.ai_triage_result?.recommendedSpecialty || null,
      aiSeverity: c.ai_triage_result?.severity || c.severity || null,
      aiTranscript,
      clinicalNotes: typeof c.diagnosis === 'string' ? c.diagnosis : null,
    };
  },

  async saveClinicalNotes(consultationId: string, notes: string): Promise<void> {
    const { error } = await supabase
      .from('consultations')
      .update({ diagnosis: notes })
      .eq('id', consultationId);
    if (error) throw error;
  },

  async findDoctorActiveConsultationId(userId: string): Promise<string | null> {
    const { data: docRow } = await supabase
      .from('doctors')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (!docRow?.id) return null;

    const { data: activeConsult } = await supabase
      .from('consultations')
      .select('id')
      .eq('doctor_id', docRow.id)
      .eq('status', 'in_progress')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return activeConsult?.id || null;
  },

  async resolveOrCreatePatientId(
    userId: string,
    fallbackName: string,
  ): Promise<string | null> {
    const { data: existing } = await supabase
      .from('patients')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (existing?.id) return existing.id;

    const { data: created } = await supabase
      .from('patients')
      .insert({ user_id: userId, full_name: fallbackName })
      .select('id')
      .maybeSingle();

    return created?.id || null;
  },

  async findOpenPatientConsultationId(
    patientId: string,
    includePending = true,
  ): Promise<string | null> {
    const statuses: ConsultationStatus[] = includePending
      ? ['in_progress', 'awaiting_doctor', 'awaiting_patient_confirmation', 'pending']
      : ['in_progress', 'awaiting_doctor', 'awaiting_patient_confirmation'];

    const { data } = await supabase
      .from('consultations')
      .select('id, status, created_at')
      .eq('patient_id', patientId)
      .in('status', statuses)
      .order('created_at', { ascending: false })
      .limit(10);

    const rows = (data || []) as Array<{ id: string; status: string }>;
    if (rows.length === 0) return null;

    // Prefer an active doctor-linked ticket over an un-escalated AI triage draft
    for (const preferred of [
      'in_progress',
      'awaiting_doctor',
      'awaiting_patient_confirmation',
      'pending',
    ]) {
      const match = rows.find((r) => r.status === preferred);
      if (match) return match.id;
    }
    return rows[0].id;
  },

  async createPendingConsultation(params: {
    patientId: string;
    symptoms: string | null;
    paymentMethod: PaymentRailId;
  }): Promise<{ id: string; status: ConsultationStatus } | null> {
    // Enforce single open consultation ticket per patient until closed/completed
    const { data: existingRows } = await supabase
      .from('consultations')
      .select('id, status, symptoms')
      .eq('patient_id', params.patientId)
      .in('status', ['in_progress', 'awaiting_doctor', 'awaiting_patient_confirmation', 'pending'])
      .order('created_at', { ascending: false })
      .limit(5);

    if (existingRows && existingRows.length > 0) {
      const existing =
        existingRows.find((r) => r.status === 'in_progress') ||
        existingRows.find((r) => r.status === 'awaiting_doctor') ||
        existingRows.find((r) => r.status === 'awaiting_patient_confirmation') ||
        existingRows[0];

      // Update symptoms only if this is still a draft and new symptoms were supplied
      if (existing.status === 'pending' && params.symptoms && !existing.symptoms) {
        await supabase
          .from('consultations')
          .update({ symptoms: params.symptoms })
          .eq('id', existing.id);
      }

      return {
        id: existing.id,
        status: (existing.status as ConsultationStatus) || 'pending',
      };
    }

    const { data, error } = await supabase
      .from('consultations')
      .insert({
        status: 'pending',
        patient_id: params.patientId,
        symptoms: params.symptoms,
        payment_method: params.paymentMethod,
        payment_status: 'held',
      })
      .select('id, status')
      .maybeSingle();

    if (error || !data) return null;
    return {
      id: data.id,
      status: (data.status as ConsultationStatus) || 'pending',
    };
  },

  async saveMessage(
    consultationId: string,
    senderId: string,
    senderType: 'patient' | 'doctor' | 'ai',
    message: string,
  ): Promise<string | null> {
    const { data } = await supabase
      .from('chat_messages')
      .insert({
        consultation_id: consultationId,
        sender_id: senderId,
        sender_type: senderType,
        message,
      })
      .select('id')
      .maybeSingle();
    return data?.id || null;
  },

  async saveAiTriageSummary(params: {
    consultationId: string;
    summary: string;
    recommendedSpecialty: string;
    severity?: string | null;
  }): Promise<void> {
    await supabase
      .from('consultations')
      .update({
        ai_triage_result: {
          summary: params.summary,
          recommendedSpecialty: params.recommendedSpecialty,
          ...(params.severity ? { severity: params.severity } : {}),
        },
      })
      .eq('id', params.consultationId);
  },

  async handoffToDoctor(params: {
    consultationId: string;
    symptoms: string;
    aiSummary?: string;
    specialty: string;
    severity: string;
    paymentMethod: PaymentRailId;
  }): Promise<{ doctorAssigned: boolean; doctorName?: string; specialty?: string }> {
    await supabase
      .from('consultations')
      .update({
        symptoms: params.symptoms,
        ai_triage_result: {
          summary: params.aiSummary || params.symptoms,
          recommendedSpecialty: params.specialty,
          severity: params.severity,
        },
        status: 'awaiting_doctor',
        payment_method: params.paymentMethod,
        payment_status: 'held',
      })
      .eq('id', params.consultationId);

    const { data, error } = await supabase.functions.invoke('ai-doctor-handoff', {
      body: {
        consultationId: params.consultationId,
        symptoms: params.symptoms,
        severity: params.severity,
        recommendedSpecialty: params.specialty,
      },
    });

    if (!error && data?.doctorAssigned) {
      return {
        doctorAssigned: true,
        doctorName: data.doctorName,
        specialty: data.specialty || params.specialty,
      };
    }

    return { doctorAssigned: false };
  },

  async markCompleteByDoctor(consultationId: string): Promise<void> {
    const { error } = await supabase.rpc('complete_consultation', {
      consultation_id_arg: consultationId,
    });
    if (error) throw error;
  },

  async releasePaymentEscrow(
    consultationId: string,
    paymentMethod: PaymentRailId,
  ): Promise<void> {
    const { error } = await supabase.rpc('release_consultation_payment', {
      consultation_id_arg: consultationId,
      payment_method_arg: paymentMethod,
    });
    if (error) throw error;
  },
};
