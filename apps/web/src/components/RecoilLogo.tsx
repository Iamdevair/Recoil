import React from "react";

export function RecoilLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="recoil-nav-bg"
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="52%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient
          id="recoil-nav-shine"
          x1="12"
          y1="6"
          x2="48"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#recoil-nav-bg)" />
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.3"
        strokeWidth="1.5"
      />
      <path
        d="M16 4H48C54.6274 4 60 9.37258 60 16V24C48 31 28 33 4 28V16C4 9.37258 9.37258 4 16 4Z"
        fill="url(#recoil-nav-shine)"
      />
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
