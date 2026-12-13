import React from "react";

export function RecoilLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="60" height="60" rx="12" fill="#0B5CAD" />
      <path
        d="M21 47V19.5C21 18.1193 22.1193 17 23.5 17H34.5C40.299 17 45 21.2533 45 26.5C45 31.7467 40.299 36 34.5 36H27.5L44 47"
        stroke="#FFFFFF"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="34.2" cy="26.5" r="3.4" fill="#FFFFFF" />
    </svg>
  );
}
