import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileText,
  Phone,
  Stethoscope,
  UserPlus,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  ADMIN_ANALYTICS_DATA,
  DOCTORS_DIRECTORY,
  PATIENT_QUEUE_MOCK,
  PATIENT_RECORDS_MOCK,
} from '../../data/mockData';
import { calculateSehatCardCoverage } from '../../utils/hmsHelpers';

export function AdminOverview() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Daily OPD Visits</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {ADMIN_ANALYTICS_DATA.dailyOpdVisits}
          </p>
          <p className="text-xs text-teal-700 mt-1">All 6 outpatient wings active</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Ward Bed Occupancy</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {ADMIN_ANALYTICS_DATA.bedOccupancyPct}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {ADMIN_ANALYTICS_DATA.activeInpatients} admitted patients
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Sehat Card Claims Today</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {ADMIN_ANALYTICS_DATA.sehatCardClaimsToday}
          </p>
          <p className="text-xs text-sky-700 mt-1">Cashless NADRA verified</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Monthly Revenue</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            PKR {(ADMIN_ANALYTICS_DATA.monthlyRevenuePkr / 1000000).toFixed(2)}M
          </p>
          <p className="text-xs text-slate-500 mt-1">Includes Sehat Card pool</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Live Hospital OPD Queue
            </h2>
            <p className="text-xs text-slate-500">
              Real-time MR patient movement across clinical departments
            </p>
          </div>
          <Link
            to="/admin/analytics"
            className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Open Full Analytics
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">MR Number</th>
                <th className="py-2.5 pr-4 font-medium">Patient</th>
                <th className="py-2.5 pr-4 font-medium">Consultant & Assistant</th>
                <th className="py-2.5 pr-4 font-medium">Sehat Card</th>
                <th className="py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PATIENT_QUEUE_MOCK.map((row) => (
                <tr key={row.mr_number} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-teal-800 tabular-nums">
                    {row.mr_number}
                  </td>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-slate-900">{row.patientName}</p>
                    <p className="text-xs text-slate-500">{row.city}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <p className="text-slate-900">{row.doctor}</p>
                    <p className="text-xs text-slate-500">Asst: {row.assistant}</p>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-700">
                    {row.sehatCard ? 'Covered' : 'Self-Pay'}
                  </td>
                  <td className="py-3 text-right text-xs font-medium text-slate-800">
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminAnalytics() {
  return (
    <div className="space-y-6" data-testid="admin-analytics-view">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Department Performance & Sehat Card Reimbursement
        </h2>
        <p className="text-xs text-slate-500 mt-1 mb-5">
          Authorized exclusively for Administrator accounts
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Department</th>
                <th className="py-2.5 pr-4 font-medium text-right">OPD Visits</th>
                <th className="py-2.5 pr-4 font-medium text-right">Consultants</th>
                <th className="py-2.5 pr-4 font-medium text-right">Sehat Card Share</th>
                <th className="py-2.5 font-medium text-right">Monthly Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ADMIN_ANALYTICS_DATA.departmentBreakdown.map((dept) => (
                <tr key={dept.department} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-medium text-slate-900">{dept.department}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700">
                    {dept.visits}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700">
                    {dept.doctors}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-teal-800">
                    {dept.sehatSharePct}%
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums font-medium text-slate-900">
                    PKR {dept.revenuePkr.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminStaffDirectory() {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">
        Hospital Doctor & Assistant Pairings
      </h2>
      <p className="text-xs text-slate-500 mb-5">
        Active specialist rosters and direct assistant extensions
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2.5 pr-4 font-medium">Doctor</th>
              <th className="py-2.5 pr-4 font-medium">Department</th>
              <th className="py-2.5 pr-4 font-medium">Assistant</th>
              <th className="py-2.5 pr-4 font-medium">Assistant Phone</th>
              <th className="py-2.5 font-medium text-right">Fee</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {DOCTORS_DIRECTORY.map((doc) => (
              <tr key={doc.id} className="hover:bg-slate-50">
                <td className="py-3 pr-4 font-medium text-slate-900">{doc.name}</td>
                <td className="py-3 pr-4 text-slate-600">{doc.department}</td>
                <td className="py-3 pr-4 text-slate-800">{doc.assistant.name}</td>
                <td className="py-3 pr-4 font-mono text-xs text-teal-800 tabular-nums">
                  {doc.assistant.phone}
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-slate-900">
                  PKR {doc.feePkr.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SehatCardEstimator({ initialBalance = 845000 }) {
  const [billAmount, setBillAmount] = useState(35000);
  const [covered, setCovered] = useState(true);
  const result = calculateSehatCardCoverage(billAmount, covered, initialBalance);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl">
      <div className="flex items-center gap-2 text-xs font-medium text-teal-800 mb-2">
        <CreditCard className="w-4 h-4" aria-hidden="true" />
        <span>Qaumi Sehat Sahulat Coverage Calculator</span>
      </div>
      <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
        Treatment & Admission Coverage Estimator
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div>
          <label htmlFor="bill-pkr" className="block text-xs font-medium text-slate-700 mb-1">
            Estimated Hospital Bill (PKR)
          </label>
          <input
            id="bill-pkr"
            type="number"
            min="0"
            step="500"
            value={billAmount}
            onChange={(e) => setBillAmount(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
          />
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={covered}
              onChange={(e) => setCovered(e.target.checked)}
              className="w-4 h-4 text-teal-700 rounded border-slate-300"
            />
            <span>Procedure covered under Sehat Card panel</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200">
        <div>
          <p className="text-xs text-slate-500">Sehat Card Pays</p>
          <p className="font-mono text-lg font-bold text-teal-800 tabular-nums mt-0.5">
            PKR {result.coveredPkr.toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Patient Payable</p>
          <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
            PKR {result.patientPayablePkr.toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Remaining Limit</p>
          <p className="font-mono text-lg font-bold text-sky-900 tabular-nums mt-0.5">
            PKR {result.newRemainingPkr.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}

export function DoctorDashboard() {
  const { user } = useAuth();
  const [queue, setQueue] = useState(PATIENT_QUEUE_MOCK);
  const [noteInput, setNoteInput] = useState('');
  const [savedNote, setSavedNote] = useState('');

  const advanceStatus = (mrNumber) => {
    setQueue((prev) =>
      prev.map((item) => {
        if (item.mr_number !== mrNumber) return item;
        const nextStatus =
          item.status === 'Waiting'
            ? 'In Consultation'
            : item.status === 'Checked In'
              ? 'In Consultation'
              : 'Completed';
        return { ...item, status: nextStatus };
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-800">
            {user?.department || 'Cardiology'} · Consultant Desk
          </p>
          <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
            {user?.name}
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Paired Clinical Assistant:{' '}
            <span className="font-medium text-slate-900">
              {user?.assistantName || 'Bilal Ahmed'}
            </span>{' '}
            ·{' '}
            <span className="font-mono text-teal-800">
              {user?.assistantPhone || '+92 300 5412890'}
            </span>
          </p>
        </div>
        <div className="font-mono text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 tabular-nums">
          OPD Room 104 · {queue.filter((q) => q.status !== 'Completed').length} Active Patients
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
          Today&apos;s OPD Queue
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Token / MR</th>
                <th className="py-2.5 pr-4 font-medium">Patient</th>
                <th className="py-2.5 pr-4 font-medium">Slot</th>
                <th className="py-2.5 pr-4 font-medium">Status</th>
                <th className="py-2.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {queue.map((item) => (
                <tr key={item.mr_number} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                    <span className="font-semibold text-slate-900">{item.tokenNo}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-teal-800">{item.mr_number}</span>
                  </td>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-slate-900">{item.patientName}</p>
                    <p className="text-xs text-slate-500">
                      {item.age}y {item.gender} · CNIC {item.cnic}
                    </p>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600 tabular-nums">
                    {item.timeSlot}
                  </td>
                  <td className="py-3 pr-4 text-xs font-medium text-slate-800">
                    {item.status}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      disabled={item.status === 'Completed'}
                      onClick={() => advanceStatus(item.mr_number)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-teal-50 hover:border-teal-300 text-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      {item.status === 'Completed' ? 'Done' : 'Advance Visit'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
          Quick Clinical Prescription Note (MR-1001)
        </h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="e.g. Tab. Amlodipine 5mg OD for 30 days, follow-up ECG"
            className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <button
            type="button"
            onClick={() => {
              if (noteInput.trim()) {
                setSavedNote(noteInput.trim());
                setNoteInput('');
              }
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap cursor-pointer"
          >
            Save to MR-1001
          </button>
        </div>
        {savedNote && (
          <p className="text-xs text-teal-800 mt-3 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Recorded for MR-1001: {savedNote}</span>
          </p>
        )}
      </div>
    </div>
  );
}

export function ReceptionDashboard() {
  const [appointments, setAppointments] = useState(PATIENT_QUEUE_MOCK);
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('Lahore');
  const [newDoctorId, setNewDoctorId] = useState(DOCTORS_DIRECTORY[0].id);

  const handleIssueToken = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const doc = DOCTORS_DIRECTORY.find((d) => d.id === newDoctorId) || DOCTORS_DIRECTORY[0];
    const nextNum = 1001 + appointments.length;
    setAppointments((prev) => [
      {
        mr_number: `MR-${nextNum}`,
        patientName: newName.trim(),
        age: 32,
        gender: 'Male',
        cnic: '35202-0000000-1',
        city: newCity,
        department: doc.department,
        doctor: doc.name,
        assistant: doc.assistant.name,
        tokenNo: `T-0${appointments.length + 20}`,
        timeSlot: 'Walk-In',
        status: 'Checked In',
        sehatCard: true,
        feePkr: doc.feePkr,
      },
      ...prev,
    ]);
    setNewName('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 text-xs font-medium text-teal-800 mb-2">
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>OPD Front Desk Token Counter</span>
        </div>
        <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
          Issue Walk-In OPD Token & MR Entry
        </h2>

        <form onSubmit={handleIssueToken} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Patient full name"
            required
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <input
            type="text"
            value={newCity}
            onChange={(e) => setNewCity(e.target.value)}
            placeholder="City"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <select
            value={newDoctorId}
            onChange={(e) => setNewDoctorId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            {DOCTORS_DIRECTORY.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name} ({doc.department})
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
          >
            Issue OPD Token
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
          Active Front Desk Appointments
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">MR Number</th>
                <th className="py-2.5 pr-4 font-medium">Patient</th>
                <th className="py-2.5 pr-4 font-medium">Doctor & Assistant</th>
                <th className="py-2.5 pr-4 font-medium">Token</th>
                <th className="py-2.5 font-medium text-right">Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.map((row) => (
                <tr key={row.mr_number} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-teal-800 tabular-nums">
                    {row.mr_number}
                  </td>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-slate-900">{row.patientName}</p>
                    <p className="text-xs text-slate-500">{row.city}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <p className="text-slate-900">{row.doctor}</p>
                    <p className="text-xs text-slate-500">Asst: {row.assistant}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-700 tabular-nums">
                    {row.tokenNo}
                  </td>
                  <td className="py-3 text-right font-mono text-xs tabular-nums text-slate-900">
                    PKR {row.feePkr.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function PatientDashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const [selectedDoctorId, setSelectedDoctorId] = useState(
    location.state?.preselectedDoctorId || DOCTORS_DIRECTORY[0].id
  );
  const [bookedConfirmation, setBookedConfirmation] = useState(null);

  const chosenDoctor =
    DOCTORS_DIRECTORY.find((d) => d.id === selectedDoctorId) || DOCTORS_DIRECTORY[0];

  const handleBookVisit = () => {
    setBookedConfirmation({
      doctor: chosenDoctor.name,
      assistant: chosenDoctor.assistant.name,
      assistantPhone: chosenDoctor.assistant.phone,
      room: chosenDoctor.room,
      token: 'C-024',
    });
  };

  return (
    <div className="space-y-6">
      {/* Patient MR Identity & Sehat Card Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Medical Record (MR)</p>
          <p className="font-mono text-2xl font-bold text-teal-800 mt-1 tabular-nums">
            {user?.mr_number || 'MR-1001'}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {user?.name} · Blood Group {user?.bloodGroup || 'B+'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Qaumi Sehat Card Balance</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            PKR {(user?.sehatCardRemainingPkr ?? 845000).toLocaleString()}
          </p>
          <p className="text-xs text-sky-700 mt-1">
            {user?.sehatCardNumber || 'QSC-35202-884120'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">CNIC & Location</p>
          <p className="font-mono text-base font-semibold text-slate-900 mt-1.5 tabular-nums">
            {user?.cnic || '35202-4819203-1'}
          </p>
          <p className="text-xs text-slate-600 mt-1">{user?.city || 'Lahore'}</p>
        </div>
      </div>

      {/* Book Specialist Appointment */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 text-xs font-medium text-teal-800 mb-2">
          <CalendarClock className="w-4 h-4" aria-hidden="true" />
          <span>Schedule OPD Consultation</span>
        </div>
        <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
          Book with Specialist & Paired Assistant
        </h2>

        <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="pat-doc-select" className="block text-xs font-medium text-slate-700 mb-1">
              Select Consultant
            </label>
            <select
              id="pat-doc-select"
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {DOCTORS_DIRECTORY.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} — {doc.department} (Asst: {doc.assistant.name})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleBookVisit}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Confirm OPD Token
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <span>
            Assistant: <strong className="text-slate-900">{chosenDoctor.assistant.name}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-teal-800">
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            {chosenDoctor.assistant.phone}
          </span>
          <span>{chosenDoctor.timings}</span>
        </div>

        {bookedConfirmation && (
          <div className="mt-4 p-4 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900">
            <p className="font-semibold">
              Token {bookedConfirmation.token} confirmed for {user?.mr_number || 'MR-1001'}
            </p>
            <p className="mt-1">
              {bookedConfirmation.doctor} ({bookedConfirmation.room}) · Assistant{' '}
              {bookedConfirmation.assistant} ({bookedConfirmation.assistantPhone})
            </p>
          </div>
        )}
      </div>

      {/* Patient Clinical Records */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 text-xs font-medium text-sky-800 mb-2">
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Recent Visits & Prescriptions</span>
        </div>
        <div className="divide-y divide-slate-100">
          {PATIENT_RECORDS_MOCK.map((rec) => (
            <div key={rec.id} className="py-4 first:pt-2 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {rec.diagnosis}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {rec.doctor} · {rec.department} · {rec.date}
                </p>
                <p className="text-xs text-slate-700 mt-1">{rec.prescription}</p>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  PKR {rec.billPkr.toLocaleString()}
                </p>
                <p className="text-xs text-teal-700">
                  {rec.sehatCardCovered ? 'Sehat Card Settled' : 'Self-Pay'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
