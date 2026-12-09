import React, { useMemo, useState } from 'react';
import { Building2, Check, ChevronDown, MapPin, Plus, Search, X } from 'lucide-react';
import { usePOS } from '../../context/POSContext';

export const BranchSwitcher: React.FC = () => {
  const { branches, activeBranch, switchBranch, createBranch, can } = usePOS();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q)
    );
  }, [branches, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setErrorMsg('');
    try {
      await createBranch({
        name: newName,
        code: newCode,
        address: newAddress,
        phone: newPhone
      });
      setNewName('');
      setNewCode('');
      setNewAddress('');
      setNewPhone('');
      setAdding(false);
      setOpen(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menambah cabang.');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setErrorMsg('');
        }}
        className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer max-w-[200px] sm:max-w-[240px]"
        title="Ganti Cabang Aktif"
      >
        <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span className="truncate">{activeBranch.name}</span>
        <span className="hidden sm:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-700 shrink-0">
          {activeBranch.code}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[90vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Pilih Cabang Aktif
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Data stok, kasir, shift &amp; kas terisolasi per cabang
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup switcher cabang"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto">
              {/* Search Cabang */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Cabang (nama, kode, alamat)..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-9 text-base sm:text-xs font-semibold outline-none focus:border-emerald-500"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-600">
                  {errorMsg}
                </div>
              )}

              {/* Branch List */}
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {filteredBranches.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Cabang tidak ditemukan.
                  </p>
                ) : (
                  filteredBranches.map((b) => {
                    const active = b.id === activeBranch.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          switchBranch(b.id);
                          setOpen(false);
                        }}
                        className={`w-full min-h-[54px] p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-100'
                            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black truncate">{b.name}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 shrink-0">
                              {b.code}
                            </span>
                          </div>
                          {b.address && (
                            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{b.address}</span>
                            </p>
                          )}
                        </div>
                        {active && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Add New Branch (Owner / Manager) */}
              {can('manageBranches') && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  {!adding ? (
                    <button
                      type="button"
                      onClick={() => setAdding(true)}
                      className="w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Tambah Cabang Baru
                    </button>
                  ) : (
                    <form onSubmit={handleCreate} className="space-y-2.5 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black">Cabang Baru</span>
                        <button
                          type="button"
                          onClick={() => setAdding(false)}
                          className="text-xs font-bold text-slate-500 cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="Nama Cabang *"
                          className="col-span-2 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-base sm:text-xs outline-none"
                        />
                        <input
                          type="text"
                          value={newCode}
                          onChange={(e) => setNewCode(e.target.value)}
                          placeholder={`CBG-0${branches.length + 1}`}
                          className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-base sm:text-xs font-mono outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={newAddress}
                        onChange={(e) => setNewAddress(e.target.value)}
                        placeholder="Alamat Cabang (opsional)"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-base sm:text-xs outline-none"
                      />
                      <button
                        type="submit"
                        className="w-full min-h-[44px] rounded-xl bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
                      >
                        Simpan &amp; Pindah ke Cabang Ini
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
