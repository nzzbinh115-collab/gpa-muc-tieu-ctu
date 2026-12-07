import type { SemesterSummary } from '../lib/ctuGpa';

interface GpaTrendChartProps {
  semesters: SemesterSummary[];
}

export function GpaTrendChart({ semesters }: GpaTrendChartProps) {
  const points = semesters.filter(
    (s) => s.semesterGpa !== null || s.cumulativeGpa !== null
  );

  if (points.length === 0) {
    return null;
  }

  const height = 178;
  const padTop = 24;
  const padBottom = 30;
  const padLeft = 42;
  const padRight = 40;
  const plotHeight = height - padTop - padBottom;

  const stepX = points.length <= 4 ? 82 : 68;
  const width = Math.max(
    320,
    padLeft + padRight + Math.max(1, points.length - 1) * stepX
  );

  const getX = (idx: number) => {
    if (points.length === 1) return padLeft + (width - padLeft - padRight) / 2;
    return padLeft + (idx * (width - padLeft - padRight)) / (points.length - 1);
  };

  const getY = (gpa: number) => {
    const clamped = Math.max(0, Math.min(4, gpa));
    return padTop + plotHeight - (clamped / 4) * plotHeight;
  };

  const semCoords = points
    .map((p, i) =>
      p.semesterGpa !== null
        ? { x: getX(i), y: getY(p.semesterGpa), val: p.semesterGpa }
        : null
    )
    .filter((c): c is { x: number; y: number; val: number } => c !== null);

  const cumCoords = points
    .map((p, i) =>
      p.cumulativeGpa !== null
        ? { x: getX(i), y: getY(p.cumulativeGpa), val: p.cumulativeGpa }
        : null
    )
    .filter((c): c is { x: number; y: number; val: number } => c !== null);

  const toPath = (coords: { x: number; y: number }[]) =>
    coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

  return (
    <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <h2 className="text-[14px] font-bold text-[var(--ink)]">
          Biểu đồ GPA qua các kỳ
        </h2>
        <div className="flex items-center gap-3 text-[11.5px] font-medium text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--chart-sem)]" />
            GPA kỳ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--chart-cum)]" />
            Tích lũy
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl bg-[var(--surface-elevated)] px-2 pt-2 pb-1">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block mx-auto select-none"
          role="img"
          aria-label="Biểu đồ GPA học kỳ và GPA tích lũy"
        >
          {/* Horizontal reference gridlines */}
          {[4, 3, 2, 1].map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="var(--chart-grid)"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 14}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="var(--chart-axis)"
                  fontSize="10"
                  className="tabular-nums"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Semester GPA line (emerald dashed) */}
          {semCoords.length > 1 && (
            <path
              d={toPath(semCoords)}
              fill="none"
              stroke="var(--chart-sem)"
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Cumulative GPA line (ink solid) */}
          {cumCoords.length > 1 && (
            <path
              d={toPath(cumCoords)}
              fill="none"
              stroke="var(--chart-cum)"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Semester GPA points & labels */}
          {semCoords.map((c, idx) => (
            <g key={`sem-${idx}`}>
              <circle
                cx={c.x}
                cy={c.y}
                r="4"
                fill="var(--chart-dot-bg)"
                stroke="var(--chart-sem)"
                strokeWidth="2"
              />
              <text
                x={c.x}
                y={c.y + 15}
                textAnchor="middle"
                fill="var(--chart-sem)"
                fontSize="10"
                fontWeight="600"
                className="tabular-nums"
              >
                {c.val.toFixed(2)}
              </text>
            </g>
          ))}

          {/* Cumulative GPA points & labels */}
          {cumCoords.map((c, idx) => (
            <g key={`cum-${idx}`}>
              <circle cx={c.x} cy={c.y} r="4.2" fill="var(--chart-cum)" />
              <text
                x={c.x}
                y={Math.max(12, c.y - 8)}
                textAnchor="middle"
                fill="var(--chart-cum)"
                fontSize="10.5"
                fontWeight="700"
                className="tabular-nums"
              >
                {c.val.toFixed(2)}
              </text>
            </g>
          ))}

          {/* X-axis semester labels */}
          {points.map((p, idx) => (
            <text
              key={p.semester.id}
              x={getX(idx)}
              y={height - 8}
              textAnchor="middle"
              fill="var(--chart-label)"
              fontSize="10.5"
              fontWeight="500"
              className="tabular-nums"
            >
              {p.shortLabel}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
