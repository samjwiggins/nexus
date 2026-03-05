import React, { useState } from 'react';
import {
  Phone, Mail, Star, AlertTriangle, CheckCircle2, Users,
} from 'lucide-react';
import { useActiveProject } from '../../store/projectStore';
import { Card, CardBody, Badge, Input, SectionTitle } from '../ui';
import { formatDate } from '../../utils/formatting';
import { Contractor, Trade } from '../../types';

const TRADE_COLOURS: Partial<Record<Trade, string>> = {
  'Groundworks':            'bg-stone-100 text-stone-700',
  'Brickwork / Masonry':    'bg-orange-100 text-orange-700',
  'Roofing':                'bg-blue-100 text-blue-700',
  'Carpentry / Joinery':    'bg-amber-100 text-amber-700',
  'Plumbing':               'bg-sky-100 text-sky-700',
  'Electrical':             'bg-yellow-100 text-yellow-700',
  'Plastering':             'bg-pink-100 text-pink-700',
  'Tiling':                 'bg-indigo-100 text-indigo-700',
  'Windows & Doors':        'bg-teal-100 text-teal-700',
  'Project Manager':        'bg-slate-200 text-slate-700',
  'Architect':              'bg-purple-100 text-purple-700',
  'Structural Engineer':    'bg-emerald-100 text-emerald-700',
  'Planning Consultant':    'bg-amber-100 text-amber-800',
  'QS / Cost Manager':      'bg-green-100 text-green-700',
};

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={12} className={i < rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'} />
      ))}
    </div>
  );
}

function isInsuranceExpiringSoon(expiry?: string) {
  if (!expiry) return true;
  const daysUntil = (new Date(expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  return daysUntil < 60;
}

export default function ContractorDirectory() {
  const project = useActiveProject();
  const [search, setSearch] = useState('');
  const [filterTrade, setFilterTrade] = useState<string>('all');

  if (!project) return null;
  const contractors = project.contractors;

  const trades = [...new Set(contractors.map(c => c.trade))].sort();

  const filtered = contractors.filter(c =>
    (filterTrade === 'all' || c.trade === filterTrade) &&
    (
      search === '' ||
      c.companyName.toLowerCase().includes(search.toLowerCase()) ||
      c.contactName.toLowerCase().includes(search.toLowerCase()) ||
      c.trade.toLowerCase().includes(search.toLowerCase())
    )
  );

  // Group by category
  const professional = filtered.filter(c => ['Architect', 'Planning Consultant', 'QS / Cost Manager', 'Structural Engineer', 'Project Manager'].includes(c.trade));
  const trades_list  = filtered.filter(c => !['Architect', 'Planning Consultant', 'QS / Cost Manager', 'Structural Engineer', 'Project Manager'].includes(c.trade));

  function ContractorCard({ c }: { c: Contractor }) {
    const tradeCls = TRADE_COLOURS[c.trade] ?? 'bg-slate-100 text-slate-600';
    const insuranceWarning = isInsuranceExpiringSoon(c.publicLiabilityExpiry);
    return (
      <Card className="hover:shadow-md transition-shadow">
        <CardBody>
          <div className="flex items-start justify-between mb-2">
            <div>
              <p className="text-sm font-bold text-slate-900">{c.companyName}</p>
              <p className="text-xs text-slate-500">{c.contactName}</p>
            </div>
            <StarRating rating={c.rating} />
          </div>

          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium mb-3 ${tradeCls}`}>
            {c.trade}
          </span>

          <div className="space-y-1.5 mb-3">
            <a href={`tel:${c.phone}`} className="flex items-center gap-2 text-xs text-slate-600 hover:text-brand-600 transition-colors">
              <Phone size={12} className="text-slate-400" /> {c.phone}
            </a>
            <a href={`mailto:${c.email}`} className="flex items-center gap-2 text-xs text-slate-600 hover:text-brand-600 transition-colors truncate">
              <Mail size={12} className="text-slate-400" /> {c.email}
            </a>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs border-t border-slate-100 pt-2">
            {c.dayRate && (
              <span className="text-slate-500">Day rate: <strong className="text-slate-700">£{c.dayRate.toLocaleString()}</strong></span>
            )}
            {c.m2Rate && (
              <span className="text-slate-500">m² rate: <strong className="text-slate-700">£{c.m2Rate}</strong></span>
            )}
          </div>

          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              {c.cscsCard ? (
                <span className="flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 size={12} /> CSCS</span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-slate-400"><AlertTriangle size={12} /> No CSCS</span>
              )}
            </div>
            {c.publicLiabilityExpiry ? (
              <span className={`text-xs ${insuranceWarning ? 'text-amber-600 font-semibold' : 'text-slate-500'}`}>
                {insuranceWarning && '⚠ '}PL: {formatDate(c.publicLiabilityExpiry)}
              </span>
            ) : (
              <span className="text-xs text-red-500">⚠ No PL recorded</span>
            )}
          </div>

          {c.notes && (
            <p className="text-xs text-slate-400 mt-2 italic leading-relaxed">{c.notes}</p>
          )}
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Contacts',          value: contractors.length },
          { label: 'Trade Contractors',        value: trades_list.length + filtered.filter(c => !professional.includes(c)).length - trades_list.length + trades_list.length },
          { label: 'Professionals',           value: contractors.filter(c => ['Architect', 'Planning Consultant', 'QS / Cost Manager', 'Structural Engineer', 'Project Manager'].includes(c.trade)).length },
          { label: 'Insurance Alerts',        value: contractors.filter(c => isInsuranceExpiringSoon(c.publicLiabilityExpiry)).length },
        ].map(k => (
          <Card key={k.label}>
            <CardBody>
              <p className="text-xs text-slate-500">{k.label}</p>
              <p className="text-xl font-bold text-slate-900 mt-1">{k.value}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex-1 min-w-[200px] max-w-sm">
          <Input placeholder="Search by name, trade, company..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select
          value={filterTrade}
          onChange={e => setFilterTrade(e.target.value)}
          className="text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-700"
        >
          <option value="all">All trades</option>
          {trades.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {/* Professional Team */}
      {professional.length > 0 && (
        <div>
          <SectionTitle>Professional Team</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {professional.map(c => <ContractorCard key={c.id} c={c} />)}
          </div>
        </div>
      )}

      {/* Trade Contractors */}
      {trades_list.length > 0 && (
        <div>
          <SectionTitle>Trade Contractors</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {trades_list.map(c => <ContractorCard key={c.id} c={c} />)}
          </div>
        </div>
      )}

      {filtered.length === 0 && (
        <div className="text-center py-16 text-slate-400">
          <Users size={32} className="mx-auto mb-3 opacity-40" />
          <p className="text-sm">No contractors match your filter</p>
        </div>
      )}
    </div>
  );
}
