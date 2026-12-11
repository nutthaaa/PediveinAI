import type { BoardRow, Patient, RoundBrief, Site } from './types';

type Preview = { patientId: number; site: Site; rounds: RoundBrief[] };
const previews: Preview[] = [];
const knownPatients = new Map<number, Patient>();
const listeners = new Set<() => void>();
let nextId = -1;
export const subscribePreviewSites = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const previewSiteCount = () => previews.length;
const notify = () => listeners.forEach(listener => listener());

export async function addPreviewSite(patientId: number, fields: { bodySide: string; location: string; vein: string; image: File | null }) {
  const now = Date.now();
  const at = (hours: number) => new Date(now + hours * 3600000).toISOString();
  const id = nextId--;
  const needle = (knownPatients.get(patientId)?.sites.length ?? 0) + 1;
  const image = fields.image ? await new Promise<string>((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('เปิดภาพตัวอย่างไม่สำเร็จ')); reader.readAsDataURL(fields.image!);
  }) : null;
  const rounds: RoundBrief[] = Array.from({ length: 84 }, (_, index) => ({
    id: nextId--, round_no: index + 1, due_at: at((index + 1) * 2), status: 'pending', completed_at: null,
    skip_reason: null, performed_by: null, image_url: null,
  }));
  const site: Site = {
    id, needle_no: needle, label: `เข็ม #${needle} (ตัวอย่าง)`, body_side: fields.bodySide, location: fields.location,
    vein: fields.vein, interval_hours: 2, duration_hours: 168, started_at: at(0), status: 'active',
    removed_at: null, removal_reason: null, baseline_image_url: image, elapsed_hours: 0, total_rounds: 84,
    completed_rounds: 0, skipped_rounds: 0, missed_rounds: 0, latest_analysis: null, ends_at: at(168),
    next_round: { ...rounds[0], schedule_status: 'upcoming' },
  };
  previews.push({ patientId, site, rounds });
  notify();
  return site;
}
function mergePatient(patient: Patient): Patient {
  const sites = previews.filter(p => p.patientId === patient.id).map(p => p.site);
  const merged = { ...patient, sites: [...patient.sites, ...sites], active_sites: patient.active_sites + sites.length };
  knownPatients.set(patient.id, merged);
  return merged;
}
export function mergePreviewSites(path: string, data: unknown): unknown {
  const pathname = path.split('?')[0];
  if (pathname === '/api/patients' && Array.isArray(data)) return (data as Patient[]).map(mergePatient);
  const detail = pathname.match(/^\/api\/patients\/(\d+)(?:\/(rounds))?$/);
  if (detail) {
    if (!detail[2] && data) return mergePatient(data as Patient);
    if (detail[2] && Array.isArray(data)) return [...data, ...previews.filter(p => p.patientId === Number(detail[1])).flatMap(p => p.rounds.map(round => ({ ...round, site: p.site, analysis: null })))];
  }
  const rows: BoardRow[] = previews.flatMap(p => {
    const patient = knownPatients.get(p.patientId);
    return patient ? [{ ...p.site, patient }] : [];
  });
  if (pathname === '/api/rounds/board' && Array.isArray(data)) return [...data, ...rows];
  if (pathname === '/api/dashboard/overview' && data && typeof data === 'object') {
    const overview = data as { rows: BoardRow[]; stats: Record<string, number> };
    const patientIds = new Set(rows.map(r => r.patient.id));
    const extraPatients = [...patientIds].filter(id => !overview.rows.some(r => r.patient.id === id)).length;
    return { ...overview, rows: [...overview.rows, ...rows], stats: { ...overview.stats,
      active_sites: overview.stats.active_sites + rows.length,
      tracked_patients: overview.stats.tracked_patients + extraPatients,
      upcoming: overview.stats.upcoming + rows.length,
      pending_today: overview.stats.pending_today + rows.length,
    } };
  }
  return data;
}
