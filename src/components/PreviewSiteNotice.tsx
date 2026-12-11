import { useSyncExternalStore } from 'react';
import { previewSiteCount, subscribePreviewSites } from '../api/previewSites';

export function PreviewSiteNotice() {
  const count = useSyncExternalStore(subscribePreviewSites, previewSiteCount);
  if (!count) return null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">
      มี IV Site ตัวอย่าง {count} ตำแหน่ง สำหรับดูหน้า frontend เท่านั้น ยังไม่ได้ตรวจด้วย AI หรือบันทึกลง backend · รีเฟรชเพื่อล้างข้อมูลตัวอย่าง
    </div>
  );
}
