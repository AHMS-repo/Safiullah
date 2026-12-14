import { useEffect, useState } from 'react';
import {
  Clock,
  MapPin,
  Phone,
  Search,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { DEPARTMENTS, DOCTORS_DIRECTORY } from '../../data/mockData';
import { filterDoctors, groupDoctorsByDepartment } from '../../utils/hmsHelpers';

const DEPT_FILTER_TABS = ['All', ...DEPARTMENTS.map((d) => d.id)];

function DoctorAvatar({ doctor }) {
  const [imgError, setImgError] = useState(false);

  if (!doctor.photo || imgError) {
    return (
      <div className="w-16 h-16 rounded-xl bg-slate-900 text-cyan-300 border border-slate-800 flex items-center justify-center font-display font-bold text-lg shrink-0">
        {doctor.initials ||
          doctor.name
            .replace(/^Dr\.\s+/i, '')
            .split(' ')
            .map((part) => part[0])
            .slice(0, 2)
            .join('')}
      </div>
    );
  }

  return (
    <img
      src={doctor.photo}
      alt={doctor.name}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
    />
  );
}

export default function DoctorsDirectoryPage() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [selectedDepartment, setSelectedDepartment] = useState(
    () => searchParams.get('department') || 'All'
  );
  const [profileDoctor, setProfileDoctor] = useState(null);

  useEffect(() => {
    const paramQ = searchParams.get('q');
    const paramDept = searchParams.get('department');
    if (paramQ !== null) setSearchQuery(paramQ);
    if (paramDept) setSelectedDepartment(paramDept);
  }, [searchParams]);

  const filteredDoctors = filterDoctors(
    DOCTORS_DIRECTORY,
    searchQuery,
    selectedDepartment
  );
  const groupedDepartments = groupDoctorsByDepartment(filteredDoctors, DEPARTMENTS);

  const handleBookDoctor = (doctor) => {
    setProfileDoctor(null);
    if (isAuthenticated && user?.role === 'patient') {
      navigate('/patient/appointments', {
        state: { preselectedDoctorId: doctor.id, preselectedDoctorName: doctor.name },
      });
    } else {
      navigate('/login?role=patient', {
        state: { preselectedDoctorName: doctor.name },
      });
    }
  };

  const handleDepartmentSelect = (dept) => {
    setSelectedDepartment(dept);
    const nextParams = new URLSearchParams(searchParams);
    if (dept === 'All') {
      nextParams.delete('department');
    } else {
      nextParams.set('department', dept);
    }
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-6">
          <div>
            <p className="text-xs font-semibold text-teal-800 mb-1.5">
              Consultant Roster & Paired Assistants
            </p>
            <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
              Find a Doctor &amp; Book Appointment
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">
              Filter by medical specialization, contact a consultant&rsquo;s paired assistant, or book an OPD token online.
            </p>
          </div>

          <div className="w-full lg:w-88 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search doctor, specialty, or assistant..."
              aria-label="Filter doctors by name, specialty, or assistant"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>
        </div>

        {/* Specialization Filter Pills */}
        <div
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-lg mb-8 w-fit"
          role="tablist"
          aria-label="Filter doctors by specialization"
        >
          {DEPT_FILTER_TABS.map((dept) => {
            const active = selectedDepartment === dept;
            return (
              <button
                key={dept}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleDepartmentSelect(dept)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/80'
                }`}
              >
                {dept === 'All' ? 'All Specializations' : dept}
              </button>
            );
          })}
        </div>

        {groupedDepartments.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <Stethoscope className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
            <p className="font-display font-semibold text-slate-900">
              No consultants matched your filter
            </p>
            <p className="text-sm text-slate-600 mt-1 mb-4">
              Reset the specialization filter or search term to view all SmartHMS consultants.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                handleDepartmentSelect('All');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer"
            >
              Show All Consultants
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {groupedDepartments.map((group) => (
              <section key={group.departmentId}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 mb-5 border-b border-slate-200">
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {group.departmentName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {group.floor} · {group.doctors.length}{' '}
                    {group.doctors.length === 1 ? 'Consultant' : 'Consultants'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {group.doctors.map((doc) => (
                    <article
                      key={doc.id}
                      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start gap-4 mb-4">
                          <DoctorAvatar doctor={doc} />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-teal-800">
                              {doc.department} · {doc.experienceYears} Years Exp.
                            </p>
                            <h3 className="font-display text-lg font-bold text-slate-900 truncate mt-0.5">
                              {doc.name}
                            </h3>
                            <p className="text-xs text-slate-600">{doc.qualifications}</p>
                          </div>
                        </div>

                        <p className="text-xs text-slate-700 font-medium mb-3">
                          {doc.designation}
                        </p>

                        <div className="space-y-1.5 text-xs text-slate-600 pb-4 border-b border-slate-100">
                          <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                            <span>
                              {doc.timings}
                              {doc.sundayClinic ? ' · Sunday OPD' : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                            <span>{doc.room}</span>
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-slate-500">OPD Fee</span>
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              PKR {doc.feePkr.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="pt-4 pb-5">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                            <span>Assistant: {doc.assistant.name}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-slate-500 truncate">
                              {doc.assistant.role}
                            </span>
                            <a
                              href={`tel:${doc.assistant.phone.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums"
                            >
                              <Phone className="w-3 h-3" aria-hidden="true" />
                              <span>{doc.assistant.phone}</span>
                            </a>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setProfileDoctor(doc)}
                          className="py-2.5 px-3 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          View Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBookDoctor(doc)}
                          className="py-2.5 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Book Appointment
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Doctor Profile Modal */}
      {profileDoctor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="directory-doctor-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="flex items-start gap-4">
                <DoctorAvatar doctor={profileDoctor} />
                <div>
                  <p className="text-xs font-semibold text-teal-800">
                    {profileDoctor.department} · {profileDoctor.experienceYears} Years Experience
                  </p>
                  <h2
                    id="directory-doctor-modal-title"
                    className="font-display text-xl font-bold text-slate-900 mt-0.5"
                  >
                    {profileDoctor.name}
                  </h2>
                  <p className="text-xs text-slate-600">{profileDoctor.qualifications}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileDoctor(null)}
                aria-label="Close doctor profile"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              {profileDoctor.bio}
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs mb-6">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Designation</span>
                <span className="font-medium text-slate-900 text-right">
                  {profileDoctor.designation}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">OPD Schedule</span>
                <span className="font-medium text-slate-900 text-right">
                  {profileDoctor.timings}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Consultation Fee</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  PKR {profileDoctor.feePkr.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between gap-4 pt-2 border-t border-slate-200">
                <span className="text-slate-500">Clinical Assistant</span>
                <span className="font-medium text-teal-800">
                  {profileDoctor.assistant.name} ({profileDoctor.assistant.phone})
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setProfileDoctor(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleBookDoctor(profileDoctor)}
                className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-lg cursor-pointer"
              >
                Book Appointment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
