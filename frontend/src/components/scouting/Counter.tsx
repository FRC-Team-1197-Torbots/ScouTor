import "./Counter.css";

interface CounterProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  onLog?: (delta: 1 | -1) => void;
}

export default function Counter({ label, value, onChange, min = 0, max, onLog }: CounterProps) {
  function decrement() {
    const next = Math.max(min, value - 1);
    if (next !== value) { onChange(next); onLog?.(-1); }
  }
  function increment() {
    const next = max !== undefined ? Math.min(max, value + 1) : value + 1;
    if (next !== value) { onChange(next); onLog?.(1); }
  }

  return (
    <div className="counter">
      <span className="counter-label">{label}</span>
      <div className="counter-controls">
        <button
          className="counter-btn"
          onClick={decrement}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          type="button"
        >
          −
        </button>
        <span className="counter-value">{value}</span>
        <button
          className="counter-btn"
          onClick={increment}
          disabled={max !== undefined && value >= max}
          aria-label={`Increase ${label}`}
          type="button"
        >
          +
        </button>
      </div>
    </div>
  );
}
