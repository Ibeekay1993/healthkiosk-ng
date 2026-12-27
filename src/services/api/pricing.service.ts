import { supabase } from '@/integrations/supabase/client';
import { safeIlikePattern } from '@/lib/postgrestFilter';

export type TariffItemType = 'all' | 'medicine' | 'procedure';

export interface TariffItem {
  code: string;
  item_type: 'medicine' | 'procedure';
  description: string;
  category: string;
  unit_price: number;
  co_pay_percent: number;
  source: string;
}

export interface SubscriptionPlan {
  id: string;
  slug: string;
  name: string;
  billing_cycle: 'weekly' | 'monthly' | 'yearly';
  price_ngn: number;
  included_consultations: number;
  includes_ai_triage: boolean;
  pharmacy_discount_percent: number;
  lab_discount_percent: number;
  description: string | null;
  sort_order: number;
}

export interface ActiveSubscriptionSummary {
  id: string;
  plan_id: string;
  status: string;
  consultations_remaining: number;
  starts_at: string;
  ends_at: string | null;
  plan_name: string | null;
  billing_cycle: string | null;
}

export interface PatientHmoSummary {
  provider: string | null;
  policyNumber: string | null;
}

// Cast helper for newly added billing/catalog tables until Supabase types are regenerated after migration
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export const PricingService = {
  async listTariffItems(params: {
    itemType: TariffItemType;
    search: string;
    page: number;
    pageSize?: number;
  }): Promise<{ items: TariffItem[]; total: number; unavailable: boolean }> {
    const pageSize = params.pageSize ?? 40;
    const from = Math.max(0, (params.page - 1) * pageSize);
    const to = from + pageSize - 1;

    try {
      let query = db
        .from('tariff_items')
        .select('code, item_type, description, category, unit_price, co_pay_percent, source', {
          count: 'exact',
        })
        .eq('is_active', true);

      if (params.itemType !== 'all') {
        query = query.eq('item_type', params.itemType);
      }

      const trimmed = params.search.trim();
      if (trimmed) {
        const pattern = safeIlikePattern(trimmed);
        query = query.or(
          `description.ilike.${pattern},code.ilike.${pattern},category.ilike.${pattern}`,
        );
      }

      const { data, count, error } = await query
        .order('item_type', { ascending: true })
        .order('description', { ascending: true })
        .range(from, to);

      if (error) {
        return { items: [], total: 0, unavailable: true };
      }

      return {
        items: (data || []).map((row: Record<string, unknown>) => ({
          code: String(row.code || ''),
          item_type: row.item_type === 'medicine' ? 'medicine' : 'procedure',
          description: String(row.description || ''),
          category: String(row.category || 'General'),
          unit_price: Number(row.unit_price || 0),
          co_pay_percent: Number(row.co_pay_percent || 0),
          source: String(row.source || 'nhia_2025'),
        })),
        total: Number(count || 0),
        unavailable: false,
      };
    } catch {
      return { items: [], total: 0, unavailable: true };
    }
  },

  async listSubscriptionPlans(): Promise<{ plans: SubscriptionPlan[]; unavailable: boolean }> {
    try {
      const { data, error } = await db
        .from('subscription_plans')
        .select(
          'id, slug, name, billing_cycle, price_ngn, included_consultations, includes_ai_triage, pharmacy_discount_percent, lab_discount_percent, description, sort_order',
        )
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) return { plans: [], unavailable: true };

      return {
        plans: (data || []).map((row: Record<string, unknown>) => ({
          id: String(row.id),
          slug: String(row.slug),
          name: String(row.name),
          billing_cycle:
            row.billing_cycle === 'weekly' || row.billing_cycle === 'yearly'
              ? row.billing_cycle
              : 'monthly',
          price_ngn: Number(row.price_ngn || 0),
          included_consultations: Number(row.included_consultations || 0),
          includes_ai_triage: Boolean(row.includes_ai_triage),
          pharmacy_discount_percent: Number(row.pharmacy_discount_percent || 0),
          lab_discount_percent: Number(row.lab_discount_percent || 0),
          description: row.description ? String(row.description) : null,
          sort_order: Number(row.sort_order || 0),
        })),
        unavailable: false,
      };
    } catch {
      return { plans: [], unavailable: true };
    }
  },

  async getActiveSubscription(userId: string): Promise<ActiveSubscriptionSummary | null> {
    try {
      const { data, error } = await db
        .from('user_subscriptions')
        .select('id, plan_id, status, consultations_remaining, starts_at, ends_at, subscription_plans(name, billing_cycle)')
        .eq('user_id', userId)
        .eq('status', 'active')
        .order('ends_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) return null;
      const plan = data.subscription_plans as { name?: string | null; billing_cycle?: string | null } | null;

      return {
        id: String(data.id),
        plan_id: String(data.plan_id),
        status: String(data.status),
        consultations_remaining: Number(data.consultations_remaining || 0),
        starts_at: String(data.starts_at),
        ends_at: data.ends_at ? String(data.ends_at) : null,
        plan_name: plan?.name ?? null,
        billing_cycle: plan?.billing_cycle ?? null,
      };
    } catch {
      return null;
    }
  },

  async requestSubscription(params: {
    userId: string;
    planId: string;
    paymentMethod: string;
  }): Promise<void> {
    const { error } = await db.from('user_subscriptions').insert({
      user_id: params.userId,
      plan_id: params.planId,
      status: 'pending',
      payment_method: params.paymentMethod,
      consultations_remaining: 0,
    });
    if (error) throw error;
  },

  async getPatientHmo(userId: string): Promise<PatientHmoSummary> {
    const { data } = await supabase
      .from('patients')
      .select('insurance_provider, insurance_policy_number')
      .eq('user_id', userId)
      .maybeSingle();

    return {
      provider: data?.insurance_provider || null,
      policyNumber: data?.insurance_policy_number || null,
    };
  },
};
