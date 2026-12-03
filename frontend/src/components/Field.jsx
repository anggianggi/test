/** Label dan kontrol formulir dengan gaya OSS yang konsisten. */
export default function Field({ label, children, className = '' }) {
  return <label className={`field ${className}`.trim()}>{label}{children}</label>;
}
