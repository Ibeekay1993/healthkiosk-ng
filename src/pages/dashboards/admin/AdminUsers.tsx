import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
} from '@tanstack/react-table';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AlertCircle, Loader2, MoreHorizontal, Search, ShieldCheck, ShieldOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Card } from '@/components/ui/card';
import { AdminService, type ManagedUserProfile } from '@/services/api/admin.service';
import { PageHeader } from '@/components/clinical/PageHeader';
import { StatusBadge } from '@/components/clinical/StatusBadge';

const AdminUsers: React.FC = () => {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState<ManagedUserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await AdminService.fetchDirectoryUsers(currentAdmin?.id);
      setUsers(list);
    } catch {
      setError('Failed to fetch users. Check RLS policies.');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [currentAdmin?.id]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const handleStatusUpdate = useCallback(
    async (userId: string, newStatus: string) => {
      try {
        await AdminService.updateProfileStatus(userId, newStatus);
        toast({ title: 'Updated', description: `User status set to ${newStatus}.` });
        await fetchUsers();
      } catch (err: unknown) {
        toast({
          title: 'Error',
          description: err instanceof Error ? err.message : 'Unable to update user status.',
          variant: 'destructive',
        });
      }
    },
    [fetchUsers, toast],
  );

  return <UserDataTable data={users} loading={loading} error={error} onStatusUpdate={handleStatusUpdate} />;
};

interface DataTableProps {
  data: ManagedUserProfile[];
  loading: boolean;
  error: string | null;
  onStatusUpdate: (userId: string, newStatus: string) => void;
}

const UserDataTable: React.FC<DataTableProps> = ({ data, loading, error, onStatusUpdate }) => {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  const renderStatus = (u: ManagedUserProfile) => {
    if (!u.onboarding_completed) {
      return <StatusBadge tone="neutral" label="Onboarding" />;
    }
    if (u.role === 'Patient' || u.status === 'approved') {
      return <StatusBadge tone="active" label={u.role === 'Patient' ? 'Active' : 'Approved'} />;
    }
    if (u.status === 'rejected') {
      return <StatusBadge tone="danger" label="Rejected" />;
    }
    return <StatusBadge tone="pending" label={u.status || 'Pending'} />;
  };

  const columns: ColumnDef<ManagedUserProfile>[] = useMemo(
    () => [
      {
        accessorKey: 'full_name',
        header: 'Member',
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-medium text-foreground">
              {(row.original.full_name || '?').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{row.original.full_name || 'Unknown'}</p>
              <p className="truncate text-xs text-muted-foreground">{row.original.email}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'role',
        header: 'Role',
        cell: ({ row }) => <StatusBadge tone="neutral" label={row.original.role} />,
        filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => renderStatus(row.original),
      },
      {
        accessorKey: 'created_at',
        header: 'Joined',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {new Date(row.original.created_at).toLocaleDateString()}
          </span>
        ),
      },
      {
        id: 'actions',
        cell: ({ row }) => {
          const u = row.original;
          if (u.role === 'Patient' || u.role === 'Admin') return null;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0" aria-label="Account actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {u.status !== 'approved' && (
                  <DropdownMenuItem onClick={() => onStatusUpdate(u.id, 'approved')}>
                    <ShieldCheck size={14} className="mr-2" /> Approve
                  </DropdownMenuItem>
                )}
                {u.status !== 'rejected' && (
                  <DropdownMenuItem onClick={() => onStatusUpdate(u.id, 'rejected')}>
                    <ShieldOff size={14} className="mr-2" /> Reject
                  </DropdownMenuItem>
                )}
                {u.status !== 'pending' && (
                  <DropdownMenuItem onClick={() => onStatusUpdate(u.id, 'pending')}>
                    Set pending
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [onStatusUpdate],
  );

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, globalFilter },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const roles = useMemo(() => Array.from(new Set(data.map((u) => u.role))).sort(), [data]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="User directory"
        description="Search accounts and adjust verification states across all platform roles."
      />

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50/70 p-4 text-sm text-red-900">
          <AlertCircle size={16} strokeWidth={1.5} className="shrink-0 text-current" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <Input
            placeholder="Search name or email"
            value={globalFilter ?? ''}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="h-9 pl-9 text-sm"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-9">
              Filter by role
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {roles.map((role) => (
              <DropdownMenuCheckboxItem
                key={role}
                checked={((table.getColumn('role')?.getFilterValue() as string[]) || []).includes(role)}
                onCheckedChange={(checked) => {
                  const cur = (table.getColumn('role')?.getFilterValue() as string[]) || [];
                  const next = checked ? [...cur, role] : cur.filter((r) => r !== role);
                  table.getColumn('role')?.setFilterValue(next.length ? next : undefined);
                }}
              >
                {role}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Card className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>
                  {hg.headers.map((h) => (
                    <TableHead
                      key={h.id}
                      className="cursor-pointer select-none text-xs font-medium text-muted-foreground"
                      onClick={() => h.column.toggleSorting(h.column.getIsSorted() === 'asc')}
                    >
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-24 text-center text-sm text-muted-foreground">
                    No matching accounts found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-mono">
          Showing {table.getFilteredRowModel().rows.length} of {data.length} users
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;
