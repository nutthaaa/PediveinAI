import { InspectionFilter } from './InspectionFilter';
import { TableScroll } from './TableScroll';
import React, { useState } from 'react';
import {
  FileText,
  List,
  Eye,
  AlertTriangle,
  ClipboardList,
  CheckCircle2,
  Clock,
  Calendar,
  X,
  Droplets,
} from 'lucide-react';
import { api } from '../api/client';
import { useApi, useNow } from '../api/useApi';
import { countdown, fmtDateTime, fmtTime, pct, riskByGrade } from '../api/format';
import { hnAn, selectRow, type SiteSelection } from '../api/selection';
import type { TrackingRow } from '../api/types';
import { Sparkline } from './Sparkline';
import { sum, useDailyTrend } from '../api/trend';

const PhlebitisIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.5 5c-1.2 1.8-1.2 3.8 0 5.6s1.2 3.8 0 5.6-1.2 3.8 0 5.6" />
    <path d="M12 4c-1.2 1.8-1.2 3.8 0 5.6s1.2 3.8 0 5.6-1.2 3.8 0 5.6" />
    <path d="M15.5 5c-1.2 1.8-1.2 3.8 0 5.6s1.2 3.8 0 5.6-1.2 3.8 0 5.6" />
  </svg>
);

const RISK_COLORS = ['#10B981', '#10B981', '#F59E0B', '#EA580C', '#B91C1C'];

interface InfiltrationTrackingProps {
  onNavigate?: (nav: string) => void;
  onInspectNeedle?: (patient: SiteSelection) => void;
}

export const InfiltrationTracking: React.FC<InfiltrationTrackingProps> = ({
  onNavigate,
  onInspectNeedle
}) => {
  const trend = useDailyTrend('7d');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  // Drag-to-scroll states
  const tableContainerRef = React.useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftState, setScrollLeftState] = useState(0);
  const [draggedFar, setDraggedFar] = useState(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!tableContainerRef.current) return;
    setIsDragging(true);
    setDraggedFar(false);
    setStartX(e.pageX - tableContainerRef.current.offsetLeft);
    setScrollLeftState(tableContainerRef.current.scrollLeft);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !tableContainerRef.current) return;
    const x = e.pageX - tableContainerRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    if (Math.abs(walk) > 5) {
      setDraggedFar(true);
    }
    tableContainerRef.current.scrollLeft = scrollLeftState - walk;
  };

  const tracking = useApi(() => api.get<TrackingRow[]>('/api/tracking/infiltration'), []);
  const otherTracking = useApi(() => api.get<TrackingRow[]>('/api/tracking/phlebitis'), []);
  const now = useNow(1000);

  const rows = (tracking.data ?? []).map((source) => {
    const round = source.next_round;
    const schedule = round?.schedule_status ?? 'upcoming';
    const latestView = source.latest_analysis?.conditions['infiltration'];
    const pending = source.latest_analysis?.review_status === 'pending_review' && latestView?.flagged && !latestView.review;
    return {
      id: String(source.id),
      source,
      patientName: source.patient.full_name,
      hnAn: hnAn(source.patient),
      hisConfirmed: false,
      ward: source.patient.ward,
      bed: source.patient.bed ?? '-',
      progress: `${Math.floor(source.elapsed_hours)} / ${source.duration_hours} ชม.`,
      round: round ? `รอบ ${round.round_no}` : '-',
      usageStatus: `${source.status === 'removed' ? 'ถอดแล้ว' : 'ใช้งานอยู่'} · ทุก ${source.interval_hours} ชม.`,
      usageType: source.status === 'removed' ? 'removed' : 'active',
      site: source.location,
      vein: source.vein,
      dueType: schedule === 'overdue' ? 'overdue' : 'near_due',
      dueTimePrefix: round ? `${fmtTime(round.due_at)} · ${schedule === 'overdue' ? 'เกินกำหนด' : schedule === 'due' ? 'ถึงกำหนด' : 'เหลือ'} ` : '-',
      dueHighlight: round && schedule !== 'due' ? countdown(round.due_at, now) : '',
      aiType: pending ? 'review' : 'normal',
      aiText: pending
        ? 'Infiltration ควรตรวจสอบ'
        : `Grade ${source.latest_review.grade} · ${source.latest_review.risk_level}`,
      aiConfidence: pct(latestView?.probability),
      aiTime: source.latest_analysis ? `วิเคราะห์เวลา ${fmtTime(source.latest_analysis.created_at)}` : '-',
      needleBtn: `ตรวจ${source.label}`,
      needleBtnClass: schedule === 'upcoming' ? 'bg-[#93C5FD] hover:bg-blue-400 text-white' : 'bg-[#1E58E6] hover:bg-blue-700 text-white'
    };
  });

  const grades = [1, 2, 3, 4].map((g) => rows.filter((r) => r.source.latest_review.grade === g).length);
  const counts = {
    total: rows.length,
    monitoring: rows.filter((r) => r.source.latest_review.grade <= 2).length,
    urgent: rows.filter((r) => r.source.latest_review.grade >= 3 || r.aiType === 'review').length
  };
  const otherCount = otherTracking.data?.length ?? 0;

  const filteredRows = rows.filter((r) => {
    if (statusFilter === 'overdue') return r.dueType === 'overdue';
    if (statusFilter === 'due') return r.dueType === 'near_due';
    return true;
  });

  return (
    <div className="space-y-2 sm:space-y-4">
      {/* Top Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[12px] font-bold text-blue-600 tracking-wide uppercase">
            การติดตามแยกตามประเภท • INFILTRATION
          </span>
          <h1 className="text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight mt-0.5">
            การติดตามภาวะสารน้ำรั่วออกนอกหลอดเลือด
          </h1>
          <p className="text-slate-500 text-[12px] sm:text-[13px] mt-1">
            แสดงข้อมูลเฉพาะ Infiltration · ผลจาก AI เป็นข้อมูลสนับสนุนและต้องได้รับการทบทวนโดยบุคลากรทางการแพทย์ผู้รับผิดชอบ
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start md:self-auto">
          <button
            onClick={() => onNavigate?.('phlebitis')}
            className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-medium text-[12px] sm:text-[13px] rounded-xl flex items-center gap-2 shadow-2xs transition-all active:scale-95 cursor-pointer"
          >
            <PhlebitisIcon className="w-4 h-4 text-slate-600" />
            <span>ดูข้อมูล Phlebitis</span>
          </button>
          <button className="px-4 py-2 bg-[#1E58E6] hover:bg-blue-700 text-white font-semibold text-[12px] sm:text-[13px] rounded-xl flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer">
            <FileText className="w-4 h-4" />
            <span>ดูรายงานสรุปรวม</span>
          </button>
        </div>
      </div>

      {/* Overview Condition Banner Card + Trend Chart */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#EAF8FF] flex items-center justify-center shrink-0 mt-0.5">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M12 2.5C12 2.5 19 10.5 19 15.5C19 19.366 15.866 22.5 12 22.5C8.13401 22.5 5 19.366 5 15.5C5 10.5 12 2.5 12 2.5Z"
                fill="#0086FF"
                fillOpacity="0.2"
                stroke="#0086FF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <span className="text-[11px] font-black text-[#0086FF] tracking-wider uppercase">
              INFILTRATION
            </span>
            <h3 className="text-[17px] font-bold text-slate-900 mt-0.5 leading-snug">
              ภาวะสารน้ำรั่วออกนอกหลอดเลือด
            </h3>
            <p className="text-[12px] text-slate-500 mt-0.5">
              ติดตามการเปลี่ยนแปลง เช่น บวม เย็น ตึง หรือสารน้ำไหลช้า จากภาพ IV Site
            </p>
          </div>
        </div>

        {/* Sparkline Trend Graphic */}
        <div className="w-full md:w-[420px] bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-[12px] sm:text-[13px] mb-1">
            <span className="font-medium text-slate-600">แนวโน้ม</span>
            <span className="font-bold text-slate-900">{sum(trend.infiltration)} ราย · 7 วัน</span>
          </div>
          <div className="w-full h-12 pt-1">
            <Sparkline values={trend.infiltration} color="#0086FF" id="infil-page-trend" width={350} />
          </div>
        </div>
      </div>

      {/* 3 Metric Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4">
        {/* Card 1 */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center shrink-0">
              <List className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="text-[18px] sm:text-2xl font-bold text-slate-900 leading-none">{counts.total}</div>
          </div>
          <div className="text-[12px] sm:text-[13px] text-slate-500 font-medium">IV Site ทั้งหมด</div>
        </div>

        {/* Card 2 */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#FEF3E7] text-[#D97706] flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="text-[18px] sm:text-2xl font-bold text-slate-900 leading-none">{counts.monitoring}</div>
          </div>
          <div className="text-[12px] sm:text-[13px] text-slate-500 font-medium">อยู่ระหว่างเฝ้าระวัง</div>
        </div>

        {/* Card 3 */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="text-[18px] sm:text-2xl font-bold text-slate-900 leading-none">{counts.urgent}</div>
          </div>
          <div className="text-[12px] sm:text-[13px] text-slate-500 font-medium">รอทบทวนเร่งด่วน</div>
        </div>
      </div>

      {/* Severity Grade Distribution Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-3 sm:space-y-5">
        {/* Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-[#E8EDFB] text-[#4F46E5] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <ClipboardList className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-[12px] sm:text-base font-bold text-slate-900 leading-snug">
                สัดส่วนระดับความรุนแรง (Grade) โดยรวม
              </h3>
              <p className="text-[12px] text-slate-500 font-normal mt-0.5 leading-normal">
                แสดงเฉพาะระดับความรุนแรงที่บุคลากรทางการแพทย์ยืนยันแล้ว แยกตาม Infiltration และ Phlebitis
              </p>
            </div>
          </div>

          {/* Right Tab Pills Container */}
          <div className="bg-[#F1F5F9] p-1 rounded-xl flex items-center gap-1 shrink-0 self-start lg:self-auto max-w-full overflow-x-auto no-scrollbar">
            <button className="text-slate-600 font-medium text-[12px] sm:text-[13px] px-3.5 py-1.5 rounded-lg flex items-center gap-2 hover:text-slate-900 cursor-pointer shrink-0">
              <span>รวม</span>
              <span className="bg-slate-200/80 text-slate-600 font-semibold text-[11px] px-1.5 py-0.5 rounded-md leading-none">
                {counts.total + otherCount}
              </span>
            </button>
            <button className="bg-[#1E58E6] text-white font-semibold text-[12px] sm:text-[13px] px-3.5 py-1.5 rounded-lg flex items-center gap-2 shadow-xs cursor-pointer shrink-0">
              <span>Infiltration</span>
              <span className="bg-white text-[#1E58E6] font-extrabold text-[11px] px-1.5 py-0.5 rounded-md leading-none">
                {counts.total}
              </span>
            </button>
            <button
              onClick={() => onNavigate?.('phlebitis')}
              className="text-slate-600 font-medium text-[12px] sm:text-[13px] px-3.5 py-1.5 rounded-lg flex items-center gap-2 hover:text-slate-900 cursor-pointer shrink-0"
            >
              <span>Phlebitis</span>
              <span className="bg-slate-200/80 text-slate-600 font-semibold text-[11px] px-1.5 py-0.5 rounded-md leading-none">
                {otherCount}
              </span>
            </button>
          </div>
        </div>

        {/* Total Count & Legend Header Row */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-2 pt-1">
          <div>
            <div className="text-4xl font-extrabold text-slate-900 leading-none">{counts.total}</div>
            <div className="text-[12px] text-slate-500 font-medium mt-1">
              รายการที่ได้รับการยืนยันแล้ว · Infiltration
            </div>
          </div>

          <div className="flex items-center gap-2 text-[12px] sm:text-[13px] self-start sm:self-auto">
            <span className="w-3.5 h-2 rounded-full bg-gradient-to-r from-[#00C6FF] via-[#0086FF] to-[#0052D4] inline-block shadow-2xs"></span>
            <span className="font-semibold text-slate-700">Infiltration</span>
          </div>
        </div>

        {/* Grade Bars Stack */}
        <div className="space-y-3.5 pt-1">
          {grades.map((count, i) => (
            <div key={i} className="flex items-center gap-3 text-[12px] sm:text-[13px]">
              <span className="w-16 font-medium text-slate-700 shrink-0">Grade {i + 1}</span>
              <div className="flex-1 bg-[#F1F5F9] h-4 rounded-full overflow-hidden flex p-0.5 border border-slate-100 shadow-inner">
                <div
                  className="bg-gradient-to-r from-[#00C6FF] via-[#0086FF] to-[#0052D4] h-full rounded-full shadow-sm transition-all duration-500"
                  style={{ width: `${counts.total ? (count / counts.total) * 100 : 0}%` }}
                ></div>
              </div>
              <span className="w-6 font-bold text-slate-900 text-right shrink-0">{count}</span>
              <span className="w-12 text-[12px] text-slate-500 text-right shrink-0">
                {counts.total ? ((count / counts.total) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
          ))}
        </div>

        {/* Bottom Note */}
        <div className="pt-3 border-t border-slate-100 text-[12px] text-slate-500">
          AI ไม่กำหนดระดับความรุนแรง (Grade) · แสดงเฉพาะผลที่บุคลากรทางการแพทย์ยืนยันแล้ว
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Table Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#EAF8FF] flex items-center justify-center shrink-0">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M12 2.5C12 2.5 19 10.5 19 15.5C19 19.366 15.866 22.5 12 22.5C8.13401 22.5 5 19.366 5 15.5C5 10.5 12 2.5 12 2.5Z"
                  fill="#2563EB"
                  fillOpacity="0.15"
                  stroke="#2563EB"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-[12px] sm:text-base font-bold text-slate-900">
                รายการติดตาม Infiltration
              </h3>
              <p className="text-[12px] text-slate-500 font-normal mt-0.5">
                จัดลำดับผล AI ที่รอการทบทวนและรายการเกินกำหนดไว้ก่อน
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto max-w-full">
            <InspectionFilter
              value={statusFilter}
              onChange={setStatusFilter}
              labelText="กรองสถานะ"
              options={[
                ['all', 'สถานะ: ทั้งหมด'],
                ['overdue', 'เกินกำหนด'],
                ['due', 'ใกล้ถึงกำหนด'],
              ]}
            />
          </div>
        </div>

        {/* Table Content with Drag-to-Scroll */}
        <TableScroll
          ref={tableContainerRef}
          onMouseDown={handleMouseDown}
          onMouseLeave={handleMouseLeave}
          onMouseUp={handleMouseUp}
          onMouseMove={handleMouseMove}
          className={`overflow-x-auto max-w-full custom-scrollbar select-none cursor-grab ${
            isDragging ? 'cursor-grabbing' : ''
          }`}
        >
          <table className="responsive-table w-full text-left border-collapse whitespace-nowrap min-w-[1300px]">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100 text-[12px] sm:text-[13px] font-bold text-slate-700">
                <th className="py-3.5 px-4 font-bold">ผู้ป่วย</th>
                <th className="py-3.5 px-4 font-bold">หอผู้ป่วย / เตียง</th>
                <th className="py-3.5 px-4 font-bold">ความคืบหน้า</th>
                <th className="py-3.5 px-4 font-bold uppercase">IV SITE</th>
                <th className="py-3.5 px-4 font-bold">กำหนดตรวจ</th>
                <th className="py-3.5 px-4 font-bold">ผล AI ล่าสุด INFILTRATION</th>
                <th className="py-3.5 px-4 font-bold">ระดับความเชื่อมั่นของ AI ล่าสุด</th>
                <th className="table-actions py-3.5 px-4 text-center font-bold">การดำเนินการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60 transition-colors">
                  {/* Patient Column */}
                  <td className="py-4.5 px-4 align-top">
                    <button
                      onClick={() => !draggedFar && setSelectedPatient(row)}
                      className="font-bold text-slate-900 hover:text-[#1E58E6] table-text-main text-left hover:underline cursor-pointer transition-colors block"
                    >
                      {row.patientName}
                    </button>
                    <div className="table-text-secondary text-slate-400 font-normal mt-0.5">
                      {row.hnAn}
                    </div>
                    {row.hisConfirmed && (
                      <div className="mt-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-full table-text-secondary font-bold">
                          <CheckCircle2 className="w-3 h-3 stroke-[2.5]" />
                          <span>ยืนยันจาก HIS</span>
                        </span>
                      </div>
                    )}
                  </td>

                  {/* Ward / Bed Column */}
                  <td className="py-4.5 px-4 align-top">
                    <div className="font-bold text-slate-900 table-text-main">
                      {row.ward}
                    </div>
                    <div className="table-text-secondary text-slate-400 font-normal mt-0.5">
                      {row.bed}
                    </div>
                  </td>

                  {/* Progress Column */}
                  <td className="py-4.5 px-4 align-top">
                    <div className="font-bold text-slate-900 table-text-main">
                      {row.progress}
                    </div>
                    <div className="table-text-secondary text-slate-400 font-normal mt-0.5">
                      {row.round}
                    </div>
                    <div className="mt-2">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full table-text-secondary font-bold border ${
                          row.usageType === 'active'
                            ? 'bg-[#E0F2FE] text-[#0284C7] border-[#BAE6FD]'
                            : 'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]'
                        }`}
                      >
                        {row.usageStatus}
                      </span>
                    </div>
                  </td>

                  {/* IV Site Column */}
                  <td className="py-4.5 px-4 align-top">
                    <div className="font-bold text-slate-900 table-text-main">
                      {row.site}
                    </div>
                    {row.vein && (
                      <div className="table-text-secondary text-slate-400 font-normal mt-0.5">
                        {row.vein}
                      </div>
                    )}
                  </td>

                  {/* Due Time Column */}
                  <td className="py-4.5 px-4 align-top">
                    {row.dueType === 'overdue' ? (
                      <>
                        <span className="bg-[#FEE2E2] text-[#DC2626] font-bold table-text-secondary px-3 py-1 rounded-full border border-[#FECACA] inline-flex items-center gap-1.5 shadow-2xs">
                          <Clock className="w-3.5 h-3.5 text-[#DC2626]" />
                          <span>เกินกำหนด</span>
                        </span>
                        <div className="table-text-secondary text-slate-500 font-normal mt-2">
                          {row.dueTimePrefix}
                          <span className="text-[#DC2626] font-bold">{row.dueHighlight}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="bg-[#E0F2FE] text-[#0284C7] font-bold table-text-secondary px-3 py-1 rounded-full border border-[#BAE6FD] inline-flex items-center gap-1.5 shadow-2xs">
                          <Calendar className="w-3.5 h-3.5 text-[#0284C7]" />
                          <span>ใกล้ถึงกำหนด</span>
                        </span>
                        <div className="table-text-secondary text-slate-500 font-normal mt-2">
                          {row.dueTimePrefix}
                          <span className="text-[#0284C7] font-bold">{row.dueHighlight}</span>
                        </div>
                      </>
                    )}
                  </td>

                  {/* AI Latest Result Column */}
                  <td className="py-4.5 px-4 align-top">
                    {row.aiType === 'review' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E0F2FE] text-[#0284C7] border border-[#93C5FD] font-bold table-text-secondary shadow-2xs">
                        <Droplets className="w-3.5 h-3.5 text-[#0284C7]" />
                        <span>{row.aiText}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] font-bold table-text-secondary shadow-2xs">
                        <Droplets className="w-3.5 h-3.5 text-[#059669]" />
                        <span>{row.aiText}</span>
                      </span>
                    )}
                  </td>

                  {/* AI Confidence Column */}
                  <td className="py-4.5 px-4 align-top">
                    <div className="font-bold text-[#1E58E6] table-text-main">
                      {row.aiConfidence}
                    </div>
                    <div className="table-text-secondary text-slate-400 font-normal mt-0.5">
                      {row.aiTime}
                    </div>
                  </td>

                  {/* Actions Column */}
                  <td className="py-4.5 px-4 align-top">
                    <div className="flex flex-col gap-1.5 items-center">
                      <button
                        onClick={() => {
                          if (!draggedFar) {
                            if (onInspectNeedle) {
                              onInspectNeedle(selectRow(row.source));
                            } else if (onNavigate) {
                              onNavigate('start_monitoring');
                            }
                          }
                        }}
                        className={`w-full max-w-[150px] px-3.5 py-1.5 ${row.needleBtnClass} font-bold table-text-secondary rounded-xl transition-all shadow-2xs cursor-pointer active:scale-95`}
                      >
                        {row.needleBtn}
                      </button>
                      <button
                        onClick={() => !draggedFar && setSelectedPatient(row)}
                        className="w-full max-w-[150px] px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-medium table-text-secondary rounded-xl transition-all shadow-2xs cursor-pointer"
                      >
                        ดูผลการยืนยันล่าสุด
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row sm:flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            {tracking.loading ? 'กำลังโหลด...' : tracking.error ? <span className="text-red-600">{tracking.error}</span> : `ทั้งหมด ${filteredRows.length} รายการ`}
          </div>
        </div>
      </div>

      {/* Bottom Disclaimer Banner */}
      <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-3 sm:p-4 flex items-start sm:items-center gap-3 text-blue-950">
        <svg
          width="64"
          height="64"
          viewBox="0 0 46 46"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
        >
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
        <div className="text-[12px] sm:text-[14px]">
          <div className="font-bold text-blue-900">
            AI เป็นเครื่องมือสนับสนุนการตรวจสอบภาพ
          </div>
          <p className="text-blue-700 mt-0.5">
            ผล AI ไม่ใช่การวินิจฉัย และทุกการบันทึกต้องได้รับการยืนยันโดยเจ้าหน้าที่
          </p>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* PATIENT ANALYSIS DETAIL MODAL                                             */}
      {/* ========================================================================= */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="modal-panel bg-white rounded-2xl border border-slate-200/90 shadow-2xl max-w-[720px] w-full p-4 sm:p-7 space-y-3 sm:space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90dvh] overflow-y-auto no-scrollbar">
            {/* Modal Header */}
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold text-[#1E58E6] tracking-wider uppercase block">
                  PEDIVEINCARE AI
                </span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5 uppercase">
                  รายละเอียด INFILTRATION
                </h3>
                <p className="text-[12px] sm:text-[13px] text-slate-500 font-medium mt-0.5">
                  {selectedPatient.patientName} · {selectedPatient.hnAn} · {selectedPatient.ward} / {selectedPatient.source.patient.room ?? '-'} / {selectedPatient.bed} · {selectedPatient.source.label} {selectedPatient.site}
                </p>
              </div>
              <button
                onClick={() => setSelectedPatient(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Top Status Banner Card (White Box with Light Border) */}
            <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1E58E6] flex items-center justify-center shrink-0">
                  <Droplets className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-[#1E58E6] tracking-wider uppercase block">
                    INFILTRATION
                  </span>
                  <h4 className="text-[12px] sm:text-[15px] font-bold text-slate-900 leading-snug">
                    ภาวะสารน้ำรั่วออกนอกหลอดเลือด
                  </h4>
                  <p className="text-[12px] text-slate-500 font-normal mt-0.5">
                    {selectedPatient.source.latest_review.finding === 'observation_found' ? `ยืนยันพบข้อสังเกต · Grade ${selectedPatient.source.latest_review.grade}` : 'ยืนยันไม่พบข้อสังเกต'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-start sm:items-end shrink-0">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-600 border border-red-200/80 rounded-full text-[12px] font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{selectedPatient.aiType === 'review' ? 'รอการทบทวนผลล่าสุด' : 'ยืนยันผลแล้ว'}</span>
                </span>
                <span className="text-[11px] text-slate-400 font-medium mt-1">
                  ยืนยันเมื่อ {fmtDateTime(selectedPatient.source.latest_review.updated_at)}
                </span>
              </div>
            </div>

            {/* Side-by-Side Image Comparison (2 Cols Grid) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
              {/* Image 1: Baseline */}
              <div className="space-y-2">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 aspect-[4/3] bg-slate-100 shadow-2xs">
                  <img
                    src={selectedPatient.source.baseline_image_url ?? '/no-image.svg'}
                    alt="ภาพอ้างอิงเริ่มต้น"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-3 right-3 px-3 py-1 bg-slate-900/60 backdrop-blur-md text-white rounded-full text-[11px] font-semibold">
                    ภาพอ้างอิงเริ่มต้น
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-[12px] sm:text-[14px]">
                    ภาพอ้างอิงเริ่มต้น
                  </div>
                  <div className="text-[12px] text-slate-400 font-medium">
                    {fmtDateTime(selectedPatient.source.started_at)}
                  </div>
                </div>
              </div>

              {/* Image 2: Latest */}
              <div className="space-y-2">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 aspect-[4/3] bg-slate-100 shadow-2xs">
                  <img
                    src={selectedPatient.source.latest_analysis?.image_url ?? '/no-image.svg'}
                    alt="ภาพล่าสุด"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-3 right-3 px-3 py-1 bg-slate-900/60 backdrop-blur-md text-white rounded-full text-[11px] font-semibold">
                    ภาพรอบล่าสุด
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-[12px] sm:text-[14px]">
                    ภาพล่าสุด
                  </div>
                  <div className="text-[12px] text-slate-400 font-medium">
                    {fmtDateTime(selectedPatient.source.latest_analysis?.created_at)}
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Metric Summary Cards (Grid of 3) */}
            <div className="grid grid-cols-3 gap-3">
              {/* Metric 1 */}
              <div className="bg-slate-50/70 border border-slate-100 rounded-2xl p-3.5 space-y-1">
                <span className="text-slate-400 text-[12px] font-semibold block">Grade</span>
                <div className="text-xl sm:text-2xl font-extrabold text-[#1E58E6]">
                  Grade {selectedPatient.source.latest_review.grade}
                </div>
                <span className="text-slate-400 text-[11px] font-normal block">
                  บุคลากรทางการแพทย์ยืนยัน
                </span>
              </div>

              {/* Metric 2 */}
              <div className="bg-slate-50/70 border border-slate-100 rounded-2xl p-3.5 space-y-1">
                <span className="text-slate-400 text-[12px] font-semibold block">ระดับความเสี่ยง</span>
                <div className="text-xl sm:text-2xl font-extrabold" style={{ color: RISK_COLORS[selectedPatient.source.latest_review.grade] }}>
                  {riskByGrade[selectedPatient.source.latest_review.grade]}
                </div>
                <span className="text-slate-400 text-[11px] font-normal block truncate">
                  ข้อมูลจากผลที่ได้รับการยืนยัน
                </span>
              </div>

              {/* Metric 3 */}
              <div className="bg-slate-50/70 border border-slate-100 rounded-2xl p-3.5 space-y-1">
                <span className="text-slate-400 text-[12px] font-semibold block">ระดับความเชื่อมั่นของ AI</span>
                <div className="text-xl sm:text-2xl font-extrabold text-[#1E58E6]">
                  {selectedPatient.aiConfidence}
                </div>
                <span className="text-slate-400 text-[11px] font-normal block">
                  ค่าความมั่นใจของ AI
                </span>
              </div>
            </div>

            {/* Risk Gauge Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 px-1">
                <span>ต่ำ</span>
                <span>ปานกลาง</span>
                <span>สูง</span>
                <span>วิกฤต</span>
              </div>
              <div className="relative h-2.5 rounded-full overflow-hidden flex">
                <div className="w-1/4 bg-[#10B981]" />
                <div className="w-1/4 bg-[#F59E0B]" />
                <div className="w-1/4 bg-[#EA580C]" />
                <div className="w-1/4 bg-[#B91C1C]" />

                {/* Slider Dot Pin */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 shadow-md transform -translate-x-1/2"
                  style={{
                    left: `${(Math.max(selectedPatient.source.latest_review.grade, 1) - 0.5) * 25}%`,
                    borderColor: RISK_COLORS[selectedPatient.source.latest_review.grade]
                  }}
                />
              </div>
            </div>

            {/* Operator Info Footer Card */}
            <div className="bg-slate-50/80 border border-slate-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 text-[12px] sm:text-[13px]">
              <div>
                <span className="font-bold text-slate-900 block">
                  ผู้รับผิดชอบ {selectedPatient.source.latest_review.reviewer?.full_name ?? '-'}
                </span>
                <span className="text-slate-500 font-normal text-[12px]">
                  {selectedPatient.source.latest_review.reviewer?.position ?? '-'}
                </span>
              </div>
              <div className="text-slate-400 font-medium text-[12px]">
                ทบทวนเสร็จ {fmtTime(selectedPatient.source.latest_review.updated_at)}
              </div>
            </div>

            {/* Footer Close Button */}
            <div className="modal-actions pt-2 flex justify-end">
              <button
                onClick={() => setSelectedPatient(null)}
                className="px-6 py-2.5 bg-[#1E58E6] hover:bg-blue-700 text-white font-bold rounded-xl text-[12px] sm:text-[14px] shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
