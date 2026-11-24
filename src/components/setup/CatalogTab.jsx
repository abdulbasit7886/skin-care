import React, { useEffect, useState } from 'react';
import { Syringe, FlaskConical, Sparkles } from 'lucide-react';
import { api } from '@/api/client';
import { useToast } from '@/components/ui/use-toast';
import CatalogSection from '@/components/setup/CatalogSection';

export default function CatalogTab({ canEditCharges = true }) {
  const { toast } = useToast();
  const [procedures, setProcedures] = useState([]);
  const [services, setServices] = useState([]);
  const [labs, setLabs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [p, s, l] = await Promise.all([
          api.entities.Procedure.filter({}, { sort: 'name', limit: 500 }),
          api.entities.Service.filter({}, { sort: 'name', limit: 500 }),
          api.entities.LabTest.filter({}, { sort: 'name', limit: 500 }),
        ]);
        setProcedures(p.items);
        setServices(s.items);
        setLabs(l.items);
      } catch (e) {
        toast({ title: 'Could not load catalog', description: e?.message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-10">
      <CatalogSection
        title="Procedures" entity="Procedure" singular="Procedure" withPrice icon={Syringe}
        description="Procedures performed during a visit, billed at the charge below."
        items={procedures} onChange={setProcedures} canEditCharges={canEditCharges} loading={loading}
      />
      <CatalogSection
        title="Services" entity="Service" singular="Service" withPrice icon={Sparkles}
        description="Services offered at the clinic, billed at the charge below."
        items={services} onChange={setServices} canEditCharges={canEditCharges} loading={loading}
      />
      <CatalogSection
        title="Lab tests" entity="LabTest" singular="Lab test" icon={FlaskConical}
        description="Investigations a doctor can advise."
        items={labs} onChange={setLabs} loading={loading}
      />
    </div>
  );
}
