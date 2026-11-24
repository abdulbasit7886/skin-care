import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Stethoscope, Users, FlaskConical, Percent, Lock, Building2, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { canEditCharges as canEdit } from '@/lib/roles';
import { Page, PageHeader } from '@/components/data/PageHeader';
import DoctorsTab from '@/components/setup/DoctorsTab';
import EmployeesTab from '@/components/setup/EmployeesTab';
import CatalogTab from '@/components/setup/CatalogTab';
import TaxTab from '@/components/setup/TaxTab';
import FacilityTab from '@/components/setup/FacilityTab';

const tabs = [
  { id: 'facility', label: 'Facility', icon: Building2 },
  { id: 'doctors', label: 'Doctors', icon: Stethoscope },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'catalog', label: 'Investigations & Services', icon: FlaskConical },
  { id: 'tax', label: 'Tax / Cost', icon: Percent },
];

export default function Setup() {
  const [params, setParams] = useSearchParams();
  const tab = tabs.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'facility';
  const setTab = (id) => setParams(id === 'facility' ? {} : { tab: id }, { replace: true });
  const { user } = useAuth();
  const canEditCharges = canEdit(user?.effectiveRole || user?.role);

  return (
    <Page>
      <PageHeader
        icon={Settings}
        title="SetUp"
        description="Facility details, doctors, employees, the investigations & services catalog and tax."
      />

      {!canEditCharges && (
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
          <Lock className="h-3.5 w-3.5" /> Charges are read-only — only administrators can edit fees and prices.
        </div>
      )}

      {/* Tab bar: one scrollable row on phones, wraps on wide screens */}
      <div className="-mx-4 mb-6 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0" role="tablist" aria-label="SetUp sections">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                tab === t.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground/70 hover:border-primary/40'
              )}
            >
              <t.icon className="h-4 w-4" aria-hidden="true" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel">
        {tab === 'facility' && <FacilityTab />}
        {tab === 'doctors' && <DoctorsTab canEditCharges={canEditCharges} user={user} />}
        {tab === 'employees' && <EmployeesTab user={user} canEditCharges={canEditCharges} />}
        {tab === 'catalog' && <CatalogTab canEditCharges={canEditCharges} />}
        {tab === 'tax' && <TaxTab canEditCharges={canEditCharges} />}
      </div>
    </Page>
  );
}
