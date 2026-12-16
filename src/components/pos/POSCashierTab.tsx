import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bluetooth,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FileDown,
  Gift,
  Layers,
  Lock,
  Maximize2,
  MessageCircle,
  Minus,
  PauseCircle,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingBag,
  Sparkles,
  Split,
  Tag,
  Trash2,
  UserCheck,
  Wallet,
  X
} from 'lucide-react';
import {
  POSBundle,
  POSCartItem,
  POSCustomer,
  POSPaymentMethod,
  POSProduct,
  POSPromo,
  POSSettings,
  POSShift,
  POSSplitPaymentLine,
  POSTransaction
} from '../../types/pos';
import { rupiah } from '../../utils/formatters';
import { POSCatalogCardItem, POSProductCard } from './POSProductCard';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { POSThermalReceipt } from './POSThermalReceipt';
import {
  buildWhatsAppReceiptText,
  buildWhatsAppReceiptUrl,
  getConnectedPrinterName,
  printReceiptViaBluetooth
} from '../../utils/escPosPrinter';
import { exportThermalReceiptPDF } from '../../utils/posReceiptPrint';
import { usePOS } from '../../context/POSContext';

interface POSCashierTabProps {
  products: POSProduct[];
  bundles: POSBundle[];
  promos: POSPromo[];
  customers: POSCustomer[];
  settings: POSSettings;
  activeShift: POSShift | null;
  cart: POSCartItem[];
  onChangeCart: React.Dispatch<React.SetStateAction<POSCartItem[]>>;
  onOpenShift: (cashierName: string, openingCash: number) => Promise<void>;
  onCompleteSale: (params: {
    items: POSCartItem[];
    customer: POSCustomer | null;
    tierDiscount: number;
    promoDiscount: number;
    promoName?: string;
    pointsRedeemed: number;
    pointsDiscount: number;
    pointsEarned: number;
    subtotal: number;
    total: number;
    totalHpp: number;
    paymentMethod: POSPaymentMethod;
    splitPayments?: POSSplitPaymentLine[];
    billLabel?: string;
    cashPaid: number;
    changeAmount: number;
  }) => Promise<POSTransaction>;
  onPrintReceipt: (tx: POSTransaction) => void;
}

const PAGE_SIZE = 24;

export const POSCashierTab: React.FC<POSCashierTabProps> = ({
  products,
  bundles,
  promos,
  customers,
  settings,
  activeShift,
  cart,
  onChangeCart,
  onOpenShift,
  onCompleteSale,
  onPrintReceipt
}) => {
  const {
    activeStaff,
    can,
    isPluginEnabled,
    heldBills,
    holdCurrentBill,
    resumeHeldBill,
    deleteHeldBill
  } = usePOS();

  const canTransact = can('transact');
  const canManageShift = can('manageShift');
  const loyaltyEnabled = isPluginEnabled('loyalty');
  const multiUnitEnabled = isPluginEnabled('multi_unit');
  const imeiEnabled = isPluginEnabled('imei_serial');
  const splitJoinEnabled = isPluginEnabled('split_join_bill');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Checkout state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucherCode, setAppliedVoucherCode] = useState('');
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<POSPaymentMethod>('Tunai');
  const [cashPaidInput, setCashPaidInput] = useState<string>('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Split / Join Bill Plugin States
  const [splitMode, setSplitMode] = useState(false);
  const [splitSecondMethod, setSplitSecondMethod] = useState<POSPaymentMethod>('QRIS');
  const [splitFirstAmountInput, setSplitFirstAmountInput] = useState('');
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [holdLabelInput, setHoldLabelInput] = useState('');
  const [heldListOpen, setHeldListOpen] = useState(false);

  // Quick Shift Modal
  const [quickShiftOpen, setQuickShiftOpen] = useState(false);
  const [shiftCashierName, setShiftCashierName] = useState(activeStaff.name || 'Kasir Utama');
  const [shiftOpeningCash, setShiftOpeningCash] = useState('200000');

  // Post-Checkout Receipt Modal
  const [completedTx, setCompletedTx] = useState<POSTransaction | null>(null);
  const [waPhoneOverride, setWaPhoneOverride] = useState('');
  const [receiptCopied, setReceiptCopied] = useState(false);
  const [btStatusMsg, setBtStatusMsg] = useState('');
  const [isBtPrinting, setIsBtPrinting] = useState(false);
  const [qrisModalOpen, setQrisModalOpen] = useState(false);

  useEffect(() => {
    setShiftCashierName(activeStaff.name || 'Kasir');
  }, [activeStaff.name]);

  // 150ms debounced search for smooth 60 FPS typing on mobile
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
      setVisibleCount(PAGE_SIZE);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!feedbackBanner) return;
    const t = window.setTimeout(() => setFeedbackBanner(null), 3500);
    return () => window.clearTimeout(t);
  }, [feedbackBanner]);

  const productMap = useMemo(() => {
    const m = new Map<string, POSProduct>();
    for (const p of products) m.set(p.id, p);
    return m;
  }, [products]);

  const computeBundleAvailableStock = useCallback(
    (bundle: POSBundle): number => {
      if (!bundle.items || bundle.items.length === 0) return 0;
      let minAvailable = Infinity;
      for (const comp of bundle.items) {
        const prod = productMap.get(comp.productId);
        if (!prod || comp.qty <= 0) return 0;
        const possible = Math.floor(prod.stock / comp.qty);
        if (possible < minAvailable) minAvailable = possible;
      }
      return Number.isFinite(minAvailable) ? Math.max(0, minAvailable) : 0;
    },
    [productMap]
  );

  const computeBundleHpp = useCallback(
    (bundle: POSBundle): number => {
      return bundle.items.reduce((sum, comp) => {
        const prod = productMap.get(comp.productId);
        return sum + (prod ? prod.hpp * comp.qty : 0);
      }, 0);
    },
    [productMap]
  );

  const catalogItems = useMemo<POSCatalogCardItem[]>(() => {
    const prodCards: POSCatalogCardItem[] = products.map((p) => ({
      key: `prod_${p.id}`,
      kind: 'product',
      refId: p.id,
      name: p.name,
      sku: p.sku || p.barcode || '-',
      category: p.category || 'Umum',
      price: Number(p.price) || 0,
      stock: Number(p.stock) || 0,
      minStock: Number(p.minStock) || 0,
      unit: p.unit || 'Pcs',
      imageDataUrl: p.imageDataUrl
    }));

    const bundleCards: POSCatalogCardItem[] = bundles
      .filter((b) => b.isActive)
      .map((b) => ({
        key: `bundle_${b.id}`,
        kind: 'bundle',
        refId: b.id,
        name: b.name,
        sku: b.sku || b.barcode || 'COMBO',
        category: 'Bundling',
        price: Number(b.price) || 0,
        stock: computeBundleAvailableStock(b),
        minStock: 2,
        unit: 'Paket'
      }));

    return [...bundleCards, ...prodCards];
  }, [products, bundles, computeBundleAvailableStock]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Semua']);
    if (bundles.some((b) => b.isActive)) set.add('Bundling');
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [products, bundles]);

  const filteredItems = useMemo(() => {
    return catalogItems.filter((item) => {
      if (selectedCategory !== 'Semua' && item.category !== selectedCategory) return false;
      if (!debouncedQuery) return true;
      return (
        item.name.toLowerCase().includes(debouncedQuery) ||
        item.sku.toLowerCase().includes(debouncedQuery) ||
        item.category.toLowerCase().includes(debouncedQuery)
      );
    });
  }, [catalogItems, selectedCategory, debouncedQuery]);

  const pagedItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cart) map.set(c.key, c.qty);
    return map;
  }, [cart]);

  const getMaxAllowedForItem = useCallback(
    (item: POSCartItem): number => {
      if (item.kind === 'product') {
        const prod = productMap.get(item.refId);
        const mult = Math.max(1, item.unitConversion || 1);
        return prod ? Math.floor(Math.max(0, prod.stock) / mult) : 0;
      }
      if (item.kind === 'bundle') {
        const b = bundles.find((itemB) => itemB.id === item.refId);
        return b ? computeBundleAvailableStock(b) : 0;
      }
      return 999;
    },
    [productMap, bundles, computeBundleAvailableStock]
  );

  const handleAddItem = useCallback(
    (card: POSCatalogCardItem) => {
      if (!canTransact) {
        setFeedbackBanner({
          type: 'error',
          text: `Akun ${activeStaff.role} hanya dapat melihat katalog (tidak diizinkan melakukan transaksi kasir).`
        });
        return;
      }
      onChangeCart((prev) => {
        const existing = prev.find((i) => i.key === card.key);
        if (existing) {
          const maxStock = getMaxAllowedForItem(existing);
          if (existing.qty >= maxStock) return prev;
          return prev.map((i) => (i.key === card.key ? { ...i, qty: i.qty + 1 } : i));
        }

        if (card.stock <= 0) return prev;

        if (card.kind === 'bundle') {
          const bundle = bundles.find((b) => b.id === card.refId);
          if (!bundle) return prev;
          return [
            ...prev,
            {
              key: card.key,
              kind: 'bundle',
              refId: bundle.id,
              name: bundle.name,
              sku: bundle.sku,
              price: bundle.price,
              hpp: computeBundleHpp(bundle),
              qty: 1,
              unitName: 'Paket',
              unitConversion: 1,
              bundleComponents: bundle.items
            }
          ];
        }

        const prod = productMap.get(card.refId);
        if (!prod) return prev;
        return [
          ...prev,
          {
            key: card.key,
            kind: 'product',
            refId: prod.id,
            name: prod.name,
            sku: prod.sku,
            price: prod.price,
            hpp: prod.hpp,
            qty: 1,
            unitName: prod.unit || 'Pcs',
            unitConversion: 1
          }
        ];
      });
    },
    [
      activeStaff.role,
      bundles,
      canTransact,
      computeBundleHpp,
      getMaxAllowedForItem,
      onChangeCart,
      productMap
    ]
  );

  const handleIncItem = useCallback(
    (key: string) => {
      onChangeCart((prev) =>
        prev.map((i) => {
          if (i.key !== key) return i;
          const maxStock = getMaxAllowedForItem(i);
          return i.qty < maxStock ? { ...i, qty: i.qty + 1 } : i;
        })
      );
    },
    [onChangeCart, getMaxAllowedForItem]
  );

  const handleDecItem = useCallback(
    (key: string) => {
      onChangeCart((prev) =>
        prev
          .map((i) => (i.key === key ? { ...i, qty: i.qty - 1 } : i))
          .filter((i) => i.qty > 0)
      );
    },
    [onChangeCart]
  );

  const handleChangeCartItemUnit = (key: string, unitName: string) => {
    onChangeCart((prev) =>
      prev.map((item) => {
        if (item.key !== key || item.kind !== 'product') return item;
        const prod = productMap.get(item.refId);
        if (!prod) return item;
        if (unitName === (prod.unit || 'Pcs')) {
          return {
            ...item,
            unitName: prod.unit || 'Pcs',
            unitConversion: 1,
            price: prod.price,
            hpp: prod.hpp
          };
        }
        const opt = prod.multiUnits?.find((u) => u.name === unitName);
        if (!opt) return item;
        return {
          ...item,
          unitName: opt.name,
          unitConversion: Math.max(1, opt.conversion),
          price: opt.price,
          hpp: prod.hpp * Math.max(1, opt.conversion)
        };
      })
    );
  };

  const handleChangeCartItemImei = (key: string, imei: string) => {
    onChangeCart((prev) =>
      prev.map((item) => (item.key === key ? { ...item, imeiSerial: imei } : item))
    );
  };

  const handleBarcodeLookup = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim().toLowerCase();
      if (!code) return;

      const matchedProd = products.find(
        (p) => p.barcode?.toLowerCase() === code || p.sku?.toLowerCase() === code
      );
      if (matchedProd) {
        if (matchedProd.stock <= 0) {
          setFeedbackBanner({ type: 'error', text: `Stok "${matchedProd.name}" sedang habis.` });
          return;
        }
        handleAddItem({
          key: `prod_${matchedProd.id}`,
          kind: 'product',
          refId: matchedProd.id,
          name: matchedProd.name,
          sku: matchedProd.sku,
          category: matchedProd.category,
          price: matchedProd.price,
          stock: matchedProd.stock,
          minStock: matchedProd.minStock,
          unit: matchedProd.unit,
          imageDataUrl: matchedProd.imageDataUrl
        });
        setSearchInput('');
        setFeedbackBanner({ type: 'success', text: `Ditambahkan ke keranjang: ${matchedProd.name}` });
        return;
      }

      const matchedBundle = bundles.find(
        (b) =>
          b.isActive &&
          (b.barcode?.toLowerCase() === code || b.sku?.toLowerCase() === code)
      );
      if (matchedBundle) {
        const bStock = computeBundleAvailableStock(matchedBundle);
        if (bStock <= 0) {
          setFeedbackBanner({
            type: 'error',
            text: `Stok bahan untuk paket "${matchedBundle.name}" habis.`
          });
          return;
        }
        handleAddItem({
          key: `bundle_${matchedBundle.id}`,
          kind: 'bundle',
          refId: matchedBundle.id,
          name: matchedBundle.name,
          sku: matchedBundle.sku,
          category: 'Bundling',
          price: matchedBundle.price,
          stock: bStock,
          minStock: 2,
          unit: 'Paket'
        });
        setSearchInput('');
        setFeedbackBanner({
          type: 'success',
          text: `Paket ditambahkan: ${matchedBundle.name}`
        });
        return;
      }

      setFeedbackBanner({
        type: 'error',
        text: `Barcode / SKU "${rawCode}" tidak ditemukan di cabang aktif.`
      });
    },
    [products, bundles, handleAddItem, computeBundleAvailableStock]
  );

  // Totals & Discounts Calculation
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );
  const totalQty = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);
  const totalHpp = useMemo(
    () => cart.reduce((sum, item) => sum + item.hpp * item.qty, 0),
    [cart]
  );

  const tierDiscount = useMemo(() => {
    if (!loyaltyEnabled || !selectedCustomer || subtotal <= 0) return 0;
    const pct =
      selectedCustomer.tier === 'VIP'
        ? settings.vipDiscountPct
        : selectedCustomer.tier === 'Reseller'
        ? settings.resellerDiscountPct
        : 0;
    return Math.round((subtotal * pct) / 100);
  }, [loyaltyEnabled, selectedCustomer, subtotal, settings.vipDiscountPct, settings.resellerDiscountPct]);

  const activePromoCalc = useMemo(() => {
    if (subtotal <= 0) return { discount: 0, name: undefined as string | undefined };
    const computeValue = (promo: POSPromo) => {
      if (subtotal < promo.minSpend) return 0;
      return promo.discountType === 'percent'
        ? Math.round((subtotal * promo.discountValue) / 100)
        : Math.min(subtotal, promo.discountValue);
    };

    if (appliedVoucherCode) {
      const voucher = promos.find(
        (p) =>
          p.isActive &&
          p.type === 'voucher' &&
          p.code?.toUpperCase() === appliedVoucherCode.toUpperCase()
      );
      if (voucher) {
        const val = computeValue(voucher);
        if (val > 0) return { discount: val, name: `${voucher.name} (${voucher.code})` };
      }
    }

    let bestVal = 0;
    let bestName: string | undefined;
    for (const promo of promos) {
      if (!promo.isActive || promo.type !== 'auto_min_spend') continue;
      const val = computeValue(promo);
      if (val > bestVal) {
        bestVal = val;
        bestName = promo.name;
      }
    }
    return { discount: bestVal, name: bestName };
  }, [promos, subtotal, appliedVoucherCode]);

  const afterDiscounts = Math.max(0, subtotal - tierDiscount - activePromoCalc.discount);

  const pointValue = Math.max(1, settings.pointRedeemValue || 100);
  const maxRedeemablePoints = useMemo(() => {
    if (!loyaltyEnabled || !selectedCustomer || selectedCustomer.points <= 0 || afterDiscounts <= 0) {
      return 0;
    }
    const pointsNeededToZero = Math.floor(afterDiscounts / pointValue);
    return Math.min(selectedCustomer.points, pointsNeededToZero);
  }, [loyaltyEnabled, selectedCustomer, afterDiscounts, pointValue]);

  const pointsRedeemed = loyaltyEnabled && useLoyaltyPoints ? maxRedeemablePoints : 0;
  const pointsDiscount = pointsRedeemed * pointValue;
  const finalTotal = Math.max(0, afterDiscounts - pointsDiscount);
  const pointsEarned =
    loyaltyEnabled && selectedCustomer && settings.pointsEarnPerSpend > 0
      ? Math.floor(finalTotal / settings.pointsEarnPerSpend)
      : 0;

  const splitFirstAmount = Math.min(finalTotal, Math.max(0, Number(splitFirstAmountInput) || 0));
  const splitSecondAmount = Math.max(0, finalTotal - splitFirstAmount);

  const parsedCashPaid =
    paymentMethod === 'Tunai' && !splitMode ? Number(cashPaidInput) || 0 : finalTotal;
  const changeAmount =
    paymentMethod === 'Tunai' && !splitMode ? Math.max(0, parsedCashPaid - finalTotal) : 0;

  const qrisCfg = settings.qrisConfig;
  const hasCustomQrisData = Boolean(
    qrisCfg?.imageDataUrl ||
      qrisCfg?.merchantName?.trim() ||
      qrisCfg?.nmid?.trim() ||
      qrisCfg?.providerName?.trim()
  );
  const isQrisActiveInPayment =
    paymentMethod === 'QRIS' || (splitMode && splitJoinEnabled && splitSecondMethod === 'QRIS');
  const qrisAmountToPay =
    splitMode && splitJoinEnabled
      ? paymentMethod === 'QRIS'
        ? splitFirstAmount
        : splitSecondAmount
      : finalTotal;

  const handleApplyVoucher = () => {
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setAppliedVoucherCode('');
      return;
    }
    const found = promos.find(
      (p) => p.isActive && p.type === 'voucher' && p.code?.toUpperCase() === code
    );
    if (!found) {
      setFeedbackBanner({ type: 'error', text: `Kode voucher "${code}" tidak ditemukan atau nonaktif.` });
      return;
    }
    if (subtotal < found.minSpend) {
      setFeedbackBanner({
        type: 'error',
        text: `Minimal belanja ${rupiah(found.minSpend)} untuk voucher ${code}.`
      });
      return;
    }
    setAppliedVoucherCode(code);
    setFeedbackBanner({ type: 'success', text: `Voucher "${code}" berhasil diterapkan!` });
  };

  const handleCheckout = async () => {
    if (!canTransact || cart.length === 0) return;

    if (imeiEnabled) {
      const missingImeiItem = cart.find((item) => {
        if (item.kind !== 'product') return false;
        const prod = productMap.get(item.refId);
        return prod?.requiresImei && !item.imeiSerial?.trim();
      });
      if (missingImeiItem) {
        setFeedbackBanner({
          type: 'error',
          text: `Produk "${missingImeiItem.name}" wajib diisi nomor IMEI / Serial Number terlebih dahulu.`
        });
        return;
      }
    }

    if (!splitMode && paymentMethod === 'Tunai' && parsedCashPaid < finalTotal) {
      setFeedbackBanner({
        type: 'error',
        text: `Nominal uang tunai kurang dari total tagihan (${rupiah(finalTotal)}).`
      });
      return;
    }

    if (splitMode && splitFirstAmount <= 0) {
      setFeedbackBanner({
        type: 'error',
        text: 'Masukkan nominal pembayaran pertama untuk Split Bayar.'
      });
      return;
    }

    setIsCheckingOut(true);
    try {
      const splitLines: POSSplitPaymentLine[] | undefined = splitMode
        ? [
            { method: paymentMethod, amount: splitFirstAmount },
            { method: splitSecondMethod, amount: splitSecondAmount }
          ]
        : undefined;

      const tx = await onCompleteSale({
        items: cart,
        customer: selectedCustomer,
        tierDiscount,
        promoDiscount: activePromoCalc.discount,
        promoName: activePromoCalc.name,
        pointsRedeemed,
        pointsDiscount,
        pointsEarned,
        subtotal,
        total: finalTotal,
        totalHpp,
        paymentMethod,
        splitPayments: splitLines,
        cashPaid: parsedCashPaid,
        changeAmount
      });

      setCompletedTx(tx);
      setWaPhoneOverride(tx.customerPhone || '');
      setReceiptCopied(false);
      setBtStatusMsg('');
      setMobileCartOpen(false);
      setQrisModalOpen(false);
      setAppliedVoucherCode('');
      setVoucherInput('');
      setUseLoyaltyPoints(false);
      setCashPaidInput('');
      setSplitMode(false);
      setSplitFirstAmountInput('');
      setPaymentMethod('Tunai');
    } catch (err: any) {
      setFeedbackBanner({
        type: 'error',
        text: err?.message || 'Gagal menyelesaikan transaksi.'
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleBluetoothPrint = async () => {
    if (!completedTx) return;
    setIsBtPrinting(true);
    setBtStatusMsg('');
    try {
      const name = await printReceiptViaBluetooth(completedTx, settings);
      setBtStatusMsg(`Struk terkirim ke ${name}`);
    } catch (err: any) {
      setBtStatusMsg(err?.message || 'Gagal mencetak via Bluetooth.');
    } finally {
      setIsBtPrinting(false);
    }
  };

  const renderCartBody = () => (
    <div className="flex flex-col h-full">
      {/* Customer & Held Bills Header */}
      <div className="p-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
            <ShoppingBag className="w-4 h-4 text-emerald-600" />
            <span>Keranjang ({totalQty} Item)</span>
          </div>
          <div className="flex items-center gap-1">
            {splitJoinEnabled && cart.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHoldLabelInput(`Nota #${heldBills.length + 1}`);
                  setHoldModalOpen(true);
                }}
                className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300 flex items-center gap-1 cursor-pointer"
              >
                <PauseCircle className="w-3.5 h-3.5" /> Hold
              </button>
            )}
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeCart([])}
                className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Kosongkan
              </button>
            )}
          </div>
        </div>

        {/* Held Bills Bar (Split / Join Bill Plugin) */}
        {splitJoinEnabled && heldBills.length > 0 && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setHeldListOpen((p) => !p)}
              className="w-full min-h-[38px] px-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 text-xs font-bold flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                {heldBills.length} Nota Tersimpan (Split/Join Bill)
              </span>
              <span className="text-[10px] underline">{heldListOpen ? 'Tutup' : 'Lihat'}</span>
            </button>

            {heldListOpen && (
              <div className="space-y-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 max-h-40 overflow-y-auto">
                {heldBills.map((hb) => (
                  <div
                    key={hb.id}
                    className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 p-2 rounded-lg text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{hb.label}</p>
                      <p className="text-[10px] text-slate-400">
                        {hb.items.reduce((s, i) => s + i.qty, 0)} item
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          resumeHeldBill(hb.id, 'replace');
                          setHeldListOpen(false);
                        }}
                        className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Buka
                      </button>
                      {cart.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            resumeHeldBill(hb.id, 'join');
                            setHeldListOpen(false);
                          }}
                          className="px-2 py-1 rounded-md bg-sky-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Join
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteHeldBill(hb.id)}
                        className="p-1 text-rose-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Customer Selector */}
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={selectedCustomerId}
            onChange={(e) => {
              setSelectedCustomerId(e.target.value);
              setUseLoyaltyPoints(false);
            }}
            aria-label="Pilih Pelanggan Member"
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
          >
            <option value="">Pelanggan Umum (Non-Member)</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {loyaltyEnabled ? `${c.name} [${c.tier}] — ${c.points} Poin` : c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cart Items List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[38vh] lg:max-h-[34vh]">
        {cart.length === 0 ? (
          <div className="py-10 text-center text-slate-400 space-y-2">
            <ShoppingBag className="w-9 h-9 mx-auto opacity-40" />
            <p className="text-xs font-semibold">Belum ada item dipilih.</p>
            <p className="text-[11px]">Ketuk kartu produk atau scan barcode.</p>
          </div>
        ) : (
          cart.map((item) => {
            const prod = item.kind === 'product' ? productMap.get(item.refId) : undefined;
            const hasMultiUnits = multiUnitEnabled && prod?.multiUnits && prod.multiUnits.length > 0;
            const showImeiField = imeiEnabled && item.kind === 'product';

            return (
              <div
                key={item.key}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {rupiah(item.price)} × {item.qty} {item.unitName || ''} ={' '}
                      <b className="text-slate-800 dark:text-slate-200">
                        {rupiah(item.price * item.qty)}
                      </b>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDecItem(item.key)}
                      aria-label={`Kurangi ${item.name}`}
                      className="min-h-[40px] min-w-[40px] rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-black tabular-nums text-slate-900 dark:text-white">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleIncItem(item.key)}
                      aria-label={`Tambah ${item.name}`}
                      className="min-h-[40px] min-w-[40px] rounded-lg bg-[#059669] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {(hasMultiUnits || showImeiField) && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700">
                    {hasMultiUnits && prod && (
                      <select
                        value={item.unitName || prod.unit || 'Pcs'}
                        onChange={(e) => handleChangeCartItemUnit(item.key, e.target.value)}
                        className="min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-[11px] font-bold"
                      >
                        <option value={prod.unit || 'Pcs'}>
                          {prod.unit || 'Pcs'} ({rupiah(prod.price)})
                        </option>
                        {prod.multiUnits!.map((mu) => (
                          <option key={mu.name} value={mu.name}>
                            {mu.name} (×{mu.conversion} = {rupiah(mu.price)})
                          </option>
                        ))}
                      </select>
                    )}
                    {showImeiField && (
                      <input
                        type="text"
                        value={item.imeiSerial || ''}
                        onChange={(e) => handleChangeCartItemImei(item.key, e.target.value)}
                        placeholder={
                          prod?.requiresImei ? 'IMEI / SN (Wajib) *' : 'IMEI / SN (opsional)'
                        }
                        className="flex-1 min-w-[140px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-[11px] font-mono outline-none"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Voucher, Loyalty, Payment & Checkout Summary */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 space-y-3">
        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={voucherInput}
              onChange={(e) => setVoucherInput(e.target.value)}
              placeholder="Kode voucher promo..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-3 text-base sm:text-xs font-semibold text-slate-800 dark:text-white outline-none focus:border-emerald-500 uppercase"
            />
          </div>
          <button
            type="button"
            onClick={handleApplyVoucher}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            Pakai
          </button>
        </div>

        {/* Loyalty Points Redemption (only when Loyalty Plugin is active) */}
        {loyaltyEnabled && selectedCustomer && selectedCustomer.points > 0 && (
          <label className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2 cursor-pointer">
            <div className="flex items-center gap-2 text-xs">
              <Gift className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <span className="font-bold text-amber-900 dark:text-amber-200 block">
                  Tukar {maxRedeemablePoints} Poin Member
                </span>
                <span className="text-[10px] text-amber-700 dark:text-amber-300">
                  Hemat {rupiah(maxRedeemablePoints * pointValue)} (Saldo: {selectedCustomer.points} poin)
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              checked={useLoyaltyPoints}
              onChange={(e) => setUseLoyaltyPoints(e.target.checked)}
              className="w-5 h-5 accent-emerald-600 cursor-pointer"
            />
          </label>
        )}

        {/* Payment Method Selector + Split Bill option */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">Metode Pembayaran</span>
            {splitJoinEnabled && (
              <button
                type="button"
                onClick={() => setSplitMode((p) => !p)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
                  splitMode
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Split className="w-3 h-3" /> Split Bayar
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(['Tunai', 'QRIS', 'Transfer', 'Debit'] as POSPaymentMethod[]).map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => {
                  setPaymentMethod(method);
                  if (
                    method === 'QRIS' &&
                    (qrisCfg?.enabled ?? true) &&
                    qrisCfg?.autoOpenModalOnSelect &&
                    hasCustomQrisData &&
                    cart.length > 0
                  ) {
                    setQrisModalOpen(true);
                  }
                }}
                className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  paymentMethod === method
                    ? 'bg-[#059669] text-white border-[#059669] shadow-2xs'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {method}
              </button>
            ))}
          </div>
        </div>

        {/* Split Payment Inputs */}
        {splitMode && splitJoinEnabled ? (
          <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold block mb-1">
                  Nominal {paymentMethod} (Rp)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={splitFirstAmountInput}
                  onChange={(e) => setSplitFirstAmountInput(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[38px] rounded-lg border border-sky-300 bg-white dark:bg-slate-900 px-2.5 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold block mb-1">Metode Kedua</label>
                <select
                  value={splitSecondMethod}
                  onChange={(e) => {
                    const nextM = e.target.value as POSPaymentMethod;
                    setSplitSecondMethod(nextM);
                    if (
                      nextM === 'QRIS' &&
                      (qrisCfg?.enabled ?? true) &&
                      qrisCfg?.autoOpenModalOnSelect &&
                      hasCustomQrisData &&
                      cart.length > 0
                    ) {
                      setQrisModalOpen(true);
                    }
                  }}
                  className="w-full min-h-[38px] rounded-lg border border-sky-300 bg-white dark:bg-slate-900 px-2 font-bold"
                >
                  {(['Tunai', 'QRIS', 'Transfer', 'Debit'] as POSPaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-between font-bold text-sky-900 dark:text-sky-200 tabular-nums">
              <span>Sisa ({splitSecondMethod}):</span>
              <span>{rupiah(splitSecondAmount)}</span>
            </div>
          </div>
        ) : (
          paymentMethod === 'Tunai' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  value={cashPaidInput}
                  onChange={(e) => setCashPaidInput(e.target.value)}
                  placeholder={`Nominal diterima (min ${rupiah(finalTotal)})`}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-base sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setCashPaidInput(String(finalTotal))}
                  className="min-h-[44px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-extrabold cursor-pointer shrink-0"
                >
                  Uang Pas
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[10000, 20000, 50000, 100000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashPaidInput(String((Number(cashPaidInput) || 0) + amt))}
                    className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer tabular-nums"
                  >
                    +{amt / 1000}rb
                  </button>
                ))}
              </div>
            </div>
          )
        )}

        {/* Custom QRIS Payment Card */}
        {isQrisActiveInPayment &&
          (qrisCfg?.enabled ?? true) &&
          (qrisCfg?.showOnCheckout ?? true) && (
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
              {hasCustomQrisData ? (
                <div className="flex items-center gap-3">
                  {qrisCfg?.imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setQrisModalOpen(true)}
                      aria-label="Perbesar gambar QRIS"
                      className="no-dark-adapt w-16 h-16 rounded-xl bg-white border border-slate-200 p-1 shrink-0 overflow-hidden cursor-pointer flex items-center justify-center"
                    >
                      <img
                        src={qrisCfg.imageDataUrl}
                        alt={qrisCfg.merchantName || 'QRIS Toko'}
                        referrerPolicy="no-referrer"
                        className="max-w-full max-h-full w-auto h-auto object-contain block"
                      />
                    </button>
                  )}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                      {qrisCfg?.merchantName?.trim() || settings.storeName}
                    </p>
                    {(qrisCfg?.providerName || qrisCfg?.nmid) && (
                      <p className="text-[11px] text-slate-500 truncate font-mono">
                        {[qrisCfg?.providerName, qrisCfg?.nmid].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      Nominal QRIS: {rupiah(qrisAmountToPay)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQrisModalOpen(true)}
                    className="min-h-[40px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Perbesar</span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Gambar QRIS toko belum diunggah. Transaksi QRIS tetap tercatat normal, atau unggah QRIS Anda di tab <b>Laporan &amp; Setting → Struk &amp; Sync</b>.
                </p>
              )}
            </div>
          )}

        {/* Totals Breakdown */}
        <div className="space-y-1 text-xs pt-1 border-t border-slate-200 dark:border-slate-800 tabular-nums">
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>Subtotal</span>
            <span>{rupiah(subtotal)}</span>
          </div>
          {tierDiscount > 0 && (
            <div className="flex justify-between text-emerald-600 font-semibold">
              <span>Diskon {selectedCustomer?.tier}</span>
              <span>-{rupiah(tierDiscount)}</span>
            </div>
          )}
          {activePromoCalc.discount > 0 && (
            <div className="flex justify-between text-emerald-600 font-semibold">
              <span className="truncate max-w-[180px]">{activePromoCalc.name}</span>
              <span>-{rupiah(activePromoCalc.discount)}</span>
            </div>
          )}
          {pointsDiscount > 0 && (
            <div className="flex justify-between text-amber-600 font-semibold">
              <span>Tukar {pointsRedeemed} Poin</span>
              <span>-{rupiah(pointsDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline text-base font-black text-slate-900 dark:text-white pt-1">
            <span>Total Tagihan</span>
            <span className="text-emerald-600 dark:text-emerald-400">{rupiah(finalTotal)}</span>
          </div>
          {!splitMode && paymentMethod === 'Tunai' && parsedCashPaid > 0 && (
            <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>Kembalian</span>
              <span>{rupiah(changeAmount)}</span>
            </div>
          )}
        </div>

        {feedbackBanner?.type === 'error' && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-200 flex items-center justify-between gap-2">
            <span>{feedbackBanner.text}</span>
            {!splitMode && paymentMethod === 'Tunai' && parsedCashPaid < finalTotal && (
              <button
                type="button"
                onClick={() => {
                  setCashPaidInput(String(finalTotal));
                  setFeedbackBanner(null);
                }}
                className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
              >
                Isi Uang Pas
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={!canTransact || cart.length === 0 || isCheckingOut}
          onClick={handleCheckout}
          className="w-full min-h-[48px] rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-black text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <CreditCard className="w-4 h-4" />
          <span>
            {!canTransact
              ? `Terkunci (${activeStaff.role})`
              : isCheckingOut
              ? 'Menyimpan...'
              : `Bayar • ${rupiah(finalTotal)}`}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-36 md:pb-24 lg:pb-6">
      {!canTransact && (
        <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Akun aktif <b>{activeStaff.name} ({activeStaff.role})</b> tidak memiliki akses transaksi kasir. Gunakan menu <b>Produk &amp; Promo</b> untuk mengelola stok atau ganti akun ke Kasir/Owner.
          </span>
        </div>
      )}

      {/* Shift Bar & Feedback */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              activeShift ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <div className="text-xs min-w-0">
            {activeShift ? (
              <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                Shift Aktif: {activeShift.cashierName} • Modal {rupiah(activeShift.openingCash)}
              </p>
            ) : (
              <p className="font-bold text-amber-700 dark:text-amber-300">
                Belum Buka Shift (Transaksi tetap bisa dicatat)
              </p>
            )}
          </div>
        </div>
        {!activeShift && canManageShift && (
          <button
            type="button"
            onClick={() => setQuickShiftOpen(true)}
            className="min-h-[40px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5" /> Buka Shift Kasir
          </button>
        )}
      </div>

      {feedbackBanner && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="min-h-[32px] min-w-[32px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Responsive POS Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchInput.trim()) {
                    e.preventDefault();
                    handleBarcodeLookup(searchInput);
                  }
                }}
                placeholder="Cari nama produk atau scan barcode / SKU..."
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-10 text-base sm:text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 shadow-2xs"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Bersihkan pencarian"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              title="Scan Barcode dengan Kamera HP"
              className="min-h-[46px] px-3.5 sm:px-4 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
            >
              <QrCode className="w-5 h-5" />
              <span className="hidden sm:inline">Scan Barcode</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer shrink-0 flex items-center gap-1 ${
                  selectedCategory === cat
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {cat === 'Bundling' && <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
                {cat}
              </button>
            ))}
          </div>

          {pagedItems.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-slate-400 space-y-2">
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                Produk belum tersedia di cabang ini
              </p>
              <p className="text-xs">
                Tambahkan produk di tab &quot;Produk &amp; Promo&quot; atau pindah cabang dari header atas.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
              {pagedItems.map((item) => (
                <POSProductCard
                  key={item.key}
                  item={item}
                  cartQty={cartQtyMap.get(item.key) || 0}
                  onAdd={handleAddItem}
                  onInc={handleIncItem}
                  onDec={handleDecItem}
                />
              ))}
            </div>
          )}

          {filteredItems.length > visibleCount && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="min-h-[44px] px-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:border-emerald-500 cursor-pointer shadow-2xs"
              >
                Muat Lebih Banyak ({filteredItems.length - visibleCount} tersisa)
              </button>
            </div>
          )}
        </div>

        {/* Desktop Persistent Cart Panel */}
        <div className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-[88px] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          {renderCartBody()}
        </div>
      </div>

      {/* Mobile Sticky Floating Cart Bar */}
      {totalQty > 0 && (
        <div className="lg:hidden fixed left-3 right-3 bottom-[74px] z-30">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white shadow-xl shadow-emerald-950/25 flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="text-xs sm:text-sm font-black truncate tabular-nums">
                {totalQty} Item • {rupiah(finalTotal)}
              </span>
            </div>
            <span className="text-xs font-extrabold bg-white text-emerald-700 px-3 py-1.5 rounded-xl shrink-0">
              Lihat Keranjang
            </span>
          </button>
        </div>
      )}

      {/* Mobile Bottom Sheet Cart Drawer */}
      {mobileCartOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="lg:hidden fixed inset-0 z-[90] bg-slate-950/60 flex items-end">
            <div className="w-full max-h-[92dvh] bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Checkout Transaksi
                </h3>
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  aria-label="Tutup keranjang"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderCartBody()}</div>
            </div>
          </div>,
          document.body
        )}

      {/* Hold Bill Modal */}
      {holdModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Simpan Nota Sementara (Hold Bill)
            </h4>
            <input
              type="text"
              value={holdLabelInput}
              onChange={(e) => setHoldLabelInput(e.target.value)}
              placeholder="Contoh: Meja 4 / Pak Budi"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setHoldModalOpen(false)}
                className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await holdCurrentBill(holdLabelInput, selectedCustomerId || undefined);
                  setHoldModalOpen(false);
                }}
                className="min-h-[44px] rounded-xl bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
              >
                Simpan Nota
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Open Shift Modal */}
      {quickShiftOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Buka Shift Kasir
              </h3>
              <button
                type="button"
                onClick={() => setQuickShiftOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Kasir
                </label>
                <input
                  type="text"
                  value={shiftCashierName}
                  onChange={(e) => setShiftCashierName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Modal Awal Laci Kas (Rp)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={shiftOpeningCash}
                  onChange={(e) => setShiftOpeningCash(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500 tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onOpenShift(shiftCashierName.trim() || activeStaff.name, Number(shiftOpeningCash) || 0);
                  setQuickShiftOpen(false);
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#059669] text-white font-black text-sm cursor-pointer"
              >
                Mulai Shift Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Checkout Receipt & WhatsApp Modal */}
      {completedTx &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[95] bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-lg max-h-[92dvh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden shadow-2xl pb-[env(safe-area-inset-bottom)]">
              <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                      Pembayaran Berhasil • Struk Transaksi
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono truncate">
                      {completedTx.invoiceNo} · {completedTx.paymentMethod}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCompletedTx(null)}
                  aria-label="Tutup struk"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto space-y-4">
                <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 tabular-nums">
                  <div>
                    <span className="block text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      Total Dibayar
                    </span>
                    <span className="text-base font-black text-emerald-800 dark:text-emerald-200">
                      {rupiah(completedTx.total)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      {completedTx.paymentMethod === 'Tunai' ? 'Kembalian' : 'Metode'}
                    </span>
                    <span className="text-base font-black text-emerald-800 dark:text-emerald-200">
                      {completedTx.paymentMethod === 'Tunai'
                        ? rupiah(completedTx.changeAmount)
                        : completedTx.paymentMethod}
                    </span>
                  </div>
                </div>

                <POSThermalReceipt tx={completedTx} settings={settings} compact />

                {btStatusMsg && (
                  <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 text-center">
                    {btStatusMsg}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Kirim Struk ke WhatsApp Pelanggan
                  </label>
                  <div className="flex flex-wrap sm:flex-nowrap gap-2">
                    <input
                      type="tel"
                      value={waPhoneOverride}
                      onChange={(e) => setWaPhoneOverride(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="flex-1 min-w-[140px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                    />
                    <a
                      href={buildWhatsAppReceiptUrl(completedTx, settings, waPhoneOverride)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" /> Kirim WA
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            buildWhatsAppReceiptText(completedTx, settings)
                          );
                          setReceiptCopied(true);
                          window.setTimeout(() => setReceiptCopied(false), 2500);
                        } catch {
                          setReceiptCopied(false);
                        }
                      }}
                      title="Salin teks struk"
                      className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {receiptCopied ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isBtPrinting}
                    onClick={handleBluetoothPrint}
                    className="min-h-[46px] rounded-xl bg-slate-900 dark:bg-slate-700 hover:opacity-90 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 px-3"
                  >
                    <Bluetooth className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="truncate">
                      {isBtPrinting
                        ? 'Mencetak...'
                        : getConnectedPrinterName()
                        ? `BT: ${getConnectedPrinterName()}`
                        : 'Bluetooth'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onPrintReceipt(completedTx)}
                    className="min-h-[46px] rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer px-3"
                  >
                    <Printer className="w-4 h-4 shrink-0" />
                    <span>Cetak Struk ({settings.paperWidth})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportThermalReceiptPDF(completedTx, settings)}
                    className="min-h-[46px] rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer px-3"
                  >
                    <FileDown className="w-4 h-4 shrink-0" />
                    <span>PDF ({settings.paperWidth})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setCompletedTx(null)}
                  className="w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-extrabold cursor-pointer"
                >
                  Selesai • Transaksi Baru
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Customer-Facing QRIS Payment Modal */}
      {qrisModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setQrisModalOpen(false);
            }}
            className="fixed inset-0 z-[94] bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div className="w-full sm:max-w-sm max-h-[92dvh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
              <div className="overflow-y-auto p-4 sm:p-5 space-y-3.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-black text-slate-900 dark:text-white truncate">
                      {qrisCfg?.merchantName?.trim() || settings.storeName}
                    </h3>
                    {(qrisCfg?.providerName || qrisCfg?.nmid) && (
                      <p className="text-xs text-slate-500 font-mono truncate">
                        {[qrisCfg?.providerName, qrisCfg?.nmid].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setQrisModalOpen(false)}
                    aria-label="Tutup tampilan QRIS"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center">
                  <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    Total Tagihan QRIS
                  </p>
                  <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                    {rupiah(qrisAmountToPay)}
                  </p>
                </div>

                <div className="no-dark-adapt w-full max-w-[260px] h-[220px] sm:h-[260px] mx-auto bg-white rounded-2xl border border-slate-200 p-2.5 flex items-center justify-center overflow-hidden">
                  {qrisCfg?.imageDataUrl ? (
                    <img
                      src={qrisCfg.imageDataUrl}
                      alt={qrisCfg.merchantName || 'QRIS Pembayaran'}
                      referrerPolicy="no-referrer"
                      className="max-w-full max-h-full w-auto h-auto object-contain block"
                    />
                  ) : (
                    <div className="text-center space-y-2 p-4">
                      <QrCode className="w-12 h-12 text-slate-300 mx-auto" />
                      <p className="text-xs font-semibold text-slate-500">
                        Gambar QRIS belum diunggah. Gunakan detail merchant di atas untuk pembayaran.
                      </p>
                    </div>
                  )}
                </div>

                {qrisCfg?.instructionNote && (
                  <p className="text-xs text-center text-slate-600 dark:text-slate-300 leading-relaxed">
                    {qrisCfg.instructionNote}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!canTransact || cart.length === 0 || isCheckingOut}
                    onClick={async () => {
                      setQrisModalOpen(false);
                      await handleCheckout();
                    }}
                    className="w-full min-h-[46px] rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isCheckingOut ? 'Menyimpan...' : 'Sudah Dibayar • Selesaikan Transaksi'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrisModalOpen(false)}
                    className="w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeLookup}
      />
    </div>
  );
};
