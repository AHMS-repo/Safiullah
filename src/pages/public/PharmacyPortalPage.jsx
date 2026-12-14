import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Pill,
  Search,
  XCircle,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axiosClient, { isNetworkOrOfflineError } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { PHARMACY_INVENTORY_MOCK } from '../../data/mockData';
import { filterPharmacyInventory } from '../../utils/hmsHelpers';

const STORAGE_INVENTORY_KEY = 'smarthms_pharmacy_inventory_v1';

const AVAILABILITY_FILTERS = [
  { id: 'all', label: 'All Medicines' },
  { id: 'in_stock', label: 'Available In-House' },
  { id: 'out_of_stock', label: 'Outside Purchase Required' },
];

function readLocalInventory() {
  try {
    const raw = localStorage.getItem(STORAGE_INVENTORY_KEY);
    if (!raw) return PHARMACY_INVENTORY_MOCK;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : PHARMACY_INVENTORY_MOCK;
  } catch {
    return PHARMACY_INVENTORY_MOCK;
  }
}

export default function PharmacyPortalPage() {
  const { user, quickLogin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [inventory, setInventory] = useState(() => readLocalInventory());
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') || '');
  const [filterMode, setFilterMode] = useState('all');
  const [signingInPharmacist, setSigningInPharmacist] = useState(false);

  useEffect(() => {
    const paramQ = searchParams.get('q');
    if (paramQ !== null) {
      setSearchTerm(paramQ);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const fetchInventory = async () => {
      try {
        const res = await axiosClient.get('/api/pharmacy/inventory');
        if (active && Array.isArray(res?.data?.items)) {
          setInventory(res.data.items);
        }
      } catch (error) {
        if (isNetworkOrOfflineError(error) && active) {
          setInventory(readLocalInventory());
        }
      }
    };
    fetchInventory();
    return () => {
      active = false;
    };
  }, []);

  const visibleMedicines = useMemo(
    () => filterPharmacyInventory(inventory, searchTerm, filterMode),
    [inventory, searchTerm, filterMode]
  );

  const inStockCount = useMemo(
    () =>
      inventory.filter((m) => Boolean(m.in_stock) && Number(m.stock_quantity) > 0)
        .length,
    [inventory]
  );

  const handlePharmacistLogin = async () => {
    if (user?.role === 'pharmacist' || user?.role === 'admin') {
      navigate('/pharmacy/dashboard');
      return;
    }
    setSigningInPharmacist(true);
    try {
      const result = await quickLogin('pharmacist');
      if (result.success) {
        navigate('/pharmacy/dashboard');
      } else {
        navigate('/login?role=pharmacist');
      }
    } finally {
      setSigningInPharmacist(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Pharmacy Portal Banner */}
      <section className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-cyan-300 mb-2">
              24/7 In-House Clinical Pharmacy · SmartHMS
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Medicine Availability Checker
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Check live in-house medicine stock and PKR unit prices before visiting the hospital counter, or sign in as Clinical Pharmacist to dispense prescriptions.
            </p>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
            <div>
              <p className="text-xs font-medium text-cyan-300">
                Clinical Pharmacist Access
              </p>
              <p className="font-mono text-xs text-slate-200 mt-0.5">
                pharmacy@smarthms.pk
              </p>
            </div>
            <button
              type="button"
              disabled={signingInPharmacist}
              onClick={handlePharmacistLogin}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-900 bg-cyan-300 hover:bg-cyan-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {signingInPharmacist ? 'Opening Dashboard...' : 'Pharmacist Login'}
              </span>
            </button>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {/* Search & Filter Controls */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search brand or generic medicine (e.g. Panadol, Bisoprolol)..."
              aria-label="Check medicine availability in hospital pharmacy"
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-slate-600 tabular-nums">
              In Stock: <strong className="text-slate-900">{inStockCount}</strong> /{' '}
              {inventory.length}
            </span>
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
              role="tablist"
              aria-label="Filter pharmacy availability"
            >
              {AVAILABILITY_FILTERS.map((f) => {
                const active = filterMode === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilterMode(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Medicines Availability Grid / Table */}
        {visibleMedicines.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <Pill className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
            <p className="font-display font-semibold text-slate-900">
              No medicines matched &ldquo;{searchTerm}&rdquo;
            </p>
            <p className="text-xs text-slate-600 mt-1 mb-4">
              If your prescribed medicine is not listed in the In-House Pharmacy, please purchase it from an external retail pharmacy.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setFilterMode('all');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-lg cursor-pointer"
            >
              Show All Medicines
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <th className="py-3 px-5 font-semibold">Medicine Name</th>
                    <th className="py-3 px-5 font-semibold">Generic Formula</th>
                    <th className="py-3 px-5 font-semibold">Hospital Pharmacy Status</th>
                    <th className="py-3 px-5 font-semibold text-right">Unit Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleMedicines.map((med) => {
                    const available =
                      Boolean(med.in_stock) && Number(med.stock_quantity) > 0;
                    return (
                      <tr key={med.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-5 font-semibold text-slate-900">
                          {med.medicine_name}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600">
                          {med.generic_name}
                        </td>
                        <td className="py-3.5 px-5">
                          {available ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Hospital Pharmacy mein Available</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-red-800 bg-red-50 border border-red-200 rounded-md whitespace-nowrap">
                              <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Mojood Nahi — Bahar se Mangwayein</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          PKR {Number(med.unit_price || 0).toLocaleString('en-PK', {
                            minimumFractionDigits:
                              Number(med.unit_price || 0) % 1 === 0 ? 0 : 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
