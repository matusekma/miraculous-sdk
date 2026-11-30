export function Slider({ label, value, min, max, onChange, showValue = true }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void; showValue?: boolean }) {
  return <label className="mg-slider"><span>{label} {showValue && <output>{Math.round(value)}</output>}</span><input type="range" min={min} max={max} value={value} onChange={e => onChange(Number(e.target.value))} /></label>
}
