"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseCredentials } from "@/lib/supabase/shared";

type Props = {
  courseId: string;
};

const maxPdfSize = 15 * 1024 * 1024;

export function CourseFileUpload({ courseId }: Props) {
  const [path, setPath] = useState("");
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);

  async function uploadFile(file?: File) {
    setPath("");
    setStatus("");
    if (!file) return;

    if (file.type !== "application/pdf") {
      setStatus("اختر ملف PDF صحيحًا.");
      return;
    }
    if (file.size > maxPdfSize) {
      setStatus("الحد الأقصى لحجم PDF هو 15 ميجابايت.");
      return;
    }

    setUploading(true);
    try {
      const { url, key } = getSupabaseCredentials();
      const supabase = createBrowserClient(url, key);
      const objectPath = `${courseId}/materials/${crypto.randomUUID()}.pdf`;
      const { error } = await supabase.storage
        .from("course-materials")
        .upload(objectPath, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });
      if (error) {
        throw new Error(error.message);
      }
      setPath(objectPath);
      setStatus(`تم رفع ${file.name} بنجاح.`);
    } catch (error) {
      setStatus(error instanceof Error ? `تعذر رفع الملف: ${error.message}` : "تعذر رفع الملف.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="upload-field">
      <label className="form-field">
        <span>ملف PDF للدرس (حتى 15 ميجابايت)</span>
        <input
          type="file"
          accept="application/pdf"
          disabled={uploading}
          onChange={(event) => void uploadFile(event.target.files?.[0])}
        />
      </label>
      <input type="hidden" name="pdf_path" value={path} />
      {status && <small className={path ? "upload-success" : "upload-error"} role="status">{status}</small>}
      {uploading && <small className="upload-progress">جارٍ رفع الملف بأمان إلى التخزين الخاص...</small>}
    </div>
  );
}
