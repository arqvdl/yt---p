import React from 'react';

interface ParamSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  id?: string;
}

export const ParamSlider: React.FC<ParamSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
  id,
}) => {
  const inputId = id || `param-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const safeVal = Number.isFinite(value) ? value : min;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-slate-300 truncate">
          {label}
        </label>
        <div className="flex items-center gap-1 shrink-0">
          <input
            id={inputId}
            aria-label={`${label} numeric value`}
            type="number"
            value={safeVal}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              if (!Number.isNaN(parsed)) {
                onChange(parsed);
              }
            }}
            className="w-16 rounded bg-[#0B0D11] border border-[#2A3040] px-1.5 py-0.5 text-right text-xs font-mono tabular-nums text-slate-100 focus:border-[#FF2D2D] focus:outline-none"
          />
          {unit && <span className="text-[11px] font-mono text-slate-400">{unit}</span>}
        </div>
      </div>
      <input
        aria-label={`${label} slider`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, safeVal))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-[#232834] rounded-lg cursor-pointer"
      />
    </div>
  );
};
