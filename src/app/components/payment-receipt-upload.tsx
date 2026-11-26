"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseCredentials } from "@/lib/supabase/shared";

type Props = {
  studentId: string;
};

export function PaymentReceiptUpload({ studentId }: Props) {
  const [path, setPath] = useState("");
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);

  async function upload(file?: File) {
    setPath("");
    setMessage("");
    if (!file) return;
    if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
      setMessage("الإيصال يجب أن يكون بصيغة PDF أو JPG أو PNG.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setMessage("الحد الأقصى لحجم الإيصال 15 ميجابايت.");
      return;
    }

    setUploading(true);
    try {
      const { url, key } = getSupabaseCredentials();
      const supabase = createBrowserClient(url, key);
      const extension = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
      const objectPath = `${studentId}/payments/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage
        .from("payment-receipts")
        .upload(objectPath, file, { contentType: file.type, upsert: false });
      if (error) throw new Error(error.message);
      setPath(objectPath);
      setMessage(`تم رفع ${file.name} بنجاح.`);
    } catch (error) {
      setMessage(error instanceof Error ? `تعذر رفع الإيصال: ${error.message}` : "تعذر رفع الإيصال.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="upload-field">
      <label className="form-field">
        <span>إيصال التحويل (PDF / JPG / PNG، حتى 15 ميجابايت)</span>
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          disabled={uploading}
          onChange={(event) => void upload(event.target.files?.[0])}
        />
      </label>
      <input type="hidden" name="receipt_path" value={path} />
      {message && <small className={path ? "upload-success" : "upload-error"} role="status">{message}</small>}
      {uploading && <small className="upload-progress">جارٍ رفع الإيصال إلى مساحة خاصة...</small>}
    </div>
  );
}
