"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseCredentials } from "@/lib/supabase/shared";

type Props = {
  courseId: string;
  kind: "video" | "pdf";
};

const limits = {
  video: 100 * 1024 * 1024,
  pdf: 15 * 1024 * 1024,
};

export function CourseFileUpload({ courseId, kind }: Props) {
  const [path, setPath] = useState("");
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);

  async function uploadFile(file?: File) {
    setPath("");
    setStatus("");
    if (!file) return;

    const isVideo = kind === "video";
    const validVideo = ["video/mp4", "video/webm"].includes(file.type);
    if ((isVideo && !validVideo) || (!isVideo && file.type !== "application/pdf")) {
      setStatus(isVideo ? "اختر ملف فيديو MP4 أو WebM." : "اختر ملف PDF صحيحًا.");
      return;
    }
    if (file.size > limits[kind]) {
      setStatus(isVideo ? "الحد الأقصى لحجم الفيديو 100 ميجابايت." : "الحد الأقصى لحجم PDF هو 15 ميجابايت.");
      return;
    }

    setUploading(true);
    try {
      const { url, key } = getSupabaseCredentials();
      const supabase = createBrowserClient(url, key);
      const extension = isVideo ? file.type === "video/mp4" ? "mp4" : "webm" : "pdf";
      const folder = isVideo ? "videos" : "materials";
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
        <span>{kind === "video" ? "رفع فيديو خاص (MP4/WebM، حتى 100 ميجابايت)" : "ملف PDF للدرس (حتى 15 ميجابايت)"}</span>
        <input
          type="file"
          accept={kind === "video" ? "video/mp4,video/webm" : "application/pdf"}
          disabled={uploading}
          onChange={(event) => void uploadFile(event.target.files?.[0])}
        />
      </label>
      <input type="hidden" name={kind === "video" ? "video_path" : "pdf_path"} value={path} />
      {status && <small className={path ? "upload-success" : "upload-error"} role="status">{status}</small>}
      {uploading && <small className="upload-progress">جارٍ رفع الملف بأمان إلى التخزين الخاص...</small>}
    </div>
  );
}
