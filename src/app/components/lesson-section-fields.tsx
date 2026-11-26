"use client";

import { useState } from "react";

type Props = {
  sections: Array<{ id: string; title: string }>;
};

export function LessonSectionFields({ sections }: Props) {
  const [sectionId, setSectionId] = useState("");

  return (
    <div className="course-fields-grid">
      <label className="form-field">
        <span>القسم</span>
        <select
          name="section_id"
          value={sectionId}
          onChange={(event) => setSectionId(event.target.value)}
        >
          <option value="">إنشاء قسم جديد</option>
          {sections.map((section) => (
            <option key={section.id} value={section.id}>{section.title}</option>
          ))}
        </select>
      </label>
      <label className="form-field">
        <span>{sectionId ? "اسم القسم الجديد (اتركه فارغًا)" : "اسم القسم الجديد (مطلوب)"}</span>
        <input
          name="section_title"
          maxLength={120}
          placeholder="مثال: الوحدة الأولى"
          required={!sectionId}
        />
      </label>
    </div>
  );
}
