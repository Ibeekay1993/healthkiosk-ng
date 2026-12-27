import React from 'react';
import { Outlet } from 'react-router-dom';
import AppShell from '@/components/layout/AppShell';

const AdminLayout: React.FC = () => {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
};

export default AdminLayout;
