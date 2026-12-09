import React, { useMemo, useState } from 'react';
import {
  Award,
  Edit3,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { POSCustomer, POSCustomerTier } from '../../types/pos';
import { rupiah } from '../../utils/formatters';
import { normalizeWhatsAppPhone } from '../../utils/escPosPrinter';
import { usePOS } from '../../context/POSContext';

interface POSCustomersTabProps {
  customers: POSCustomer[];
  onSaveCustomer: (customer: POSCustomer) => Promise<void>;
  onDeleteCustomer: (id: string) => Promise<void>;
}

export const POSCustomersTab: React.FC<POSCustomersTabProps> = ({
  customers,
  onSaveCustomer,
  onDeleteCustomer
}) => {
  const { tenantId, activeBranch } = usePOS();
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'Semua' | POSCustomerTier>('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<POSCustomer | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [tier, setTier] = useState<POSCustomerTier>('Umum');
  const [points, setPoints] = useState('0');
  const [notes, setNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<POSCustomer | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (tierFilter !== 'Semua' && c.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.tier.toLowerCase().includes(q)
      );
    });
  }, [customers, search, tierFilter]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setTier('Umum');
    setPoints('0');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (c: POSCustomer) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setTier(c.tier);
    setPoints(String(c.points));
    setNotes(c.notes || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const customer: POSCustomer = {
      id: editing?.id || `pos-c-${Date.now()}`,
      tenant_id: editing?.tenant_id || tenantId,
      branch_id: editing?.branch_id || activeBranch.id,
      name: name.trim(),
      phone: phone.trim(),
      tier,
      points: Math.max(0, Number(points) || 0),
      totalSpent: editing?.totalSpent || 0,
      visits: editing?.visits || 0,
      notes: notes.trim(),
      updatedAt: new Date().toISOString()
    };
    await onSaveCustomer(customer);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pelanggan atau nomor WhatsApp..."
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-base sm:text-xs outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['Semua', 'Umum', 'VIP', 'Reseller'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTierFilter(t)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                tierFilter === t
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
          <button
            type="button"
            onClick={openNew}
            className="min-h-[44px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Tambah Member</span>
          </button>
        </div>
      </div>

      {/* Customer Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-slate-400 space-y-2">
          <Users className="w-8 h-8 mx-auto opacity-40" />
          <p className="text-xs font-bold">Belum ada data pelanggan yang cocok.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((c) => {
            const waPhone = normalizeWhatsAppPhone(c.phone);
            return (
              <div
                key={c.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {c.name}
                    </h4>
                    <p className="text-xs text-slate-500 font-mono">{c.phone || 'Belum ada HP'}</p>
                  </div>
                  <span
                    className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0 ${
                      c.tier === 'VIP'
                        ? 'bg-amber-100 text-amber-800'
                        : c.tier === 'Reseller'
                        ? 'bg-sky-100 text-sky-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {c.tier}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-800/70 rounded-xl p-2.5 text-center tabular-nums">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Poin</span>
                    <span className="text-xs font-black text-amber-600 flex items-center justify-center gap-0.5">
                      <Award className="w-3 h-3" /> {c.points}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Kunjungan</span>
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                      {c.visits}×
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Belanja</span>
                    <span className="text-xs font-black text-emerald-600 truncate block">
                      {rupiah(c.totalSpent)}
                    </span>
                  </div>
                </div>

                {c.notes && <p className="text-[11px] text-slate-500 italic">{c.notes}</p>}

                <div className="flex flex-wrap gap-2 pt-1">
                  {waPhone && (
                    <a
                      href={`https://wa.me/${waPhone}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(c)}
                    className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Add/Edit Customer */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {editing ? 'Edit Pelanggan Member' : 'Tambah Pelanggan Member'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Nomor WhatsApp</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">Tier Member</label>
                  <select
                    value={tier}
                    onChange={(e) => setTier(e.target.value as POSCustomerTier)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs"
                  >
                    <option value="Umum">Umum</option>
                    <option value="VIP">VIP</option>
                    <option value="Reseller">Reseller</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Saldo Poin</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={points}
                    onChange={(e) => setPoints(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Catatan</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Opsional"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#059669] text-white font-black text-sm cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Simpan Pelanggan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h4 className="text-base font-black text-slate-900 dark:text-white">
              Hapus Pelanggan?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Yakin menghapus member <b>{deleteTarget.name}</b>?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  await onDeleteCustomer(id);
                }}
                className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
