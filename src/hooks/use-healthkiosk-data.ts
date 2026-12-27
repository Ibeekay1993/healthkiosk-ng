import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PatientService } from '@/services/api/patient.service';
import { DoctorService } from '@/services/api/doctor.service';

export function usePatientDashboardData(userId: string | undefined) {
  return useQuery({
    queryKey: ['patientDashboard', userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return null;
      const patientData = await PatientService.getPatientProfile(userId);
      if (!patientData) {
        return { patientId: null, appointments: [], vitals: [], consultationCount: 0, prescriptionCount: 0 };
      }

      const patientId = patientData.id;
      const dashboard = await PatientService.getDashboardData(patientId);

      return {
        patientId,
        ...dashboard,
      };
    },
  });
}

export function useDoctorDashboardData(userId: string | undefined) {
  return useQuery({
    queryKey: ['doctorDashboard', userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return null;
      const doctorData = await DoctorService.getDoctorProfile(userId);
      const doctorId = doctorData?.id || null;
      const verified = doctorData?.verified || false;

      const dashboard = await DoctorService.getDashboardData(userId, doctorId, verified);

      return {
        doctorId,
        verified,
        ...dashboard,
      };
    },
  });
}

export function useAdminOverviewData() {
  return useQuery({
    queryKey: ['adminOverview'],
    queryFn: async () => {
      const [
        profilesRes,
        pendingCountRes,
        pendingRes,
        kioskRes,
        revenueRes,
        patientCountRes,
        doctorCountRes,
        partnerCountRes,
        riderCountRes,
      ] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending')
          .eq('onboarding_completed', true)
          .not('role', 'eq', 'Patient'),
        supabase
          .from('profiles')
          .select('id, full_name, email, role, created_at')
          .eq('status', 'pending')
          .eq('onboarding_completed', true)
          .not('role', 'eq', 'Patient')
          .order('created_at', { ascending: false })
          .limit(5),
        supabase.from('kiosk_partners').select('id', { count: 'exact', head: true }),
        supabase
          .from('transactions')
          .select('amount')
          .order('created_at', { ascending: false })
          .limit(500),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'Patient'),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'Doctor'),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).in('role', ['Pharmacy Partner', 'Laboratory Partner']),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'Delivery Rider'),
      ]);

      const totalRevenue = revenueRes.data?.reduce((acc, item) => acc + Number(item.amount || 0), 0) || 0;
      const recentPending = pendingRes.data || [];

      return {
        stats: {
          revenue: totalRevenue,
          users: profilesRes.count || 0,
          sites: kioskRes.count || 0,
          pendingApprovals: pendingCountRes.count ?? recentPending.length,
        },
        growth: {
          patients: patientCountRes.count || 0,
          doctors: doctorCountRes.count || 0,
          pharmacies: partnerCountRes.count || 0,
          riders: riderCountRes.count || 0,
        },
        recentPending,
      };
    },
  });
}

export function usePharmacyDashboardData(userId: string | undefined) {
  return useQuery({
    queryKey: ['pharmacyDashboard', userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return null;

      const { data: vendorData } = await supabase
        .from('vendors')
        .select('id, verified, pharmacy_name, location')
        .eq('user_id', userId)
        .maybeSingle();

      const vendorId = vendorData?.id || null;
      const verified = vendorData?.verified || false;

      const [ordersRes, dispensedCountRes, walletRes, txRes] = await Promise.all([
        vendorId
          ? supabase
              .from('orders')
              .select('id, status, total_amount, delivery_type, delivery_address, created_at, prescriptions(id, medication_list, notes, doctors(full_name)), patients(id, full_name, phone, address)')
              .eq('vendor_id', vendorId)
              .in('status', ['pending', 'confirmed'])
              .order('created_at', { ascending: false })
              .limit(50)
          : Promise.resolve({ data: [] }),

        vendorId
          ? supabase
              .from('orders')
              .select('id', { count: 'exact', head: true })
              .eq('vendor_id', vendorId)
              .in('status', ['ready_for_delivery', 'in_transit', 'delivered', 'picked_up'])
          : Promise.resolve({ count: 0 }),

        supabase
          .from('wallets')
          .select('balance')
          .eq('user_id', userId)
          .maybeSingle(),

        supabase
          .from('transactions')
          .select('id, amount, type, source, status, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(8),
      ]);

      return {
        vendorId,
        verified,
        pharmacyName: vendorData?.pharmacy_name || null,
        pendingOrders: ordersRes.data || [],
        dispensedCount: dispensedCountRes.count || 0,
        balance: Number(walletRes.data?.balance || 0),
        transactions: txRes.data || [],
      };
    },
  });
}

export function useLabDashboardData(userId: string | undefined) {
  return useQuery({
    queryKey: ['labDashboard', userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return null;

      const { data: vendorData } = await supabase
        .from('vendors')
        .select('id, verified, pharmacy_name, location')
        .eq('user_id', userId)
        .maybeSingle();

      const vendorId = vendorData?.id || null;
      const verified = vendorData?.verified || false;

      const [pendingLabsRes, completedLabsRes, walletRes, txRes] = await Promise.all([
        vendorId
          ? supabase
              .from('lab_requests')
              .select('id, patient_id, status, test_items, fulfillment_mode, notes, created_at, patients(id, full_name, phone, gender, blood_group), doctors(full_name)')
              .eq('vendor_id', vendorId)
              .in('status', ['pending', 'assigned', 'sample_collected', 'processing', 'in_progress'])
              .order('created_at', { ascending: false })
              .limit(25)
          : Promise.resolve({ data: [] }),

        vendorId
          ? supabase
              .from('lab_requests')
              .select('id', { count: 'exact', head: true })
              .eq('vendor_id', vendorId)
              .eq('status', 'completed')
          : Promise.resolve({ count: 0 }),

        supabase.from('wallets').select('balance').eq('user_id', userId).maybeSingle(),
        supabase.from('transactions').select('id, amount, type, source, status, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(8),
      ]);

      return {
        vendorId,
        verified,
        labName: vendorData?.pharmacy_name || null,
        location: vendorData?.location || null,
        requests: pendingLabsRes.data || [],
        completedCount: completedLabsRes.count || 0,
        balance: Number(walletRes.data?.balance || 0),
        transactions: txRes.data || [],
      };
    },
  });
}

export function useKioskDashboardData(userId: string | undefined) {
  return useQuery({
    queryKey: ['kioskDashboard', userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return null;

      const [kioskRes, walletRes, txRes, vitalsCountRes, recentVitalsRes, directoryRes] = await Promise.all([
        supabase
          .from('kiosk_partners')
          .select('id, business_name, owner_name, location, phone, verified')
          .eq('user_id', userId)
          .maybeSingle(),
        supabase.from('wallets').select('balance').eq('user_id', userId).maybeSingle(),
        supabase.from('transactions').select('id, amount, type, source, status, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(8),
        supabase.from('vitals').select('id', { count: 'exact', head: true }).eq('recorded_by', userId),
        supabase
          .from('vitals')
          .select('id, patient_id, blood_pressure, temperature, spo2, created_at, patients(id, full_name)')
          .eq('recorded_by', userId)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase.from('kiosk_partners').select('id, business_name, location, verified').order('created_at', { ascending: false }).limit(6),
      ]);

      return {
        kiosk: kioskRes.data || null,
        verified: Boolean(kioskRes.data?.verified),
        balance: Number(walletRes.data?.balance || 0),
        transactions: txRes.data || [],
        vitalsRecordedCount: vitalsCountRes.count || 0,
        recentVitals: recentVitalsRes.data || [],
        stations: directoryRes.data || [],
      };
    },
  });
}
