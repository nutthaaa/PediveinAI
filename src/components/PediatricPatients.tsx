import { TableScroll } from './TableScroll';
import React, { useEffect, useRef, useState } from 'react';
import { SinglePatientDetail } from './SinglePatientDetail';
import { CreateTrackingGroupModal } from './CreateTrackingGroupModal';
import { RegisterPatientModal } from './RegisterPatientModal';
import { api } from '../api/client';
import { useAuth } from '../api/auth';
import { useApi } from '../api/useApi';
import { fmtTime, pct } from '../api/format';
import { hnAn, selectPatient, type SiteSelection } from '../api/selection';
import type { Patient } from '../api/types';
import { StartIvMonitoring } from './StartIvMonitoring';
import {
  Search,
  Users,
  Trash2,
  X,
  Calendar,
  Activity,
  FileText,
  CheckCircle2,
  Sparkles
} from 'lucide-react';

const PhlebitisIcon: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.5 5c-1.2 1.8-1.2 3.8 0 5.6s1.2 3.8 0 5.6-1.2 3.8 0 5.6" />
    <path d="M12 4c-1.2 1.8-1.2 3.8 0 5.6s1.2 3.8 0 5.6-1.2 3.8 0 5.6" />
    <path d="M15.5 5c-1.2 1.8-1.2 3.8 0 5.6s1.2 3.8 0 5.6-1.2 3.8 0 5.6" />
  </svg>
);

interface PediatricPatientsProps {
  onAddFirstIvSite?: (patient: SiteSelection) => void;
  onInspectNeedle?: (patient: SiteSelection) => void;
  onOpenPatient?: (patient: SiteSelection) => void;
  onNavigate?: (nav: string) => void;
  /** Kept by the parent so returning from a patient reopens the same tab. */
  tab?: 'all' | 'my_patients';
  onTabChange?: (tab: 'all' | 'my_patients') => void;
}

export const PediatricPatients: React.FC<PediatricPatientsProps> = ({
  onAddFirstIvSite,
  onInspectNeedle,
  onOpenPatient,
  tab,
  onTabChange,
}) => {
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [localTab, setLocalTab] = useState<'all' | 'my_patients'>(tab ?? 'all');
  const activeTab = tab ?? localTab;
  const setActiveTab = (next: 'all' | 'my_patients') => {
    setLocalTab(next);
    onTabChange?.(next);
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [startMonitoringPatient, setStartMonitoringPatient] = useState<any | null>(null);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [selectedRows, setSelectedRows] = useState<Record<string, boolean>>({});
  const [removingAll, setRemovingAll] = useState(false);
  const [careRemovalIds, setCareRemovalIds] = useState<number[] | null>(null);
  const [careRemovalKind, setCareRemovalKind] = useState<'single' | 'all'>('all');
  const careDialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (careRemovalIds !== null && !careDialogRef.current?.open) careDialogRef.current?.showModal();
    if (careRemovalIds === null) careDialogRef.current?.close();
  }, [careRemovalIds]);
  const [careError, setCareError] = useState<string | null>(null);
  const [careMessage, setCareMessage] = useState<string | null>(null);

  const toggleRow = (id: string) => {
    setSelectedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const patients = useApi(() => api.get<Patient[]>('/api/patients?status=all'), []);
  const { user } = useAuth();

  const aiStatus = (patient: Patient, condition: 'infiltration' | 'phlebitis') => {
    const latest = patient.sites
      .map((site) => site.latest_analysis)
      .filter((a) => a?.prediction_issued)
      .sort((a, b) => (a!.created_at < b!.created_at ? 1 : -1))[0];
    if (!latest) return patient.sites.some((s) => s.id < 0) ? 'none' : patient.sites.some((s) => s.status === 'active') ? 'normal' : 'none';
    const view = latest.conditions[condition];
    if (view.review) return view.review.finding === 'observation_found' ? (condition === 'infiltration' ? 'review_blue' : 'review_red') : 'normal';
    return view.flagged ? (condition === 'infiltration' ? 'review_blue' : 'review_red') : 'normal';
  };

  const patientRows = (patients.data ?? []).map((patient) => {
    const active = patient.sites.filter((s) => s.status === 'active');
    const primary = active[0] ?? patient.sites[patient.sites.length - 1];
    const latest = patient.sites
      .map((s) => s.latest_analysis)
      .filter((a) => a?.prediction_issued)
      .sort((a, b) => (a!.created_at < b!.created_at ? 1 : -1))[0];
    return {
      id: String(patient.id),
      source: patient,
      name: patient.full_name,
      hnAn: hnAn(patient),
      hisConfirmed: false,
      room: `${patient.ward}${patient.room ? ` ${patient.room}` : ''}`,
      bed: patient.bed ?? '-',
      progress: primary ? `${Math.floor(primary.elapsed_hours)} / ${primary.duration_hours} ชม.` : '-',
      roundText: primary?.next_round
        ? `รอบ ${primary.next_round.round_no} · ทุก ${primary.interval_hours} ชม.`
        : patient.status === 'discharged' ? 'สิ้นสุดการติดตาม' : 'รอบ 0',
      ivSiteText: patient.sites.length === 0 ? 'ยังไม่มี IV Site' : `IV Site ${active.length} ตำแหน่ง (ทั้งหมด ${patient.sites.length})`,
      infStatus: aiStatus(patient, 'infiltration'),
      phleStatus: aiStatus(patient, 'phlebitis'),
      caregiver: patient.attending_nurse?.full_name ?? 'ไม่มีผู้รับผิดชอบ',
      caregiverRole: patient.attending_nurse?.position ?? '',
      confidence: latest ? pct(latest.confidence) : 'รอตรวจสอบ',
      confidenceTime: latest ? `วิเคราะห์เวลา ${fmtTime(latest.created_at)}` : '',
      actionType: patient.sites.length === 0 && patient.status === 'admitted' ? 'add_first' : 'view',
      actionText: patient.sites.length === 0 && patient.status === 'admitted' ? '+ เพิ่ม IV Site แรก' : `ดู ${patient.sites.length} IV Site`
    };
  });

  const myRows = patientRows.filter((r) => r.source.attending_nurse?.id === user.id);
  const counts = {
    notStarted: patientRows.filter((r) => r.source.status === 'admitted' && r.source.active_sites === 0).length,
    tracking: patientRows.filter((r) => r.source.active_sites > 0).length,
    ended: patientRows.filter((r) => r.source.status === 'discharged').length
  };

  const assignSelectedToMe = async () => {
    const ids = patientRows.filter((p) => selectedRows[p.id]).map((p) => p.source.id);
    await Promise.all(ids.map((id) => api.patch(`/api/patients/${id}`, { attending_nurse_id: user.id })));
    await patients.reload();
    setSelectedRows({});
  };

  const removeAllFromMyCare = async () => {
    if (removingAll || !careRemovalIds?.length) return;
    setRemovingAll(true);
    setCareError(null);
    setCareMessage(null);
    const ids = [...careRemovalIds];
    try {
      const results = await Promise.allSettled(ids.map((id) => api.patch<Patient>(`/api/patients/${id}`, { attending_nurse_id: null })));
      const updated = new Map<number, Patient>();
      const failed: number[] = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') updated.set(ids[index], result.value);
        else failed.push(ids[index]);
      });
      patients.setData((previous) => previous?.map((item) => updated.has(item.id)
        ? { ...item, attending_nurse: updated.get(item.id)!.attending_nurse }
        : item) ?? null);
      setSelectedRows((previous) => Object.fromEntries(Object.entries(previous).filter(([id]) => !updated.has(Number(id)))));
      if (updated.size) setCareMessage(`นำผู้ป่วยออกจากรายการดูแลแล้ว ${updated.size} ราย ข้อมูลและประวัติยังอยู่ครบในรายการผู้ป่วยทั้งหมด`);
      if (failed.length) {
        setCareRemovalIds(failed);
        setCareError(`ยังนำออกไม่สำเร็จ ${failed.length} ราย กรุณาลองอีกครั้ง`);
      } else {
        setCareRemovalIds(null);
      }
    } finally {
      setRemovingAll(false);
    }
  };

  const filteredRows = patientRows.filter(
    (r) =>
      r.name.includes(searchQuery) ||
      r.hnAn.includes(searchQuery) ||
      r.room.includes(searchQuery) ||
      r.bed.includes(searchQuery)
  );
  const displayedRows = activeTab === 'my_patients'
    ? filteredRows.filter((row) => row.source.attending_nurse?.id === user.id)
    : filteredRows;
  const careRemovalPatient = patients.data?.find((patient) => patient.id === careRemovalIds?.[0]);

  const openRow = (row: (typeof patientRows)[number]) => {
    if (onOpenPatient) onOpenPatient(selectPatient(row.source));
    else setSelectedPatient(row);
  };

  if (startMonitoringPatient) {
    return (
      <StartIvMonitoring
        patientData={selectPatient(startMonitoringPatient.source)}
        onBack={() => setStartMonitoringPatient(null)}
        onCancel={() => setStartMonitoringPatient(null)}
        onContinue={() => {
          const patient = startMonitoringPatient;
          setStartMonitoringPatient(null);
          setSelectedPatient(patient);
        }}
      />
    );
  }

  if (selectedPatient) {
    return (
      <SinglePatientDetail
        patientId={selectedPatient.source.id}
        onBack={() => {
          setSelectedPatient(null);
          patients.reload();
        }}
        onInspectNeedleNow={onInspectNeedle}
        onViewSummaryReport={() => setSelectedPatient(null)}
        onAddNewIvSite={() => {
          const patient = selectedPatient;
          setSelectedPatient(null);
          setStartMonitoringPatient(patient);
        }}
      />
    );
  }

  return (
    <div className="space-y-2 sm:space-y-4">
      {/* Top Header Section */}
      <div>
        <span className="text-[12px] font-bold text-blue-600 tracking-wider uppercase">
          PEDIATRIC PATIENT LIST
        </span>
        <h1 className="text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight mt-0.5">
          รายชื่อผู้ป่วยเด็ก
        </h1>
        <p className="text-slate-500 text-[12px] sm:text-[13px] mt-1">
          แสดงเฉพาะผู้ป่วยในแผนกเด็ก และรวม Temporary Patient โดยไม่สร้าง HN ซ้ำ
        </p>
      </div>

      {/* 3 Summary Banner Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4">
        {/* Card 1: ยังไม่เริ่ม */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F97316] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="text-[18px] sm:text-2xl font-bold text-slate-900 leading-none">{counts.notStarted}</div>
          </div>
          <div className="text-[12px] sm:text-[13px] text-slate-500 font-medium">ยังไม่เริ่ม</div>
        </div>

        {/* Card 2: อยู่ระหว่างติดตาม */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#0070F3] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Activity className="w-5 h-5" />
            </div>
            <div className="text-[18px] sm:text-2xl font-bold text-slate-900 leading-none">{counts.tracking}</div>
          </div>
          <div className="text-[12px] sm:text-[13px] text-slate-500 font-medium">อยู่ระหว่างติดตาม</div>
        </div>

        {/* Card 3: สิ้นสุดการติดตาม */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#10B981] text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div className="text-[18px] sm:text-2xl font-bold text-slate-900 leading-none">{counts.ended}</div>
          </div>
          <div className="text-[12px] sm:text-[13px] text-slate-500 font-medium">สิ้นสุดการติดตาม</div>
        </div>
      </div>

      {/* Tabs Navigation Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs px-3 sm:px-5 py-3 flex flex-wrap items-center gap-x-4 sm:gap-x-8 gap-y-4 text-[13px] sm:text-[14px]">
        <button
          onClick={() => setActiveTab('all')}
          className={`pb-1 font-bold transition-colors relative cursor-pointer ${activeTab === 'all'
              ? 'text-blue-600 after:absolute after:bottom-[-12px] after:left-0 after:right-0 after:h-[2.5px] after:bg-blue-600'
              : 'text-slate-500 font-medium hover:text-slate-800'
            }`}
        >
          รายการผู้ป่วยเด็กทั้งหมด ({patientRows.length})
        </button>
        <button
          onClick={() => setActiveTab('my_patients')}
          className={`pb-1 font-bold transition-colors relative cursor-pointer ${activeTab === 'my_patients'
              ? 'text-blue-600 after:absolute after:bottom-[-12px] after:left-0 after:right-0 after:h-[2.5px] after:bg-blue-600'
              : 'text-slate-500 font-medium hover:text-slate-800'
            }`}
        >
          ผู้ป่วยเด็กที่ฉันดูแล ({myRows.length})
        </button>
      </div>

      {/* Search and Action Bar Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 flex flex-col sm:flex-row sm:flex-wrap items-center justify-between gap-4">
        {/* Search Input Box */}
        <div className="relative w-full sm:w-80 min-w-0 sm:max-w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อ / HN / เตียง"
            className="search-input pl-9 pr-4 py-2 w-full rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 transition-all"
          />
        </div>

        {/* Action Button (Visible on All Patients tab) */}
        {activeTab === 'all' && (
        <div className="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-2 sm:w-auto sm:flex sm:flex-wrap sm:items-center sm:justify-end">
        <button
          onClick={() => setIsRegisterOpen(true)}
          className="min-w-0 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[13px] sm:text-[14px] px-3 sm:px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
        >
          <span>+ ลงทะเบียนผู้ป่วย</span>
        </button>
        {activeTab === 'all' && (
          <button
            disabled={!Object.values(selectedRows).some(Boolean)}
            onClick={() => setIsGroupModalOpen(true)}
            className="min-w-0 bg-[#1E58E6] hover:bg-blue-700 text-white font-bold text-[13px] sm:text-[14px] px-3 sm:px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Users className="w-4 h-4 shrink-0 stroke-[2.2]" />
            <span>สร้างกลุ่มผู้ป่วยติดตาม</span>
          </button>
        )}
        </div>
        )}
      </div>

      {/* Main Patients Data Table Card */}
      {careError && careRemovalIds === null && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{careError}</p>}
      {careMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">{careMessage}</p>}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <TableScroll
          tabIndex={0}
          role="region"
          aria-label="ตารางผู้ป่วย เลื่อนแนวนอนเพื่อดูคอลัมน์เพิ่มเติม"
          className="overflow-x-auto max-w-full custom-scrollbar"
        >
          <table className={`responsive-table w-full table-fixed text-left border-collapse whitespace-normal break-words ${activeTab === 'all' ? 'min-w-[980px]' : 'min-w-[1100px]'}`}>
            <colgroup>
              {activeTab === 'all' && <col className="w-12" />}
              <col /><col /><col />
              <col className="w-[28%]" />
              <col /><col className="w-[180px]" />
              {activeTab === 'my_patients' && <col className="w-[190px]" />}
            </colgroup>
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100 text-[12px] sm:text-[13px] font-bold text-slate-700">
                {activeTab === 'all' && <th className="py-3.5 px-4 w-10 text-center"></th>}
                <th className="py-3.5 px-4 text-left">ผู้ป่วย</th>
                <th className="py-3.5 px-4 text-center">หอผู้ป่วย / เตียง</th>
                <th className="py-3.5 px-4 text-center">ความคืบหน้า</th>
                <th className="py-3.5 px-4 text-center">ผล AI ล่าสุด</th>
                <th className="py-3.5 px-4 text-center">ผู้ดูแลคนไข้วันนี้</th>
                <th className="table-actions py-3.5 px-4 text-center">การดำเนินการ</th>
                {activeTab === 'my_patients' && <th className="table-actions py-3.5 px-4 text-center">นำออกจากการดูแล</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedRows.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                  onClick={(event) => {
                    if (
                      !(event.target as HTMLElement).closest('button, a, input, select, textarea')
                    ) {
                      openRow(row);
                    }
                  }}
                >
                  {/* Custom Checkbox (Only on All Patients tab) */}
                  {activeTab === 'all' && (
                    <td className="py-4 px-4 text-center">
                      <input
                        type="checkbox"
                        checked={!!selectedRows[row.id]}
                        onChange={() => toggleRow(row.id)}
                        className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer accent-[#1453C7]"
                      />
                    </td>
                  )}

                  {/* Patient Info */}
                  <td className="py-4 px-4">
                    <button
                      onClick={() => openRow(row)}
                      className="text-left font-bold text-slate-900 hover:text-[#1E58E6] hover:underline cursor-pointer"
                    >
                      {row.name}
                    </button>
                    <div className="table-text-secondary text-slate-400 font-normal mt-0.5">{row.hnAn}</div>
                    {row.hisConfirmed && (
                      <span className="inline-flex items-center gap-1.5 bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] px-2.5 py-0.5 rounded-full table-text-secondary font-medium mt-1.5 shadow-2xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] stroke-[2.5]" />
                        <span>ยืนยันจาก HIS</span>
                      </span>
                    )}
                  </td>

                  {/* Ward / Bed */}
                  <td className="py-4 px-4 text-center">
                    <div className="font-bold text-slate-900">{row.room}</div>
                    <div className="table-text-secondary text-slate-400 font-normal mt-0.5">{row.bed}</div>
                  </td>

                  {/* Progress */}
                  <td className="py-4 px-4 text-center">
                    <div className="font-bold text-slate-900">{row.progress}</div>
                    <div
                      className={`table-text-secondary font-medium mt-0.5 ${
                        row.roundText.includes('รอบ 0') ? 'text-slate-400 font-normal' : 'text-[#2563EB]'
                      }`}
                    >
                      {row.roundText}
                    </div>
                  </td>

                  {/* Both conditions share one column; each result keeps its label. */}
                  <td className="py-4 px-4 text-center">
                    {row.infStatus === 'none' && row.phleStatus === 'none' ? (
                      <div className="table-text-secondary text-slate-400 font-normal leading-snug">
                        {row.source.sites.some((site) => site.id < 0)
                          ? 'ยังไม่มีผลวิเคราะห์ (ข้อมูลตัวอย่าง)'
                          : <>ยังไม่เริ่ม<br />ยังไม่สร้างกำหนดรอบตรวจ</>}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <div>
                    {row.infStatus === 'none' && (
                      <div className="table-text-secondary text-slate-400 font-normal leading-snug">
                        ยังไม่เริ่ม
                        <br />
                        ยังไม่สร้างกำหนดรอบตรวจ
                      </div>
                    )}
                    {row.infStatus === 'normal' && (
                      <span className="bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] px-3.5 py-1.5 rounded-full table-text-secondary font-semibold inline-flex items-center gap-2 shadow-2xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] stroke-[2]" />
                        <span>Infiltration ไม่พบข้อสังเกต</span>
                      </span>
                    )}
                    {row.infStatus === 'review_blue' && (
                      <button
                        onClick={() => openRow(row)}
                        className="bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] hover:bg-[#DBEAFE] px-3.5 py-1.5 rounded-full table-text-secondary font-bold inline-flex items-center gap-2 transition-all shadow-2xs cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#2563EB] stroke-[2]" />
                        <span>Infiltration ควรตรวจสอบ</span>
                      </button>
                    )}
                        </div>
                        <div>
                    {row.phleStatus === 'none' && (
                      <div className="table-text-secondary text-slate-400 font-normal leading-snug">
                        ยังไม่เริ่ม
                        <br />
                        ยังไม่สร้างกำหนดรอบตรวจ
                      </div>
                    )}
                    {row.phleStatus === 'review_red' && (
                      <button
                        onClick={() => openRow(row)}
                        className="bg-[#FEF2F2] text-[#DC2626] border border-[#FCA5A5] hover:bg-[#FEE2E2] px-3.5 py-1.5 rounded-full table-text-secondary font-bold inline-flex items-center gap-2 transition-all shadow-2xs cursor-pointer"
                      >
                        <PhlebitisIcon className="w-3.5 h-3.5 text-[#DC2626]" />
                        <span>Phlebitis ควรตรวจสอบ</span>
                      </button>
                    )}
                    {row.phleStatus === 'normal' && (
                      <span className="bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] px-3.5 py-1.5 rounded-full table-text-secondary font-semibold inline-flex items-center gap-2 shadow-2xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] stroke-[2]" />
                        <span>Phlebitis ไม่พบข้อสังเกต</span>
                      </span>
                    )}
                        </div>
                      </div>
                    )}
                  </td>

                  {/* ผู้ดูแลคนไข้วันนี้ */}
                  <td className="py-4 px-4 text-center">
                    {row.caregiver === 'ไม่มีผู้รับผิดชอบ' ? (
                      <div className="table-text-main text-slate-400 font-normal">ไม่มีผู้รับผิดชอบ</div>
                    ) : (
                      <div>
                        <div className="font-bold text-slate-900 table-text-main">{row.caregiver}</div>
                        <div className="table-text-secondary text-slate-400 font-normal mt-0.5">{row.caregiverRole || 'NICU Nurse'}</div>
                      </div>
                    )}
                  </td>

                  {/* การดำเนินการ */}
                  <td className="table-actions py-4 px-4 text-center">
                    <div className="flex flex-col items-center gap-2">
                    {row.actionType === 'add_first' ? (
                      <button
                        onClick={() => {
                          if (onAddFirstIvSite) {
                            onAddFirstIvSite(selectPatient(row.source));
                          } else {
                            setStartMonitoringPatient(row);
                          }
                        }}
                        className="w-[148px] h-9 bg-[#1E58E6] hover:bg-blue-700 text-white font-bold table-text-main px-3.5 py-1.5 rounded-lg transition-all shadow-xs cursor-pointer"
                      >
                        {row.actionText}
                      </button>
                    ) : (
                      <button
                        onClick={() => openRow(row)}
                        className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium table-text-main px-3.5 py-1.5 rounded-lg transition-all shadow-2xs cursor-pointer"
                      >
                        {row.actionText}
                      </button>
                    )}
                    </div>
                  </td>
                  {activeTab === 'my_patients' && (
                    <td className="table-actions py-4 px-4 text-center">
                      <button
                        type="button"
                        disabled={removingAll}
                        aria-label={`นำ ${row.name} ออกจากการดูแล`}
                        title={`นำ ${row.name} ออกจากการดูแล`}
                        onClick={() => {
                          setCareError(null);
                          setCareRemovalKind('single');
                          setCareRemovalIds([row.source.id]);
                        }}
                        className="inline-flex items-center justify-center h-9 w-9 rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Trash2 aria-hidden="true" className="h-5 w-5 shrink-0" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>

        {/* Table Pagination Footer */}
        <div className="p-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            {patients.loading ? 'กำลังโหลด...' : patients.error ? <span className="text-red-600">{patients.error}</span> : `ทั้งหมด ${displayedRows.length} รายการ`}
          </div>

        </div>
      </div>
      <div className="flex justify-end">
          {activeTab === 'my_patients' && (
            <button
              type="button"
              disabled={!myRows.length || removingAll}
              onClick={() => { setCareError(null); setCareRemovalKind('all'); setCareRemovalIds(myRows.map((row) => row.source.id)); }}
              className="ml-auto text-right text-[12px] sm:text-[14px] font-normal text-red-600 hover:text-red-700 hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              นำออกจากการดูแลทั้งหมด
            </button>
          )}
      </div>
      <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-3 sm:p-4 flex items-start sm:items-center gap-3 sm:gap-4 text-blue-950">
        <svg width="64" height="64" viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-10 h-10 sm:w-16 sm:h-16 shrink-0">
          <path
            d="M22.75 11.375L32.2292 15.1074V22.0391C32.2292 28.4375 28.2006 33.1297 22.75 35.6891C17.2995 33.1297 13.2709 28.4375 13.2709 22.0391V15.1074L22.75 11.375Z"
            stroke="#0369A1"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18.6029 23.1054L21.3282 25.5581L27.0157 20.2261"
            stroke="#0369A1"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div className="min-w-0 text-[12px] sm:text-[14px] leading-relaxed">
          <div className="font-bold text-blue-900">
            AI เป็นเครื่องมือสนับสนุนการตรวจสอบภาพ
          </div>
          <p className="text-blue-700 mt-0.5">
            ผล AI ไม่ใช่การวินิจฉัย และทุกการบันทึกต้องได้รับการยืนยันโดยเจ้าหน้าที่
          </p>
        </div>
      </div>

      <dialog
        ref={careDialogRef}
        aria-labelledby="remove-care-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!removingAll) setCareRemovalIds(null);
        }}
        className="modal-panel m-auto w-[calc(100%_-_2rem)] max-w-[480px] max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 space-y-4 border border-slate-200 shadow-2xl backdrop:bg-slate-900/60"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="remove-care-title" className="text-[14px] sm:text-lg font-bold text-slate-900">{careRemovalKind === 'single' ? 'นำผู้ป่วยออกจากการดูแล?' : 'นำผู้ป่วยออกจากการดูแลทั้งหมด?'}</h2>
          <button type="button" aria-label="ปิด" disabled={removingAll} onClick={() => setCareRemovalIds(null)} className="text-slate-500 cursor-pointer disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-[12px] sm:text-[14px] leading-relaxed text-slate-600">
          {careRemovalKind === 'single'
            ? `ยืนยันนำ ${careRemovalPatient?.full_name ?? 'ผู้ป่วยรายนี้'} (HN ${careRemovalPatient?.hn ?? '-'}) ออกจาก “ผู้ป่วยเด็กที่ฉันดูแล” ใช่หรือไม่?`
            : `ยืนยันนำผู้ป่วย ${careRemovalIds?.length ?? 0} ราย ออกจาก “ผู้ป่วยเด็กที่ฉันดูแล” ทั้งหมดใช่หรือไม่?`}
        </p>
        <p className="rounded-xl bg-blue-50 p-3 text-[12px] sm:text-[13px] text-blue-800">
          ข้อมูลผู้ป่วย IV Site ภาพ ผลวิเคราะห์ และประวัติที่บันทึกไว้ยังอยู่ครบ สามารถเลือกกลับมาดูแลได้จากรายการผู้ป่วยทั้งหมด
        </p>
        {careError && <p role="alert" className="text-[12px] text-red-600">{careError}</p>}
        <div className="modal-actions flex justify-end gap-2 pt-2">
          <button type="button" disabled={removingAll} onClick={() => setCareRemovalIds(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-[12px] sm:text-[13px] font-semibold text-slate-700 cursor-pointer disabled:opacity-50">ยกเลิก</button>
          <button type="button" aria-label={careRemovalKind === 'single' ? 'ยืนยันนำผู้ป่วยออกจากการดูแล' : 'ยืนยันนำผู้ป่วยทั้งหมดออกจากการดูแล'} disabled={removingAll || !careRemovalIds?.length} onClick={removeAllFromMyCare} className="rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-[12px] sm:text-[13px] font-semibold text-white cursor-pointer disabled:opacity-50">
            {removingAll ? 'กำลังนำออก...' : careRemovalKind === 'single' ? 'ยืนยันนำออก' : <><span className="sm:hidden whitespace-nowrap">นำออกทั้งหมด</span><span className="hidden sm:inline">ยืนยันนำออกทั้งหมด</span></>}
          </button>
        </div>
      </dialog>

      {isRegisterOpen && (
        <RegisterPatientModal
          onClose={() => setIsRegisterOpen(false)}
          onCreated={() => {
            setIsRegisterOpen(false);
            patients.reload();
          }}
        />
      )}

      {/* Modal Confirmation Popup */}
      {isGroupModalOpen && (
        <CreateTrackingGroupModal
          selectedPatients={patientRows.filter((p) => selectedRows[p.id])}
          onConfirmSuccess={assignSelectedToMe}
          onClose={(action) => {
            setIsGroupModalOpen(false);
            if (action === 'confirm_created_group') {
              setActiveTab('my_patients');
            }
          }}
        />
      )}
    </div>
  );
};
