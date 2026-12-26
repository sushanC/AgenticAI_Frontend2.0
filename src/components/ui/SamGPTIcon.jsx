/**
 * Minimal geometric assistant mark for SamGPT.
 * Matches the clean centered silhouette aesthetic while keeping SamGPT branding.
 */
export default function SamGPTIcon({ size = 44, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 6C13.507 6 5 13.611 5 23c0 4.35 1.825 8.316 4.828 11.32L8.5 41.2c-.17.88.72 1.57 1.52 1.18l7.32-3.57C19.42 39.58 21.66 40 24 40c10.493 0 19-7.611 19-17S34.493 6 24 6Z"
        fill="currentColor"
      />
      <rect x="14.5" y="17.5" width="19" height="11.5" rx="5.75" fill="#07318A" />
      <circle cx="20.25" cy="23.25" r="2.2" fill="currentColor" />
      <circle cx="27.75" cy="23.25" r="2.2" fill="currentColor" />
    </svg>
  );
}
