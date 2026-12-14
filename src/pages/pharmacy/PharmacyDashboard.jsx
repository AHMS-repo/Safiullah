import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  Package,
  PackageCheck,
  Pill,
  Plus,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import axiosClient, { isNetworkOrOfflineError } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import {
  PHARMACY_INVENTORY_MOCK,
  PRESCRIPTIONS_QUEUE_MOCK,
} from '../../data/mockData';
import {
  computePharmacistDashboardKPIs,
  dispensePrescriptionLocally,
  enrichPrescriptionsQueue,
  filterPharmacyInventory,
} from '../../utils/hmsHelpers';

const STORAGE_INVENTORY_KEY = 'smarthms_pharmacy_inventory_v1';
const STORAGE_PRESCRIPTIONS_KEY = 'smarthms_pharmacy_prescriptions_v1';

const INVENTORY_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'in_stock', label: 'In Stock' },
  { id: 'low_stock', label: 'Low Stock < 10' },
  { id: 'out_of_stock', label: 'Out of Stock' },
];

function readLocalList(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalList(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function formatPkr(amount) {
  const num = Number(amount) || 0;
  return `PKR ${num.toLocaleString('en-PK', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getDispenseStatusMeta(status) {
  switch (status) {
    case 'dispensed':
      return {
        label: 'Fully Dispensed',
        icon: CheckCircle2,
        classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    case 'partial_external':
      return {
        label: 'Partially Dispensed — External Purchase Required',
        icon: AlertTriangle,
        classes: 'bg-orange-50 text-orange-800 border-orange-200',
      };
    default:
      return {
        label: 'Pending Dispense',
        icon: Clock,
        classes: 'bg-amber-50 text-amber-800 border-amber-200',
      };
  }
}

export default function PharmacyDashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const initialTabFromRoute = useMemo(() => {
    if (location.pathname.startsWith('/pharmacy/inventory')) {
      return 'inventory';
    }
    return 'queue';
  }, [location.pathname]);

  const [activeTab, setActiveTab] = useState(initialTabFromRoute);

  useEffect(() => {
    if (location.pathname.startsWith('/pharmacy/inventory')) {
      setActiveTab('inventory');
    } else if (location.pathname.startsWith('/pharmacy/prescriptions')) {
      setActiveTab('queue');
    }
  }, [location.pathname]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [dispensingId, setDispensingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [errorBanner, setErrorBanner] = useState('');

  const [inventory, setInventory] = useState(() =>
    readLocalList(STORAGE_INVENTORY_KEY, PHARMACY_INVENTORY_MOCK)
  );
  const [rawPrescriptions, setRawPrescriptions] = useState(() =>
    readLocalList(STORAGE_PRESCRIPTIONS_KEY, PRESCRIPTIONS_QUEUE_MOCK)
  );
  const [serverKpis, setServerKpis] = useState(null);

  // Stock Manager search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [inventoryFilter, setInventoryFilter] = useState('all');

  // Add Medicine Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    medicine_name: '',
    generic_name: '',
    stock_quantity: '50',
    unit_price: '',
    in_stock: true,
  });
  const [addError, setAddError] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);

  // Restock / Edit Modal
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [editForm, setEditForm] = useState({
    stock_quantity: '0',
    unit_price: '0',
    in_stock: true,
  });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadPharmacyData = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorBanner('');

      try {
        const [kpiRes, queueRes, invRes] = await Promise.all([
          axiosClient.get('/api/pharmacy/dashboard'),
          axiosClient.get('/api/pharmacy/prescriptions-queue'),
          axiosClient.get('/api/pharmacy/inventory'),
        ]);

        setServerKpis(kpiRes.data);
        setRawPrescriptions(queueRes.data?.prescriptions || []);
        setInventory(invRes.data?.items || []);
        setOfflineFallback(false);
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          setOfflineFallback(true);
          setServerKpis(null);
        } else {
          setErrorBanner(
            err?.response?.data?.detail ||
              'Failed to load Clinical Pharmacy data from server.'
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    loadPharmacyData(false);
  }, [loadPharmacyData]);

  useEffect(() => {
    if (offlineFallback) {
      writeLocalList(STORAGE_INVENTORY_KEY, inventory);
      writeLocalList(STORAGE_PRESCRIPTIONS_KEY, rawPrescriptions);
    }
  }, [inventory, rawPrescriptions, offlineFallback]);

  const kpis = useMemo(() => {
    if (!offlineFallback && serverKpis) {
      return serverKpis;
    }
    return computePharmacistDashboardKPIs(
      inventory,
      rawPrescriptions,
      user?.name || 'Clinical Pharmacist Zain'
    );
  }, [offlineFallback, serverKpis, inventory, rawPrescriptions, user?.name]);

  const prescriptionsQueue = useMemo(() => {
    if (!offlineFallback) {
      return rawPrescriptions;
    }
    return enrichPrescriptionsQueue(rawPrescriptions, inventory);
  }, [offlineFallback, rawPrescriptions, inventory]);

  const filteredInventory = useMemo(
    () => filterPharmacyInventory(inventory, searchQuery, inventoryFilter),
    [inventory, searchQuery, inventoryFilter]
  );

  const handleTabSwitch = (nextTab) => {
    setActiveTab(nextTab);
    if (nextTab === 'inventory' && location.pathname !== '/pharmacy/inventory') {
      navigate('/pharmacy/inventory', { replace: true });
    } else if (
      nextTab === 'queue' &&
      location.pathname !== '/pharmacy/prescriptions' &&
      location.pathname !== '/pharmacy/dashboard'
    ) {
      navigate('/pharmacy/dashboard', { replace: true });
    }
  };

  const handleDispensePrescription = async (prescriptionId) => {
    setDispensingId(prescriptionId);
    setErrorBanner('');

    try {
      const response = await axiosClient.post(
        `/api/pharmacy/dispense/${prescriptionId}`,
        {}
      );
      const data = response.data;
      setNotice({
        type: 'success',
        title: `Prescription #${prescriptionId} Dispensed`,
        message: `Status: ${
          getDispenseStatusMeta(data.dispense_status).label
        }. Pharmacy bill of ${formatPkr(
          data.pharmacy_bill_amount
        )} synced to Receptionist Billing.`,
      });
      await loadPharmacyData(true);
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        const outcome = dispensePrescriptionLocally(
          prescriptionId,
          rawPrescriptions,
          inventory,
          user?.name || 'Clinical Pharmacist Zain',
          user?.id || 5
        );
        if (!outcome.success) {
          setErrorBanner(outcome.error || 'Unable to dispense prescription.');
        } else {
          setInventory(outcome.updatedInventory);
          setRawPrescriptions(outcome.updatedPrescriptions);
          setNotice({
            type: 'success',
            title: `Prescription #${prescriptionId} Dispensed`,
            message: `Status: ${
              getDispenseStatusMeta(outcome.result.dispense_status).label
            }. Pharmacy bill of ${formatPkr(
              outcome.result.pharmacy_bill_amount
            )} calculated & stock updated.`,
          });
        }
      } else {
        setErrorBanner(
          err?.response?.data?.detail ||
            `Could not dispense prescription #${prescriptionId}.`
        );
      }
    } finally {
      setDispensingId(null);
    }
  };

  const handleAddMedicineSubmit = async (e) => {
    e.preventDefault();
    setAddError('');

    const medName = addForm.medicine_name.trim();
    const genericName = addForm.generic_name.trim();
    const stockQty = Number(addForm.stock_quantity);
    const unitPrice = Number(addForm.unit_price);

    if (medName.length < 2) {
      setAddError('Medicine name must be at least 2 characters.');
      return;
    }
    if (genericName.length < 2) {
      setAddError('Generic name must be at least 2 characters.');
      return;
    }
    if (!Number.isInteger(stockQty) || stockQty < 0) {
      setAddError('Stock quantity must be a whole number (0 or more).');
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      setAddError('Unit price must be greater than 0 PKR.');
      return;
    }

    const payload = {
      medicine_name: medName,
      generic_name: genericName,
      stock_quantity: stockQty,
      unit_price: unitPrice,
      in_stock: Boolean(addForm.in_stock) && stockQty > 0,
    };

    setSavingAdd(true);
    try {
      const response = await axiosClient.post('/api/pharmacy/inventory', payload);
      setNotice({
        type: 'success',
        title: 'Medicine Added',
        message: `${response.data.medicine_name} added to In-House Pharmacy Inventory (${response.data.stock_quantity} units).`,
      });
      setShowAddModal(false);
      setAddForm({
        medicine_name: '',
        generic_name: '',
        stock_quantity: '50',
        unit_price: '',
        in_stock: true,
      });
      await loadPharmacyData(true);
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        const duplicate = inventory.some(
          (item) =>
            item.medicine_name.toLowerCase() === medName.toLowerCase()
        );
        if (duplicate) {
          setAddError(
            'A medicine with this exact name already exists in inventory.'
          );
          setSavingAdd(false);
          return;
        }
        const nextId =
          inventory.length > 0
            ? Math.max(...inventory.map((m) => Number(m.id) || 0)) + 1
            : 1;
        const created = { id: nextId, ...payload };
        setInventory((prev) =>
          [...prev, created].sort((a, b) =>
            a.medicine_name.localeCompare(b.medicine_name)
          )
        );
        setNotice({
          type: 'success',
          title: 'Medicine Added',
          message: `${created.medicine_name} added to In-House Pharmacy Inventory (${created.stock_quantity} units).`,
        });
        setShowAddModal(false);
        setAddForm({
          medicine_name: '',
          generic_name: '',
          stock_quantity: '50',
          unit_price: '',
          in_stock: true,
        });
      } else {
        setAddError(
          err?.response?.data?.detail || 'Failed to add new medicine.'
        );
      }
    } finally {
      setSavingAdd(false);
    }
  };

  const openEditModal = (med) => {
    setEditingMedicine(med);
    setEditForm({
      stock_quantity: String(med.stock_quantity ?? 0),
      unit_price: String(med.unit_price ?? 0),
      in_stock: Boolean(med.in_stock),
    });
    setEditError('');
  };

  const handleEditMedicineSubmit = async (e) => {
    e.preventDefault();
    if (!editingMedicine) return;
    setEditError('');

    const stockQty = Number(editForm.stock_quantity);
    const unitPrice = Number(editForm.unit_price);

    if (!Number.isInteger(stockQty) || stockQty < 0) {
      setEditError('Stock quantity must be a whole number (0 or more).');
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      setEditError('Unit price must be greater than 0 PKR.');
      return;
    }

    const payload = {
      stock_quantity: stockQty,
      unit_price: unitPrice,
      in_stock: Boolean(editForm.in_stock) && stockQty > 0,
    };

    setSavingEdit(true);
    try {
      const response = await axiosClient.patch(
        `/api/pharmacy/inventory/${editingMedicine.id}`,
        payload
      );
      setNotice({
        type: 'success',
        title: 'Inventory Updated',
        message: `${response.data.medicine_name} updated to ${response.data.stock_quantity} units at ${formatPkr(response.data.unit_price)}.`,
      });
      setEditingMedicine(null);
      await loadPharmacyData(true);
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        setInventory((prev) =>
          prev.map((item) =>
            item.id === editingMedicine.id ? { ...item, ...payload } : item
          )
        );
        setNotice({
          type: 'success',
          title: 'Inventory Updated',
          message: `${editingMedicine.medicine_name} updated to ${payload.stock_quantity} units at ${formatPkr(payload.unit_price)}.`,
        });
        setEditingMedicine(null);
      } else {
        setEditError(
          err?.response?.data?.detail || 'Failed to update medicine inventory.'
        );
      }
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            In-House Clinical Pharmacy Portal
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Live OPD prescription dispensing queue, automated stock deduction, and formulary control for{' '}
            <span className="font-medium text-slate-900">
              {kpis.pharmacist_name || user?.name}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadPharmacyData(true)}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Queue & Stock'}</span>
        </button>
      </div>

      {/* Confirmation Notice */}
      {notice && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                {notice.title}
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">{notice.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss confirmation message"
            className="p-1 text-emerald-700 hover:text-emerald-950 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Error Alert */}
      {errorBanner && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start justify-between gap-4 text-sm text-red-800"
        >
          <div className="flex items-start gap-2.5">
            <XCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            aria-label="Dismiss error"
            className="p-1 text-red-700 hover:text-red-950 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* A. Top KPI Summary Cards */}
      <section aria-label="Pharmacy KPI Summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-600">
              Pending Prescriptions
            </p>
            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-baseline gap-2.5 mt-3">
            <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
              {kpis.pending_prescriptions_count ?? 0}
            </p>
            {(kpis.pending_prescriptions_count ?? 0) > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                Incoming Orders
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Awaiting clinical dispensing
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-600">Total Medicines</p>
            <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-slate-900 mt-3 tabular-nums">
            {kpis.total_medicines ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Active hospital formulary SKUs
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-600">
              In-Stock Medicines
            </p>
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-emerald-700 mt-3 tabular-nums">
            {kpis.in_stock_count ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Available for immediate issue
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-600">
              Out-of-Stock / Low Alerts
            </p>
            <span className="w-8 h-8 rounded-lg bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-baseline gap-2.5 mt-3">
            <p className="font-display text-2xl font-bold text-red-700 tabular-nums">
              {kpis.out_of_stock_count ?? 0}
            </p>
            <span className="text-xs font-medium text-amber-800 tabular-nums">
              · {(kpis.low_stock_alerts || []).length} below 10 units
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Restock attention required
          </p>
        </div>
      </section>

      {/* Low-Stock Warning Banner */}
      {kpis.low_stock_alerts && kpis.low_stock_alerts.length > 0 && (
        <section
          aria-label="Low stock warning alerts"
          className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle
              className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-950">
                Low-Stock Threshold Alert ({kpis.low_stock_alerts.length}{' '}
                {kpis.low_stock_alerts.length === 1 ? 'medicine' : 'medicines'}{' '}
                below 10 units)
              </p>
              <p className="text-xs text-amber-900 mt-1 leading-relaxed">
                {kpis.low_stock_alerts
                  .map(
                    (m) =>
                      `${m.medicine_name} (${m.stock_quantity} ${
                        m.stock_quantity === 1 ? 'unit' : 'units'
                      })`
                  )
                  .join(' · ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setInventoryFilter('low_stock');
              handleTabSwitch('inventory');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Restock Low Items</span>
          </button>
        </section>
      )}

      {/* Tabs Bar */}
      <div className="border-b border-slate-200">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Clinical Pharmacy views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'queue'}
            onClick={() => handleTabSwitch('queue')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'queue'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <PackageCheck className="w-4 h-4" aria-hidden="true" />
            <span>Incoming Prescriptions</span>
            <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 tabular-nums">
              {prescriptionsQueue.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'inventory'}
            onClick={() => handleTabSwitch('inventory')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'inventory'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Pill className="w-4 h-4" aria-hidden="true" />
            <span>Medicine Stock Manager</span>
            <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 tabular-nums">
              {inventory.length}
            </span>
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading pharmacy data">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
            >
              <div className="h-4 bg-slate-200 rounded w-1/3" />
              <div className="h-3 bg-slate-100 rounded w-2/3" />
              <div className="h-20 bg-slate-100 rounded w-full" />
            </div>
          ))}
        </div>
      ) : activeTab === 'queue' ? (
        /* B. Tab 1 — Incoming Prescriptions & Dispense Queue */
        <section aria-label="Incoming Prescriptions Queue" className="space-y-4">
          {prescriptionsQueue.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <ClipboardList
                className="w-8 h-8 text-slate-400 mx-auto mb-3"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold text-slate-900">
                No Prescriptions in Queue
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                New digital prescriptions issued by OPD doctors will appear here in real time.
              </p>
            </div>
          ) : (
            prescriptionsQueue.map((rx) => {
              const statusMeta = getDispenseStatusMeta(rx.dispense_status);
              const StatusIcon = statusMeta.icon;
              const isPending = rx.dispense_status === 'pending';

              return (
                <article
                  key={rx.prescription_id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  {/* Card Header */}
                  <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded tabular-nums">
                          RX #{rx.prescription_id}
                        </span>
                        <h3 className="font-display text-base font-bold text-slate-900">
                          {rx.patient_name}
                        </h3>
                        {rx.mr_number && (
                          <span className="font-mono text-xs font-semibold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded tabular-nums">
                            {rx.mr_number}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        {rx.patient_phone && (
                          <span className="font-mono tabular-nums">
                            {rx.patient_phone}
                          </span>
                        )}
                        <span>Prescribed by {rx.doctor_name}</span>
                        <span className="tabular-nums">
                          {formatDateTime(rx.created_at)}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold w-fit shrink-0 ${statusMeta.classes}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{statusMeta.label}</span>
                    </div>
                  </div>

                  {/* Diagnosis & Medicines List */}
                  <div className="p-5 space-y-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Clinical Diagnosis
                      </p>
                      <p className="text-sm font-medium text-slate-900 mt-0.5">
                        {rx.diagnosis}
                      </p>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                          <tr>
                            <th scope="col" className="px-4 py-2.5 text-left">
                              Medicine
                            </th>
                            <th scope="col" className="px-4 py-2.5 text-left">
                              Dosage & Meal
                            </th>
                            <th scope="col" className="px-4 py-2.5 text-right">
                              Duration / Qty
                            </th>
                            <th scope="col" className="px-4 py-2.5 text-right">
                              Unit Price
                            </th>
                            <th scope="col" className="px-4 py-2.5 text-left">
                              Hospital Pharmacy Status
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {(rx.medicines_json || []).map((med, idx) => {
                            const isInHouse = Boolean(med.in_hospital_pharmacy);
                            const qtyToShow =
                              med.dispensed_quantity ??
                              med.estimated_quantity ??
                              med.days ??
                              1;
                            return (
                              <tr key={`${rx.prescription_id}-med-${idx}`}>
                                <td className="px-4 py-3 font-medium text-slate-900">
                                  {med.name}
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  <span className="font-mono text-xs text-slate-800 mr-2 tabular-nums">
                                    {med.dosage || '—'}
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    {med.meal_timing || ''}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                                  {med.days ? `${med.days}d` : '—'} · {qtyToShow} units
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                                  {med.unit_price != null
                                    ? formatPkr(med.unit_price)
                                    : '—'}
                                </td>
                                <td className="px-4 py-3">
                                  {isInHouse ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                      <CheckCircle2
                                        className="w-3.5 h-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>Hospital Pharmacy mein Available</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-red-800 border border-red-200">
                                      <XCircle
                                        className="w-3.5 h-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>Mojood Nahi — Bahar se Mangwayein</span>
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Action / Billing Footer */}
                    <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="text-xs text-slate-600">
                        {isPending ? (
                          <span>
                            Only items marked available in hospital stock will be deducted and billed.
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                            <span>
                              Pharmacy Bill:{' '}
                              <strong className="font-mono text-sm text-slate-900 tabular-nums">
                                {formatPkr(rx.pharmacy_bill_amount)}
                              </strong>
                            </span>
                            <span className="text-emerald-700 font-medium">
                              Synced to Receptionist Billing
                            </span>
                            {rx.dispensed_at && (
                              <span className="text-slate-500 tabular-nums">
                                Processed {formatDateTime(rx.dispensed_at)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {isPending && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDispensePrescription(rx.prescription_id)
                          }
                          disabled={dispensingId === rx.prescription_id}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                        >
                          <PackageCheck className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {dispensingId === rx.prescription_id
                              ? 'Dispensing...'
                              : 'Dispense Available Medicines'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      ) : (
        /* C. Tab 2 — In-House Pharmacy Stock Manager */
        <section aria-label="In-House Pharmacy Stock Manager" className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="pharmacy-stock-search" className="sr-only">
                  Search medicine or generic name
                </label>
                <input
                  id="pharmacy-stock-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search medicine or generic name..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Filter medicines by stock status"
              >
                {INVENTORY_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setInventoryFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      inventoryFilter === f.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAddError('');
                setShowAddModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add New Medicine</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredInventory.length === 0 ? (
              <div className="p-10 text-center">
                <Pill
                  className="w-8 h-8 text-slate-400 mx-auto mb-3"
                  aria-hidden="true"
                />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  No Matching Medicines Found
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Adjust your search query or stock filter, or add a new medicine to the hospital formulary.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-left">
                        Medicine Name
                      </th>
                      <th scope="col" className="px-4 py-3 text-left">
                        Generic Formula
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Stock Quantity
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Unit Price
                      </th>
                      <th scope="col" className="px-4 py-3 text-left">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredInventory.map((med) => {
                      const qty = Number(med.stock_quantity) || 0;
                      const isLow = qty < 10;
                      const isAvailable = Boolean(med.in_stock) && qty > 0;

                      return (
                        <tr key={med.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {med.medicine_name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {med.generic_name}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <span
                              className={`font-mono font-semibold tabular-nums ${
                                isLow ? 'text-red-700' : 'text-slate-900'
                              }`}
                            >
                              {qty} units
                            </span>
                            {qty > 0 && qty < 10 && (
                              <span className="ml-2 text-xs font-medium text-amber-800">
                                (Low)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                            {formatPkr(med.unit_price)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {isAvailable ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                <CheckCircle2
                                  className="w-3.5 h-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Available</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-red-800 border border-red-200">
                                <XCircle
                                  className="w-3.5 h-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Out of Stock</span>
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditModal(med)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 hover:text-teal-800 rounded-lg transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>+ Restock / Edit</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Add New Medicine Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-med-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3
                id="add-med-modal-title"
                className="font-display text-base font-bold text-slate-900"
              >
                Add New Medicine to Formulary
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="p-1 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAddMedicineSubmit} className="p-5 space-y-4">
              {addError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {addError}
                </div>
              )}

              <div>
                <label
                  htmlFor="add-med-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Medicine Name
                </label>
                <input
                  id="add-med-name"
                  type="text"
                  required
                  value={addForm.medicine_name}
                  onChange={(e) =>
                    setAddForm((prev) => ({
                      ...prev,
                      medicine_name: e.target.value,
                    }))
                  }
                  placeholder="Tab. Azomax 500mg"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="add-med-generic"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Generic Name
                </label>
                <input
                  id="add-med-generic"
                  type="text"
                  required
                  value={addForm.generic_name}
                  onChange={(e) =>
                    setAddForm((prev) => ({
                      ...prev,
                      generic_name: e.target.value,
                    }))
                  }
                  placeholder="Azithromycin"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="add-med-stock"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Stock Quantity
                  </label>
                  <input
                    id="add-med-stock"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={addForm.stock_quantity}
                    onChange={(e) =>
                      setAddForm((prev) => ({
                        ...prev,
                        stock_quantity: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="add-med-price"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Unit Price (PKR)
                  </label>
                  <input
                    id="add-med-price"
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={addForm.unit_price}
                    onChange={(e) =>
                      setAddForm((prev) => ({
                        ...prev,
                        unit_price: e.target.value,
                      }))
                    }
                    placeholder="85"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addForm.in_stock}
                  onChange={(e) =>
                    setAddForm((prev) => ({
                      ...prev,
                      in_stock: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 text-teal-700 rounded border-slate-300 focus:ring-teal-600"
                />
                <span>Mark available in Hospital Pharmacy (if stock &gt; 0)</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdd}
                  className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {savingAdd ? 'Saving...' : 'Save Medicine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock / Edit Medicine Modal */}
      {editingMedicine && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-med-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3
                  id="edit-med-modal-title"
                  className="font-display text-base font-bold text-slate-900"
                >
                  Restock / Edit Inventory
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {editingMedicine.medicine_name} ({editingMedicine.generic_name})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMedicine(null)}
                aria-label="Close modal"
                className="p-1 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleEditMedicineSubmit} className="p-5 space-y-4">
              {editError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {editError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="edit-med-stock"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Stock Quantity (Units)
                  </label>
                  <div className="flex items-center gap-1">
                    {[20, 50, 100].map((increment) => (
                      <button
                        key={increment}
                        type="button"
                        onClick={() =>
                          setEditForm((prev) => ({
                            ...prev,
                            stock_quantity: String(
                              (Number(prev.stock_quantity) || 0) + increment
                            ),
                            in_stock: true,
                          }))
                        }
                        className="px-2 py-0.5 text-xs font-mono font-medium bg-slate-100 hover:bg-teal-50 hover:text-teal-800 text-slate-700 rounded border border-slate-200 cursor-pointer"
                      >
                        +{increment}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="edit-med-stock"
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={editForm.stock_quantity}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      stock_quantity: e.target.value,
                      in_stock: Number(e.target.value) > 0 ? prev.in_stock : false,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-med-price"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Unit Price (PKR)
                </label>
                <input
                  id="edit-med-price"
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  value={editForm.unit_price}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      unit_price: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.in_stock}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      in_stock: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 text-teal-700 rounded border-slate-300 focus:ring-teal-600"
                />
                <span>Available in Hospital Pharmacy</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMedicine(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {savingEdit ? 'Updating...' : 'Update Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
