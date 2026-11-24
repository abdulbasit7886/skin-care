import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { Archive, FileImage, FolderOpen, Eye, Loader2, ScanLine } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { formatMobile, formatCNIC } from '@/lib/formatId';
import { useAuth } from '@/lib/AuthContext';
import { canAccessUser } from '@/lib/roles';
import { cn } from '@/lib/utils';
import DataTable from '@/components/data/DataTable';
import { Page, PageHeader } from '@/components/data/PageHeader';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function ArchivedRecords() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canScan = canAccessUser(user, '/import-chart');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [letter, setLetter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(null);
  const [signing, setSigning] = useState(null);
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const baseQuery = useMemo(() => {
    const q = { chart_image_uri: { $exists: true } };
    if (letter !== 'ALL') q.name = { $regex: `^${letter}`, $options: 'i' };
    if (debounced) {
      const rx = { $regex: debounced, $options: 'i' };
      q.$or = [
        { name: rx }, { first_name: rx }, { last_name: rx },
        { mrn: rx }, { mobile: rx }, { cnic: rx }, { father_husband: rx },
        { profession: rx }, { previous_diagnosis: rx }, { address: rx },
      ];
    }
    return q;
  }, [letter, debounced]);

  const load = useCallback(async () => {
    const mine = ++reqId.current;
    setLoading(true);
    try {
      const { items, total: t } = await api.entities.Patient.filter(
        baseQuery,
        { sort: 'name', limit: pageSize, skip: (page - 1) * pageSize }
      );
      if (mine !== reqId.current) return;
      setRecords(items);
      setTotal(typeof t === 'number' ? t : items.length);
    } catch (e) {
      toast({ title: 'Could not load archived records', description: e?.message, variant: 'destructive' });
    } finally {
      if (mine === reqId.current) setLoading(false);
    }
  }, [baseQuery, page, pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  // a new letter / search starts again from page 1
  useEffect(() => { setPage(1); }, [baseQuery]);
  useEffect(() => { load(); }, [load]);

  const viewChart = async (p) => {
    setSigning(p.id);
    try {
      const { signed_url } = await api.files.signedUrl(p.chart_image_uri);
      window.open(signed_url, '_blank', 'noopener');
    } catch (e) {
      toast({ title: 'Could not open chart', description: e?.message, variant: 'destructive' });
    } finally {
      setSigning(null);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Patient',
      sortable: true,
      mobile: 'title',
      value: (p) => p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim(),
      cell: (p) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent font-display text-sm font-semibold text-accent-foreground">
            {(p.first_name?.[0] || p.name?.[0] || '?').toUpperCase()}
          </span>
          <span className="min-w-0 truncate font-medium text-foreground">{p.name || `${p.first_name} ${p.last_name}`}</span>
        </div>
      ),
    },
    { key: 'mrn', header: 'MRN', sortable: true, mobile: 'subtitle', className: 'whitespace-nowrap font-mono text-xs text-muted-foreground' },
    { key: 'mobile', header: 'Mobile', value: (p) => (p.mobile ? formatMobile(p.mobile) : ''), className: 'whitespace-nowrap tabular-nums' },
    { key: 'cnic', header: 'CNIC', value: (p) => (p.cnic ? formatCNIC(p.cnic) : ''), hideBelow: 'lg', className: 'whitespace-nowrap tabular-nums text-muted-foreground' },
    { key: 'sex', header: 'Sex / Age', value: (p) => [p.sex, p.age && `${p.age} y`].filter(Boolean).join(' · '), hideBelow: 'lg', className: 'whitespace-nowrap' },
  ];

  const chip = (active) => cn(
    'inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    active ? 'bg-primary text-primary-foreground' : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
  );

  return (
    <Page>
      <PageHeader
        icon={Archive}
        title="Archived Records"
        description="Patients with a scanned paper chart. Filter by the first letter of the name or search."
        actions={canScan ? (
          <Button asChild variant="outline" className="gap-2"><Link to="/import-chart"><ScanLine className="h-4 w-4" /> Scan a chart</Link></Button>
        ) : null}
      />

      {/* A–Z index: one scrolling row on phones, wraps on wider screens */}
      <nav aria-label="Filter by first letter" className="-mx-4 mb-4 px-4 sm:mx-0 sm:px-0">
        <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          <button type="button" onClick={() => setLetter('ALL')} className={chip(letter === 'ALL')} aria-pressed={letter === 'ALL'}>All</button>
          {LETTERS.map((l) => (
            <button key={l} type="button" onClick={() => setLetter(l)} className={chip(letter === l)} aria-pressed={letter === l} aria-label={`Names starting with ${l}`}>
              {l}
            </button>
          ))}
        </div>
      </nav>

      <DataTable
        caption="Archived patient charts"
        columns={columns}
        data={records}
        loading={loading}
        search={{ value: query, onChange: setQuery, placeholder: 'Search name, MRN, mobile, diagnosis…' }}
        actions={letter !== 'ALL' || query ? (
          <Button variant="ghost" size="sm" className="h-10 text-muted-foreground" onClick={() => { setLetter('ALL'); setQuery(''); }}>Clear filters</Button>
        ) : null}
        onRowClick={(p) => navigate(`/patients/${p.id}`)}
        rowActions={(p) => (
          <>
            <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => viewChart(p)} disabled={signing === p.id}>
              {signing === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />} View chart
            </Button>
            <Button asChild size="sm" variant="ghost" className="h-9 gap-1.5 text-primary">
              <Link to={`/patients/${p.id}`}><FolderOpen className="h-4 w-4" /> File</Link>
            </Button>
          </>
        )}
        pagination={{ mode: 'server', page, pageSize, total: total ?? 0, onPageChange: setPage, onPageSizeChange: setPageSize }}
        emptyState={{
          icon: FileImage,
          title: letter !== 'ALL' ? `No scanned charts starting with “${letter}”` : 'No scanned charts yet',
          description: 'Charts appear here after they are saved from Scan Chart.',
          action: canScan ? <Button asChild className="gap-2"><Link to="/import-chart"><ScanLine className="h-4 w-4" /> Scan a chart</Link></Button> : null,
        }}
      />
    </Page>
  );
}
