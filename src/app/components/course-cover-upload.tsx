"use client";

import { useState } from "react";
import { uploadCourseCover } from "@/app/actions/admin";

const maxImageSize = 5 * 1024 * 1024;
const imageExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function CourseCoverUpload({ initialPath = "" }: { initialPath?: string }) {
  const [path, setPath] = useState(initialPath);
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadFailed, setUploadFailed] = useState(false);

  async function uploadCover(file?: File) {
    setStatus("");
    setUploadFailed(false);
    if (!file) return;

    const extension = imageExtensions[file.type];
    if (!extension) {
      setUploadFailed(true);
      setStatus("اختر صورة بصيغة JPG أو PNG أو WebP.");
      return;
    }
    if (file.size > maxImageSize) {
      setUploadFailed(true);
      setStatus("الحد الأقصى لحجم صورة الدورة 5 ميجابايت.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.set("cover", file);
      const result = await uploadCourseCover(formData);
      if (!result.path) {
        throw new Error(result.error ?? "تعذر رفع الصورة.");
      }
      const objectPath = result.path;

      setPath(objectPath);
      setStatus(`تم رفع صورة ${file.name} بنجاح.`);
    } catch (error) {
      setUploadFailed(true);
      setStatus(
        error instanceof Error
          ? `تعذر رفع الصورة: ${error.message}`
          : "تعذر رفع الصورة.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="upload-field">
      <label className="form-field">
        <span>صورة غلاف الدورة (JPG أو PNG أو WebP، حتى 5 ميجابايت)</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploading}
          onChange={(event) => void uploadCover(event.target.files?.[0])}
        />
      </label>
      <input type="hidden" name="cover_path" value={path} />
      {status && (
        <small className={uploadFailed ? "upload-error" : "upload-success"} role="status">
          {status}
        </small>
      )}
      {uploading && <small className="upload-progress">جارٍ رفع صورة الدورة...</small>}
    </div>
  );
}
