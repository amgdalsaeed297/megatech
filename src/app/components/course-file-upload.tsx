"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseCredentials } from "@/lib/supabase/shared";

type Props = {
  courseId: string;
};

const maxPdfSize = 15 * 1024 * 1024;
const maxVideoSize = 100 * 1024 * 1024;

export function CourseFileUpload({ courseId }: Props) {
  const [videoPath, setVideoPath] = useState("");
  const [videoStatus, setVideoStatus] = useState("");
  const [pdfPath, setPdfPath] = useState("");
  const [pdfStatus, setPdfStatus] = useState("");
  const [uploading, setUploading] = useState(false);

  async function uploadFile(kind: "video" | "pdf", file?: File) {
    const setPath = kind === "video" ? setVideoPath : setPdfPath;
    const setStatus = kind === "video" ? setVideoStatus : setPdfStatus;
    setPath("");
    setStatus("");
    if (!file) return;

    if (kind === "video") {
      if (!["video/mp4", "video/webm"].includes(file.type)) {
        setStatus("اختر فيديو بصيغة MP4 أو WebM.");
        return;
      }
      if (file.size > maxVideoSize) {
        setStatus("الحد الأقصى لحجم الفيديو هو 100 ميجابايت.");
        return;
      }
    } else {
      if (file.type !== "application/pdf") {
        setStatus("اختر ملف PDF صحيحًا.");
        return;
      }
      if (file.size > maxPdfSize) {
        setStatus("الحد الأقصى لحجم PDF هو 15 ميجابايت.");
        return;
      }
    }

    setUploading(true);
    try {
      const { url, key } = getSupabaseCredentials();
      const supabase = createBrowserClient(url, key);
      const extension = kind === "video"
        ? (file.type === "video/mp4" ? "mp4" : "webm")
        : "pdf";
      const folder = kind === "video" ? "videos" : "materials";
      const objectPath = `${courseId}/${folder}/${crypto.randomUUID()}.${extension}`;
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
      setStatus(`تم رفع ${kind === "video" ? "الفيديو" : "الملف"} ${file.name} بنجاح.`);
    } catch (error) {
      const label = kind === "video" ? "الفيديو" : "الملف";
      setStatus(error instanceof Error ? `تعذر رفع ${label}: ${error.message}` : `تعذر رفع ${label}.`);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="upload-field">
      <label className="form-field">
        <span>ملف فيديو للدرس (MP4 أو WebM، حتى 100 ميجابايت)</span>
        <input
          type="file"
          accept="video/mp4,video/webm"
          disabled={uploading}
          onChange={(event) => void uploadFile("video", event.target.files?.[0])}
        />
      </label>
      <input type="hidden" name="video_path" value={videoPath} />
      {videoStatus && <small className={videoPath ? "upload-success" : "upload-error"} role="status">{videoStatus}</small>}
      <label className="form-field">
        <span>ملف PDF للدرس (حتى 15 ميجابايت)</span>
        <input
          type="file"
          accept="application/pdf"
          disabled={uploading}
          onChange={(event) => void uploadFile("pdf", event.target.files?.[0])}
        />
      </label>
      <input type="hidden" name="pdf_path" value={pdfPath} />
      {pdfStatus && <small className={pdfPath ? "upload-success" : "upload-error"} role="status">{pdfStatus}</small>}
      {uploading && <small className="upload-progress">جارٍ رفع الملف بأمان إلى التخزين الخاص...</small>}
    </div>
  );
}
