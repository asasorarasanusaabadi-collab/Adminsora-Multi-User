import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
  X
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { POSStaffRole, ROLE_PERMISSIONS } from '../../types/pos';

const ROLE_BADGE_STYLES: Record<POSStaffRole, string> = {
  Owner: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  Manager: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  Kasir: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  Gudang: 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300'
};

interface StaffSwitcherModalProps {
  onExitPOS?: () => void;
  exitPOSLabel?: string;
  onLogoutAccount?: () => void;
}

export const StaffSwitcherModal: React.FC<StaffSwitcherModalProps> = ({
  onExitPOS,
  exitPOSLabel = 'Keluar Kasir',
  onLogoutAccount
}) => {
  const {
    staffList,
    activeStaff,
    isStaffLoggedOut,
    activeBranch,
    tenantId,
    switchStaff,
    logoutStaffSession,
    saveStaffMember,
    deleteStaffMember,
    can
  } = usePOS();

  const [open, setOpen] = useState(false);
  const [selectedForPin, setSelectedForPin] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [addingStaff, setAddingStaff] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<POSStaffRole>('Kasir');
  const [newPin, setNewPin] = useState('1234');
  const [confirmAppLogout, setConfirmAppLogout] = useState(false);

  // Lock screen state when active staff role logs out
  const [lockSelectedStaffId, setLockSelectedStaffId] = useState<string | null>(null);
  const [lockPinInput, setLockPinInput] = useState('');
  const [lockPinError, setLockPinError] = useState('');

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setConfirmAppLogout(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const handleSelectStaff = (staffId: string, requiresPin: string) => {
    if (staffId === activeStaff.id && !isStaffLoggedOut) {
      setOpen(false);
      return;
    }
    if (requiresPin) {
      setSelectedForPin(staffId);
      setPinInput('');
      setPinError('');
      return;
    }
    const res = switchStaff(staffId);
    if (res.ok) setOpen(false);
  };

  const handleConfirmPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForPin) return;
    const res = switchStaff(selectedForPin, pinInput.trim());
    if (res.ok) {
      setSelectedForPin(null);
      setPinInput('');
      setPinError('');
      setOpen(false);
    } else {
      setPinError(res.error || 'PIN salah.');
    }
  };

  const handleLogoutActiveRole = () => {
    setSelectedForPin(null);
    setPinInput('');
    setPinError('');
    setConfirmAppLogout(false);
    setLockSelectedStaffId(null);
    setLockPinInput('');
    setLockPinError('');
    setOpen(false);
    logoutStaffSession();
  };

  const handleLockSelectStaff = (staffId: string, requiresPin: string) => {
    if (requiresPin) {
      setLockSelectedStaffId(staffId);
      setLockPinInput('');
      setLockPinError('');
      return;
    }
    const res = switchStaff(staffId);
    if (res.ok) {
      setLockSelectedStaffId(null);
      setLockPinInput('');
      setLockPinError('');
    }
  };

  const handleLockConfirmPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockSelectedStaffId) return;
    const res = switchStaff(lockSelectedStaffId, lockPinInput.trim());
    if (res.ok) {
      setLockSelectedStaffId(null);
      setLockPinInput('');
      setLockPinError('');
    } else {
      setLockPinError(res.error || 'PIN salah.');
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await saveStaffMember({
      id: `staff_${Date.now()}`,
      tenant_id: tenantId,
      branch_id: newRole === 'Owner' ? 'ALL' : activeBranch.id,
      name: newName.trim(),
      role: newRole,
      pin: newPin.trim(),
      isActive: true,
      updatedAt: new Date().toISOString()
    });
    setNewName('');
    setNewRole('Kasir');
    setNewPin('1234');
    setAddingStaff(false);
  };

  const activePerms = ROLE_PERMISSIONS[activeStaff.role];

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setSelectedForPin(null);
          setPinError('');
          setConfirmAppLogout(false);
        }}
        className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer max-w-[200px]"
        title="Ganti Akun Staf (RBAC)"
      >
        <UserCog className="w-3.5 h-3.5 text-sky-600 shrink-0" />
        <span className="truncate">{activeStaff.name}</span>
        <span
          className={`text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${
            ROLE_BADGE_STYLES[activeStaff.role]
          }`}
        >
          {activeStaff.role}
        </span>
      </button>

      {open && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setOpen(false);
              setConfirmAppLogout(false);
            }
          }}
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                    Ganti Akun Staf &amp; Hak Akses (RBAC)
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {staffList.length} akun staf terdaftar • Aktif: {activeStaff.name} ({activeStaff.role})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setConfirmAppLogout(false);
                }}
                aria-label="Tutup switcher staf"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* Active Role Permissions Summary + Logout Active Role */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    Hak Akses Peran Aktif ({activeStaff.role})
                  </p>
                  <button
                    type="button"
                    onClick={handleLogoutActiveRole}
                    className="min-h-[32px] px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span>Keluar ({activeStaff.role})</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
                  {[
                    { label: 'Transaksi Kasir', ok: activePerms.transact },
                    { label: 'Lihat Harga Modal / HPP', ok: activePerms.viewHPP },
                    { label: 'Ubah Stok Manual', ok: activePerms.editStockManual },
                    { label: 'Hapus / Retur Transaksi', ok: activePerms.deleteTransaction },
                    { label: 'Kelola Kas Cabang', ok: activePerms.manageCash },
                    { label: 'Kelola Plugin & Staf', ok: activePerms.managePlugins }
                  ].map((rule) => (
                    <div
                      key={rule.label}
                      className={`px-2 py-1 rounded-lg flex items-center gap-1.5 ${
                        rule.ok
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300'
                      }`}
                    >
                      {rule.ok ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{rule.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* PIN Entry Prompt when switching */}
              {selectedForPin && (
                <form
                  onSubmit={handleConfirmPin}
                  className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4" />
                      Masukkan PIN untuk{' '}
                      {staffList.find((s) => s.id === selectedForPin)?.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedForPin(null)}
                      className="text-xs font-bold text-slate-500 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      autoFocus
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="PIN (contoh: 1111)"
                      className="flex-1 min-h-[44px] rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 px-3 text-base sm:text-sm font-mono outline-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-xl bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
                    >
                      Masuk
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-sky-700 dark:text-sky-300">
                    <span>
                      PIN demo: <b>{staffList.find((s) => s.id === selectedForPin)?.pin}</b>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const res = switchStaff(selectedForPin);
                        if (res.ok) {
                          setSelectedForPin(null);
                          setOpen(false);
                        }
                      }}
                      className="font-extrabold underline cursor-pointer"
                    >
                      Ganti Cepat (Demo)
                    </button>
                  </div>
                  {pinError && <p className="text-xs font-bold text-rose-600">{pinError}</p>}
                </form>
              )}

              {/* Staff List (5+ accounts) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-600" />
                    Daftar Akun Staf ({staffList.length})
                  </span>
                  {can('manageStaff') && !addingStaff && (
                    <button
                      type="button"
                      onClick={() => setAddingStaff(true)}
                      className="min-h-[36px] px-3 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Staf
                    </button>
                  )}
                </div>

                {addingStaff && can('manageStaff') && (
                  <form
                    onSubmit={handleAddStaff}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Nama Staf *"
                        className="sm:col-span-2 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-base sm:text-xs outline-none"
                      />
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as POSStaffRole)}
                        className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-base sm:text-xs"
                      >
                        <option value="Kasir">Kasir</option>
                        <option value="Gudang">Gudang</option>
                        <option value="Manager">Manager</option>
                        <option value="Owner">Owner</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="PIN 4 digit (opsional)"
                        className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-base sm:text-xs font-mono outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setAddingStaff(false)}
                        className="min-h-[42px] px-3 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="min-h-[42px] px-4 rounded-xl bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
                      >
                        Simpan
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {staffList.map((s) => {
                    const isCurrent = s.id === activeStaff.id;
                    return (
                      <div
                        key={s.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isCurrent
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500'
                            : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectStaff(s.id, s.pin)}
                          className="flex-1 text-left min-h-[44px] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {s.name}
                              </span>
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                                  ROLE_BADGE_STYLES[s.role]
                                }`}
                              >
                                {s.role}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {s.pin ? `PIN: ${s.pin}` : 'Tanpa PIN'} •{' '}
                              {s.branch_id === 'ALL' ? 'Semua Cabang' : 'Cabang Terkait'}
                            </p>
                          </div>
                          {isCurrent ? (
                            <span className="text-[11px] font-extrabold text-emerald-600 shrink-0">
                              Aktif
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-slate-500 shrink-0">
                              Pilih
                            </span>
                          )}
                        </button>

                        {can('manageStaff') && !isCurrent && (
                          <button
                            type="button"
                            onClick={() => deleteStaffMember(s.id)}
                            aria-label={`Hapus staf ${s.name}`}
                            className="min-h-[40px] min-w-[40px] rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Footer: Exit / Logout & Close Window */}
            <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/95 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {onExitPOS && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onExitPOS();
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{exitPOSLabel}</span>
                  </button>
                )}

                {onLogoutAccount &&
                  (confirmAppLogout ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmAppLogout(false);
                          setOpen(false);
                          onLogoutAccount();
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Yakin Keluar Akun?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAppLogout(false)}
                        className="min-h-[40px] px-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmAppLogout(true)}
                      className="min-h-[40px] px-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar Akun</span>
                    </button>
                  ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setConfirmAppLogout(false);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer ml-auto"
              >
                Tutup Jendela
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Staff Lock / Login Overlay after logging out of active role */}
      {isStaffLoggedOut && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[92vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Sesi Staf Terkunci
                </h3>
                <p className="text-[11px] text-slate-500">
                  Anda telah keluar dari peran <b>{activeStaff.role}</b>. Pilih akun staf untuk masuk kembali ke Kasir Minsora.
                </p>
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {lockSelectedStaffId && (
                <form
                  onSubmit={handleLockConfirmPin}
                  className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4" />
                      Masukkan PIN{' '}
                      {staffList.find((s) => s.id === lockSelectedStaffId)?.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLockSelectedStaffId(null)}
                      className="text-xs font-bold text-slate-500 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      autoFocus
                      value={lockPinInput}
                      onChange={(e) => setLockPinInput(e.target.value)}
                      placeholder="Masukkan PIN staf..."
                      className="flex-1 min-h-[44px] rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 px-3 text-base sm:text-sm font-mono outline-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-xl bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
                    >
                      Masuk
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-sky-700 dark:text-sky-300">
                    <span>
                      PIN demo: <b>{staffList.find((s) => s.id === lockSelectedStaffId)?.pin}</b>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const res = switchStaff(lockSelectedStaffId);
                        if (res.ok) {
                          setLockSelectedStaffId(null);
                          setLockPinInput('');
                          setLockPinError('');
                        }
                      }}
                      className="font-extrabold underline cursor-pointer"
                    >
                      Masuk Cepat (Demo)
                    </button>
                  </div>
                  {lockPinError && (
                    <p className="text-xs font-bold text-rose-600">{lockPinError}</p>
                  )}
                </form>
              )}

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {staffList
                  .filter((s) => s.isActive)
                  .map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleLockSelectStaff(s.id, s.pin)}
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-emerald-500 text-left min-h-[48px] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                            {s.name}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                              ROLE_BADGE_STYLES[s.role]
                            }`}
                          >
                            {s.role}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {s.pin ? 'Memerlukan PIN untuk masuk' : 'Masuk langsung tanpa PIN'}
                        </p>
                      </div>
                      <span className="text-xs font-extrabold text-emerald-600 shrink-0">
                        Masuk →
                      </span>
                    </button>
                  ))}
              </div>
            </div>

            {(onExitPOS || onLogoutAccount) && (
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
                {onExitPOS && (
                  <button
                    type="button"
                    onClick={onExitPOS}
                    className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{exitPOSLabel}</span>
                  </button>
                )}
                {onLogoutAccount && (
                  <button
                    type="button"
                    onClick={onLogoutAccount}
                    className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 cursor-pointer ml-auto"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar Akun</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
