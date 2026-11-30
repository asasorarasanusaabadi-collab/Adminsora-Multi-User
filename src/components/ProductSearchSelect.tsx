import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Product } from '../types';
import { Search, ChevronDown, Check, X, Package, AlertCircle } from 'lucide-react';

interface ProductSearchSelectProps {
  products: Product[];
  selectedProductId: number;
  onSelectProduct: (product: Product) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  autoFocus?: boolean;
  helperText?: string;
}

export const ProductSearchSelect: React.FC<ProductSearchSelectProps> = ({
  products,
  selectedProductId,
  onSelectProduct,
  label,
  placeholder = 'Ketik nama / kode produk atau pilih dari daftar...',
  required = false,
  disabled = false,
  className = '',
  helperText
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selectedProduct = useMemo(() => {
    return products.find((p) => p.id === Number(selectedProductId)) || null;
  }, [products, selectedProductId]);

  // Filtered products based on search query
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;

    return products.filter((p) => {
      const name = (p.name || '').toLowerCase();
      const code = (p.code || '').toLowerCase();
      const cat = (p.category || '').toLowerCase();
      const sub = (p.subCategory || '').toLowerCase();
      const pack = (p.pack || '').toLowerCase();
      return (
        name.includes(q) ||
        code.includes(q) ||
        cat.includes(q) ||
        sub.includes(q) ||
        pack.includes(q)
      );
    });
  }, [products, searchQuery]);

  // Reset highlight index when filter changes
  useEffect(() => {
    setHighlightedIndex(0);
  }, [filteredProducts]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        // If query was modified but nothing selected, restore search query display
        if (selectedProduct) {
          setSearchQuery('');
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [selectedProduct]);

  // Scroll active highlighted item into view
  useEffect(() => {
    if (isOpen && listRef.current && listRef.current.children[highlightedIndex]) {
      const item = listRef.current.children[highlightedIndex] as HTMLElement;
      item.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex, isOpen]);

  const handleOpen = () => {
    if (disabled) return;
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleSelect = (product: Product) => {
    onSelectProduct(product);
    setSearchQuery('');
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev < filteredProducts.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : filteredProducts.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (filteredProducts[highlightedIndex]) {
          handleSelect(filteredProducts[highlightedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        setSearchQuery('');
        break;
      case 'Tab':
        setIsOpen(false);
        setSearchQuery('');
        break;
    }
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label className="block font-bold text-slate-700 mb-1 text-xs">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Main Input Box (Searchable Combobox) */}
      <div
        className={`relative flex items-center min-h-[44px] bg-[#fbfdfc] border rounded-xl transition-all shadow-2xs ${
          disabled
            ? 'bg-slate-100 border-slate-200 cursor-not-allowed opacity-60'
            : isOpen
            ? 'border-[#087443] ring-2 ring-[#087443]/15 bg-white'
            : 'border-slate-200 hover:border-slate-300 cursor-text'
        }`}
        onClick={handleOpen}
      >
        <div className="pl-3 text-slate-400">
          <Search className="w-4 h-4" />
        </div>

        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={isOpen ? searchQuery : selectedProduct ? `${selectedProduct.name} (${selectedProduct.code})` : ''}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => {
            if (!isOpen) {
              setIsOpen(true);
              setSearchQuery('');
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={selectedProduct ? `${selectedProduct.name} (${selectedProduct.code})` : placeholder}
          className="w-full min-h-[44px] bg-transparent px-3 py-2 text-base sm:text-xs text-slate-900 font-semibold outline-none placeholder:text-slate-400"
        />

        {/* Selected Product Code Badge (When closed) */}
        {!isOpen && selectedProduct && (
          <div className="hidden sm:flex items-center gap-1.5 mr-2 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[#087443] text-[10px] font-black shrink-0">
            <span>{selectedProduct.code}</span>
            {selectedProduct.pack && (
              <span className="text-emerald-600 font-medium">| {selectedProduct.pack}</span>
            )}
          </div>
        )}

        {/* Clear Search Query Button (When typing) */}
        {isOpen && searchQuery && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSearchQuery('');
              inputRef.current?.focus();
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-md cursor-pointer shrink-0"
            title="Hapus pencarian"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Dropdown Toggle Chevron */}
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            setIsOpen((prev) => !prev);
            if (!isOpen) {
              setSearchQuery('');
              inputRef.current?.focus();
            }
          }}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
          title="Buka / tutup pilihan produk"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#087443]' : ''
            }`}
          />
        </button>
      </div>

      {helperText && !isOpen && (
        <p className="text-[11px] text-slate-500 mt-1">{helperText}</p>
      )}

      {/* Floating Dropdown List Popover */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-100">
          {/* Header Info inside Dropdown */}
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span className="flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#087443]" />
              <span>
                {searchQuery ? (
                  <>
                    Hasil pencarian: <b>{filteredProducts.length}</b> dari {products.length} produk
                  </>
                ) : (
                  <>
                    Daftar Produk Terdaftar (<b>{products.length}</b>)
                  </>
                )}
              </span>
            </span>
            <span className="text-[10px] text-slate-400">Gunakan ↑ ↓ &amp; Enter</span>
          </div>

          {/* Product Items List */}
          <ul
            ref={listRef}
            className="max-h-60 overflow-y-auto divide-y divide-slate-100/70 py-1"
            role="listbox"
          >
            {filteredProducts.length > 0 ? (
              filteredProducts.map((p, idx) => {
                const isSelected = p.id === Number(selectedProductId);
                const isHighlighted = idx === highlightedIndex;

                return (
                  <li
                    key={p.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(p)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`min-h-[44px] px-3.5 py-2.5 cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/80 text-slate-900 font-bold'
                        : isHighlighted
                        ? 'bg-slate-50 text-slate-800'
                        : 'hover:bg-slate-50/80 text-slate-700'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-xs text-slate-900">
                          {p.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-[#087443] font-mono text-[10px] font-bold">
                          {p.code}
                        </span>
                        {p.pack && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                            {p.pack}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2">
                        {p.category && <span>Kategori: {p.category}</span>}
                        {p.shelf && <span>• Masa Simpan: {p.shelf} Hari</span>}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center">
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-[#087443] text-white flex items-center justify-center shadow-2xs">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })
            ) : (
              <li className="p-4 text-center text-xs text-slate-500 space-y-2">
                <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <p>
                  Tidak ada produk yang cocok dengan pencarian{' '}
                  <span className="font-bold text-slate-800">&quot;{searchQuery}&quot;</span>
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[44px] px-3 py-2 text-xs font-bold text-[#087443] hover:underline cursor-pointer"
                >
                  Tampilkan Semua Produk ({products.length})
                </button>
              </li>
            )}
          </ul>

          {/* Quick instructions footer */}
          <div className="px-3.5 py-1.5 bg-slate-50/70 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between">
            <span>💡 Ketik huruf atau angka untuk mencari produk seketika</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="min-h-[44px] px-2.5 hover:text-slate-600 font-bold cursor-pointer flex items-center"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
