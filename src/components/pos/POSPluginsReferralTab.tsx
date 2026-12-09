import React, { useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Crown,
  Gift,
  Globe,
  Lock,
  Puzzle,
  Share2,
  Sparkles,
  Unlock,
  X
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { POS_PLUGIN_CATALOG } from '../../services/posDb';
import { POSPluginId } from '../../types/pos';

export const POSPluginsReferralTab: React.FC = () => {
  const {
    accountTier,
    can,
    togglePlugin,
    unlockPluginWithCoins,
    simulateReferralReward,
    claimBonusCoins,
    updateOlshopinSubdomain
  } = usePOS();

  const [notice, setNotice] = useState('');
  const [friendName, setFriendName] = useState('');
  const [copiedRef, setCopiedRef] = useState(false);
  const [subdomainDraft, setSubdomainDraft] = useState(accountTier.olshopinSubdomain);

  const canManagePlugins = can('managePlugins');

  const handleToggle = async (id: POSPluginId) => {
    const res = await togglePlugin(id);
    setNotice(res.message);
  };

  const handleUnlock = async (id: POSPluginId) => {
    const res = await unlockPluginWithCoins(id);
    setNotice(res.message);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(accountTier.referralCode);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      setNotice(`Kode Referral Anda: ${accountTier.referralCode}`);
    }
  };

  return (
    <div className="space-y-5 pb-20 lg:pb-6">
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="cursor-pointer p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Program Referral & Saldo Coin Premium Header */}
      <div className="rounded-2xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15 text-emerald-100">
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              Akun {accountTier.planTier} • Program Referral
            </span>
            <h3 className="text-lg sm:text-xl font-black">
              Saldo Coin Premium &amp; Ekosistem Plugin
            </h3>
            <p className="text-xs text-emerald-100/80 max-w-xl">
              Gunakan Coin Premium untuk membuka plugin bisnis lanjutan (Multi-Satuan, IMEI, Split/Join Bill, Bahan Baku, Multi-Printer, Subdomain Olshopin).
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-xs border border-white/20 rounded-2xl px-4 py-3 text-right min-w-[160px]">
            <span className="text-[10px] font-bold uppercase text-emerald-200 block">
              Saldo Coin Anda
            </span>
            <div className="flex items-center justify-end gap-1.5 text-2xl font-black text-amber-300 tabular-nums mt-0.5">
              <Coins className="w-5 h-5" />
              <span>{accountTier.coinBalance.toLocaleString('id-ID')}</span>
            </div>
            <span className="text-[10px] text-emerald-100/80">
              {accountTier.referredCount} UMKM bergabung
            </span>
          </div>
        </div>

        {/* Referral Code + Simulation Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-white/15">
          <div className="lg:col-span-5 bg-white/10 rounded-xl p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] text-emerald-200 block">Kode Referral Anda</span>
              <span className="text-sm font-mono font-black tracking-wider truncate block">
                {accountTier.referralCode}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="min-h-[40px] px-3 rounded-xl bg-white text-emerald-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedRef ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>

          <div className="lg:col-span-7 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={friendName}
              onChange={(e) => setFriendName(e.target.value)}
              placeholder="Nama UMKM teman (simulasi undangan)..."
              className="flex-1 min-h-[44px] rounded-xl bg-white/15 border border-white/20 px-3 text-base sm:text-xs text-white placeholder:text-emerald-100/60 outline-none"
            />
            <button
              type="button"
              onClick={async () => {
                await simulateReferralReward(friendName);
                setFriendName('');
                setNotice('Simulasi referral berhasil! +250 Coin Premium ditambahkan.');
              }}
              className="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Share2 className="w-4 h-4" /> Simulasi Undang (+250 Coin)
            </button>
            <button
              type="button"
              onClick={async () => {
                await claimBonusCoins(100, 'Klaim Misi Harian Kasir');
                setNotice('Bonus misi harian +100 Coin berhasil diklaim!');
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Gift className="w-4 h-4 text-amber-300" /> +100 Coin
            </button>
          </div>
        </div>
      </div>

      {!canManagePlugins && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Mode Lihat Saja: Ganti akun ke peran <b>Owner</b> untuk membuka atau mengaktifkan toggle plugin bisnis.
          </span>
        </div>
      )}

      {/* Business Account / Plugin Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Puzzle className="w-4 h-4 text-emerald-600" />
            <span>Business Account &amp; Plugin Modul ({POS_PLUGIN_CATALOG.length})</span>
          </h4>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {POS_PLUGIN_CATALOG.map((plugin) => {
            const state = accountTier.plugins[plugin.id] || { unlocked: false, enabled: false };
            const isUnlocked = state.unlocked;
            const isEnabled = state.unlocked && state.enabled;

            return (
              <div
                key={plugin.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  isEnabled
                    ? 'bg-white dark:bg-slate-900 border-emerald-500/60 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isEnabled
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : isUnlocked
                            ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {isUnlocked ? (
                          <Unlock className="w-4 h-4" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <h5 className="text-sm font-black text-slate-900 dark:text-white">
                          {plugin.name}
                        </h5>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-block mt-0.5 ${
                            isEnabled
                              ? 'bg-emerald-100 text-emerald-700'
                              : isUnlocked
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isEnabled ? 'Aktif' : isUnlocked ? 'Terbuka (Nonaktif)' : plugin.badge}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {plugin.description}
                  </p>

                  {/* Subdomain Olshopin live preview when unlocked & enabled */}
                  {plugin.id === 'olshopin_subdomain' && isEnabled && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                      <label className="text-[10px] font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5" /> Alamat Storefront Olshopin
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={subdomainDraft}
                          onChange={(e) => setSubdomainDraft(e.target.value)}
                          disabled={!canManagePlugins}
                          className="flex-1 min-h-[38px] rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-mono outline-none"
                        />
                        <button
                          type="button"
                          disabled={!canManagePlugins}
                          onClick={() => {
                            updateOlshopinSubdomain(subdomainDraft);
                            setNotice(`Subdomain diperbarui: ${subdomainDraft}.olshopin.id`);
                          }}
                          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          Simpan
                        </button>
                      </div>
                      <p className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        https://{accountTier.olshopinSubdomain}.olshopin.id
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  {isUnlocked ? (
                    <button
                      type="button"
                      disabled={!canManagePlugins}
                      onClick={() => handleToggle(plugin.id)}
                      className={`w-full min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                        isEnabled
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isEnabled ? 'Aktif (Klik untuk Nonaktifkan)' : 'Aktifkan Plugin'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canManagePlugins}
                      onClick={() => handleUnlock(plugin.id)}
                      className="w-full min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Coins className="w-4 h-4" />
                      <span>Buka Plugin ({plugin.coinCost} Coin)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Coin Ledger History */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5">
        <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
          <Coins className="w-4 h-4 text-amber-500" />
          <span>Riwayat Saldo Coin Premium</span>
        </h4>
        <div className="space-y-1.5 max-h-56 overflow-y-auto">
          {accountTier.ledger.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"
            >
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-100">{item.title}</p>
                <p className="text-[10px] text-slate-400">
                  {new Date(item.createdAt).toLocaleString('id-ID')}
                </p>
              </div>
              <span
                className={`font-black tabular-nums ${
                  item.type === 'earn' ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {item.delta >= 0 ? `+${item.delta}` : item.delta} Coin
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
