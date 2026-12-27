// This file is no longer needed - all dashboards route directly via App.tsx
// Kept as a redirect fallback

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Dashboard: React.FC = () => {
  const { user, profile } = useAuth();

  if (!user || !profile) return null;

  const role = profile.role || user.user_metadata?.role || 'Patient';
  
  const getDashboardPath = (r: string): string => {
    switch (r) {
      case 'Admin': case 'admin': return '/dashboards/admin';
      case 'Doctor': case 'doctor': return '/dashboards/doctor';
      case 'Pharmacy Partner': case 'vendor': return '/dashboards/pharmacy';
      case 'Laboratory Partner': return '/dashboards/lab';
      case 'Health Kiosk Partner': case 'kiosk_partner': return '/dashboards/kiosk';
      case 'Delivery Rider': case 'delivery_rider': return '/dashboards/rider';
      case 'Patient': case 'patient': default: return '/dashboards/patient';
    }
  };

  return <Navigate to={getDashboardPath(role)} replace />;
};

export default Dashboard;
