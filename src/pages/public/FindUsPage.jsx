import { useEffect, useState } from 'react';
import {
  Ambulance,
  BedDouble,
  Building2,
  Clock,
  Compass,
  Cpu,
  Layers,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import axiosClient, { isNetworkOrOfflineError } from '../../api/axiosClient';
import {
  AMBULANCES_MOCK,
  DIAGNOSTIC_MACHINES_MOCK,
  FIND_US_MOCK,
  SEHAT_CARD_DISEASES_MOCK,
  WARDS_BEDS_MOCK,
} from '../../data/mockData';

export default function FindUsPage() {
  const [searchParams] = useSearchParams();
  const highlightedMachine = searchParams.get('machine') || '';
  const highlightedBed = searchParams.get('bed') || '';
  const highlightedAmbulance = searchParams.get('ambulance') || '';
  const highlightedSehat = searchParams.get('sehat') || '';

  const [findUsData, setFindUsData] = useState(FIND_US_MOCK);
  const [machines, setMachines] = useState(DIAGNOSTIC_MACHINES_MOCK);
  const [activeCampusId, setActiveCampusId] = useState('islamabad');
  const [dispatchAlert, setDispatchAlert] = useState('');

  useEffect(() => {
    let active = true;
    const loadPublicInfo = async () => {
      try {
        const [findRes, machRes] = await Promise.all([
          axiosClient.get('/api/public/find-us'),
          axiosClient.get('/api/machines'),
        ]);
        if (!active) return;
        if (findRes?.data?.floors) {
          setFindUsData({
            ...FIND_US_MOCK,
            ...findRes.data,
            campuses: FIND_US_MOCK.campuses.map((mockCampus, idx) => ({
              ...mockCampus,
              ...(findRes.data.campuses?.[idx] || {}),
            })),
          });
        }
        if (Array.isArray(machRes?.data?.machines) && machRes.data.machines.length > 0) {
          setMachines(machRes.data.machines);
        }
      } catch (error) {
        if (!isNetworkOrOfflineError(error)) {
          // Keep default structured hospital directory
        }
      }
    };
    loadPublicInfo();
    return () => {
      active = false;
    };
  }, []);

  const campuses = findUsData.campuses || FIND_US_MOCK.campuses;
  const activeCampus =
    campuses.find((c) => c.id === activeCampusId) || campuses[0];

  const handleEmergencyCallNotice = () => {
    setDispatchAlert(
      `24/7 Emergency Control Room connected — Dial ${findUsData.emergency_ambulance_hotline} for immediate GPS ambulance dispatch.`
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header Hero Strip */}
      <section className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-cyan-300 mb-2">
                Hospital Campuses, Floor Directory & 24/7 Emergency Access
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Find SmartHMS Medical Centers
              </h1>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                {findUsData.address}
              </p>
            </div>

            <div
              id="emergency"
              className="bg-slate-800/90 border border-slate-700 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4 shrink-0"
            >
              <div>
                <p className="text-xs font-semibold text-red-300">
                  24/7 Emergency Ambulance Hotline
                </p>
                <p className="font-mono text-xl font-bold text-white mt-0.5 tabular-nums">
                  {findUsData.emergency_ambulance_hotline}
                </p>
                <p className="font-mono text-xs text-slate-300 mt-0.5 tabular-nums">
                  UAN: {findUsData.uan_number}
                </p>
              </div>
              <a
                href="tel:+92518441122"
                onClick={handleEmergencyCallNotice}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Ambulance className="w-4 h-4" aria-hidden="true" />
                <span>Call 24/7 Ambulance</span>
              </a>
            </div>
          </div>

          {dispatchAlert && (
            <div
              role="status"
              className="mt-4 bg-teal-950/90 border border-teal-700 rounded-lg px-4 py-2.5 text-xs text-cyan-200"
            >
              {dispatchAlert}
            </div>
          )}
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Campus Selector + Interactive Map Card + OPD Timings */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Campus Locations & OPD Hours
                </h2>
                <div
                  className="inline-flex p-1 bg-slate-100 rounded-lg"
                  role="tablist"
                  aria-label="Select hospital campus"
                >
                  {campuses.map((campus) => {
                    const key = campus.id || campus.name;
                    const active = key === activeCampusId || activeCampus.name === campus.name;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveCampusId(campus.id || 'islamabad')}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {campus.name.includes('Islamabad') ? 'Islamabad' : 'Lahore'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4">
                <div className="pt-3 border-t border-slate-100">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-display text-sm font-bold text-slate-900">
                        {activeCampus.name}
                      </p>
                      <p className="text-xs text-slate-700 mt-1">
                        {activeCampus.address}
                      </p>
                      {activeCampus.landmark && (
                        <p className="text-xs text-slate-500 mt-1">
                          {activeCampus.landmark}
                        </p>
                      )}
                      <p className="font-mono text-xs font-semibold text-teal-800 mt-2 tabular-nums">
                        Direct Desk: {activeCampus.phone}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4 space-y-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Clock className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    <span>Outpatient & Emergency Timings</span>
                  </div>
                  <p>{findUsData.opd_timings?.regular}</p>
                  <p>{findUsData.opd_timings?.sunday}</p>
                  <p className="font-semibold text-teal-800">
                    {findUsData.opd_timings?.emergency}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap gap-3">
              <Link
                to="/doctors"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Browse Consultants</span>
              </Link>
              <a
                href={`tel:${activeCampus.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Call Reception</span>
              </a>
            </div>
          </div>

          {/* Interactive Campus Map Schematic Card */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Interactive Campus Map & Gate Access
                </h2>
                <p className="text-xs text-slate-600">
                  {activeCampus.name} · GPS Coordinates:{' '}
                  <span className="font-mono tabular-nums">
                    {activeCampus.coordinates?.lat?.toFixed(4)}° N,{' '}
                    {activeCampus.coordinates?.lng?.toFixed(4)}° E
                  </span>
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800">
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>Ambulance Gate A Open 24/7</span>
              </span>
            </div>

            <div className="relative rounded-xl border border-slate-200 bg-slate-900 text-white p-5 overflow-hidden">
              <svg
                viewBox="0 0 640 240"
                className="w-full h-52 sm:h-56"
                role="img"
                aria-label={`Interactive campus schematic for ${activeCampus.name}`}
              >
                {/* Road grid */}
                <rect x="0" y="0" width="640" height="240" rx="12" fill="#0f172a" />
                <line x1="0" y1="196" x2="640" y2="196" stroke="#334155" strokeWidth="18" />
                <line x1="0" y1="196" x2="640" y2="196" stroke="#64748b" strokeWidth="1" strokeDasharray="8 8" />
                <line x1="92" y1="0" x2="92" y2="240" stroke="#1e293b" strokeWidth="12" />

                {/* Main Hospital Building Blocks */}
                <rect x="135" y="34" width="140" height="122" rx="8" fill="#134e4a" stroke="#2dd4bf" strokeWidth="1.5" />
                <text x="205" y="72" textAnchor="middle" fill="#ccfbf1" fontSize="12" fontWeight="700">
                  WING A · 1ST FL
                </text>
                <text x="205" y="92" textAnchor="middle" fill="#99f6e4" fontSize="10">
                  ICU &amp; Emergency
                </text>
                <text x="205" y="110" textAnchor="middle" fill="#f87171" fontSize="10" fontWeight="600">
                  Gate 1 (1122 Bay)
                </text>

                <rect x="295" y="34" width="145" height="122" rx="8" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
                <text x="367" y="72" textAnchor="middle" fill="#e0f2fe" fontSize="12" fontWeight="700">
                  WING B · 2ND FL
                </text>
                <text x="367" y="92" textAnchor="middle" fill="#bae6fd" fontSize="10">
                  MRI / CT &amp; Wards
                </text>
                <text x="367" y="110" textAnchor="middle" fill="#94a3b8" fontSize="10">
                  In-House Pharmacy
                </text>

                <rect x="460" y="34" width="145" height="122" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
                <text x="532" y="72" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="700">
                  TOWER C · 3RD FL
                </text>
                <text x="532" y="92" textAnchor="middle" fill="#cbd5e1" fontSize="10">
                  OPD Clinics &amp; Rooms
                </text>
                <text x="532" y="110" textAnchor="middle" fill="#34d399" fontSize="10">
                  Sehat Card Counter
                </text>

                {/* Entrance pin */}
                <circle cx="205" cy="176" r="7" fill="#ef4444" />
                <text x="220" y="180" fill="#fca5a5" fontSize="10" fontWeight="600">
                  Emergency Entrance
                </text>
                <circle cx="367" cy="176" r="7" fill="#14b8a6" />
                <text x="382" y="180" fill="#5eead4" fontSize="10" fontWeight="600">
                  Main OPD Lobby &amp; Pharmacy
                </text>
              </svg>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  <span>{activeCampus.address}</span>
                </span>
                <span className="text-cyan-300 font-medium">
                  Free Patient Shuttle &amp; Wheelchairs at Gate 2
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Floor Directory (1st, 2nd, 3rd Floor) */}
        <section id="floors" className="scroll-mt-24">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                Hospital Floor Directory
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Live ward zones across First, Second, and Third Floors.
              </p>
            </div>
            {highlightedBed && (
              <p className="text-xs font-semibold text-teal-800">
                Highlighted Bed: <span className="font-mono">{highlightedBed}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(findUsData.floors || []).map((fl) => {
              const matchingBed = highlightedBed
                ? WARDS_BEDS_MOCK.find(
                    (b) =>
                      b.bed_number.toLowerCase() === highlightedBed.toLowerCase() &&
                      b.floor_name === fl.floor
                  )
                : null;
              return (
                <article
                  key={fl.floor}
                  className={`bg-white border rounded-xl p-6 flex flex-col justify-between ${
                    matchingBed ? 'border-teal-600 ring-2 ring-teal-500/20' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                        <Layers className="w-4 h-4" aria-hidden="true" />
                        <span>{fl.floor}</span>
                      </span>
                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        {fl.available_beds}/{fl.total_beds} Beds Free
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 mb-2">
                      {fl.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed mb-4">
                      {fl.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1.5">
                    {(fl.wings || []).map((wing) => (
                      <div key={wing} className="text-xs font-medium text-slate-800">
                        · {wing}
                      </div>
                    ))}
                    {matchingBed && (
                      <div className="pt-2 text-xs font-semibold text-teal-800">
                        <BedDouble className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
                        {matchingBed.bed_number} (Room {matchingBed.room_number} · {matchingBed.status})
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Diagnostic Machines & Sehat Card Panel */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div
            id="diagnostics"
            className="lg:col-span-6 scroll-mt-24 bg-white border border-slate-200 rounded-xl p-6"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800 mb-1">
              <Cpu className="w-4 h-4" aria-hidden="true" />
              <span>Radiology & Diagnostic Equipment</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 mb-4">
              MRI, CT Scan & Diagnostic Machines
            </h2>
            <div className="divide-y divide-slate-100">
              {machines.map((m) => {
                const isMatch =
                  highlightedMachine &&
                  m.machine_name.toLowerCase().includes(highlightedMachine.toLowerCase());
                return (
                  <div
                    key={m.id}
                    className={`py-3 px-2 rounded-lg flex items-center justify-between gap-4 ${
                      isMatch ? 'bg-indigo-50' : ''
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {m.machine_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Room {m.room_no} · {m.is_available ? 'Available Today' : 'Maintenance'}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                      PKR {Number(m.fee).toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            id="sehat-desk"
            className="lg:col-span-6 scroll-mt-24 bg-white border border-slate-200 rounded-xl p-6"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 mb-1">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Qaumi Sehat Sahulat Panel</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 mb-4">
              Approved Sehat Card Procedures
            </h2>
            <div className="divide-y divide-slate-100">
              {SEHAT_CARD_DISEASES_MOCK.map((d) => {
                const isMatch =
                  highlightedSehat &&
                  d.disease_or_operation_name
                    .toLowerCase()
                    .includes(highlightedSehat.toLowerCase());
                return (
                  <div
                    key={d.id}
                    className={`py-3 px-2 rounded-lg flex items-center justify-between gap-4 ${
                      isMatch ? 'bg-emerald-50' : ''
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {d.disease_or_operation_name}
                      </p>
                      <p className="text-xs text-slate-500">{d.department}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-emerald-800 tabular-nums shrink-0">
                      Up to PKR {Number(d.coverage_limit).toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {highlightedAmbulance && (
          <section className="bg-white border border-red-200 rounded-xl p-5">
            <h2 className="font-display text-base font-bold text-slate-900 mb-2">
              Ambulance Fleet Unit: {highlightedAmbulance}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {AMBULANCES_MOCK.map((amb) => (
                <div
                  key={amb.id}
                  className={`p-3 rounded-lg border ${
                    amb.vehicle_no.toLowerCase() === highlightedAmbulance.toLowerCase()
                      ? 'border-red-400 bg-red-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <p className="font-mono font-bold text-slate-900">{amb.vehicle_no}</p>
                  <p className="text-slate-700 mt-0.5">{amb.driver_name}</p>
                  <p className="font-mono text-slate-600 mt-0.5 tabular-nums">{amb.driver_phone}</p>
                  <p className="capitalize font-semibold text-red-800 mt-1">
                    {amb.status.replace('_', ' ')}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
