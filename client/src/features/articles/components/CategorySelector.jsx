// client/src/features/articles/components/CategorySelector.jsx

import React from "react";
import { FaLandmark, FaMountain, FaPalette, FaComments, FaUtensils, FaUsers } from "react-icons/fa";

const CATEGORY_ICON_MAP = {
  history: <FaLandmark className="text-amber-700" />,
  places: <FaMountain className="text-blue-700" />,
  culture: <FaPalette className="text-purple-700" />,
  languages: <FaComments className="text-emerald-700" />,
  food: <FaUtensils className="text-rose-700" />,
  "people-data": <FaUsers className="text-indigo-700" />
};

export default function CategorySelector({
  categories = [],
  selectedCategoryId = "",
  onChange,
  disabled = false,
  error = null
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <label
          id="category-selector-label"
          className="block text-sm font-semibold text-slate-800"
        >
          Controlled Category <span className="text-red-500" aria-hidden="true">*</span>
        </label>
        <span className="text-xs text-slate-500 font-ui">
          6 Regional Knowledge Domains
        </span>
      </div>

      <p className="text-xs text-slate-500">
        Every reference article must anchor directly to one of the six established Gilgit-Baltistan domains.
      </p>

      <div
        role="radiogroup"
        aria-labelledby="category-selector-label"
        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1"
      >
        {categories.map((cat) => {
          const isSelected = selectedCategoryId === cat._id;
          const icon = CATEGORY_ICON_MAP[cat.key] || <FaLandmark />;

          return (
            <button
              key={cat._id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(cat._id)}
              className={`flex items-start gap-3 p-3 text-left rounded-lg border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-1 ${
                isSelected
                  ? "border-blue-600 bg-blue-50/70 shadow-xs ring-1 ring-blue-600"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
              } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <div
                className={`mt-0.5 p-2 rounded-md ${
                  isSelected ? "bg-white shadow-xs" : "bg-slate-100 text-slate-600"
                }`}
                aria-hidden="true"
              >
                {icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-slate-900 leading-tight">
                  {cat.name}
                </div>
                {cat.description && (
                  <div className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {cat.description}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <p className="text-xs text-red-600 font-medium mt-1.5" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
