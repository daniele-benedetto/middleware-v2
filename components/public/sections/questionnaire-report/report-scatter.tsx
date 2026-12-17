import { reportPalette } from "./report-palette";

export type ScatterPoint = { x: number; y: number };

type ScatterProps = {
  figureId: string;
  points: ScatterPoint[];
  median: { x: number; y: number };
  aboveShare: number;
  axisMinimum: number;
  axisMaximum: number;
  xLabel: string;
  yLabel: string;
  unit: string;
};

type Axis = { minimum: number; maximum: number; step: number };

type Frame = {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  roomy: boolean;
  fontSize: number;
  pointRadius: number;
};

const desktopFrame: Frame = {
  width: 760,
  height: 460,
  left: 52,
  right: 744,
  top: 12,
  bottom: 408,
  roomy: true,
  fontSize: 13,
  pointRadius: 5.5,
};

const mobileFrame: Frame = {
  width: 360,
  height: 420,
  left: 40,
  right: 348,
  top: 24,
  bottom: 380,
  roomy: false,
  fontSize: 11,
  pointRadius: 3.6,
};

const haloProps = {
  stroke: "#f7f0e7",
  strokeWidth: 5,
  strokeLinejoin: "round",
  paintOrder: "stroke",
} as const;

function niceStep(rawStep: number) {
  if (rawStep <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const factor = [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= rawStep) ?? 10;
  return factor * magnitude;
}

function createAxis(minimum: number, maximum: number): Axis {
  return { minimum, maximum, step: niceStep((maximum - minimum || 1) / 5) };
}

function createScale(frame: Frame, axis: Axis) {
  const span = axis.maximum - axis.minimum || 1;
  return {
    x: (value: number) => frame.left + ((value - axis.minimum) / span) * (frame.right - frame.left),
    y: (value: number) =>
      frame.bottom - ((value - axis.minimum) / span) * (frame.bottom - frame.top),
  };
}

function listTicks(axis: Axis) {
  const count = Math.round((axis.maximum - axis.minimum) / axis.step);
  return Array.from({ length: count + 1 }, (_, index) =>
    Number((axis.minimum + index * axis.step).toPrecision(12)),
  );
}

function formatValue(value: number, unit: string) {
  const number = value.toLocaleString("it-IT", { maximumFractionDigits: 1 });
  return unit ? `${number} ${unit}` : number;
}

function formatOffset(value: number, unit: string) {
  return `+${formatValue(value, unit)}`;
}

function jitter(index: number, amplitude: number) {
  const seed = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return (seed - Math.floor(seed) - 0.5) * 2 * amplitude;
}

function describePoint(point: ScatterPoint, props: ScatterProps) {
  return `${props.xLabel}: ${formatValue(point.x, props.unit)}\n${props.yLabel}: ${formatValue(point.y, props.unit)}`;
}

function ScatterSvg(props: ScatterProps & { frame: Frame; className: string }) {
  const { frame, points, median, aboveShare, className, unit } = props;
  const axis = createAxis(props.axisMinimum, props.axisMaximum);
  const scale = createScale(frame, axis);
  const ticks = listTicks(axis);
  const guides = [axis.step / 2, axis.step];
  const jitterAmplitude = axis.step * 0.04;
  const corner = (value: number) => ({ x: scale.x(value), y: scale.y(value) });
  const origin = corner(axis.minimum);
  const end = corner(axis.maximum);
  const medianX = scale.x(median.x);
  const medianY = scale.y(median.y);
  const clipId = `scatter-${props.figureId}-${frame.width}`;
  const callout = frame.roomy
    ? {
        anchor: "end" as const,
        text: { x: medianX - 50, y: medianY - 76 },
        lineStart: { x: medianX - 46, y: medianY - 54 },
        lineEnd: { x: medianX - 9, y: medianY - 7 },
      }
    : {
        anchor: "start" as const,
        text: { x: frame.left + 14, y: frame.top + 66 },
        lineStart: { x: frame.left + 40, y: frame.top + 90 },
        lineEnd: { x: medianX - 6, y: medianY - 6 },
      };

  return (
    <svg
      viewBox={`0 0 ${frame.width} ${frame.height}`}
      className={className}
      role="img"
      aria-label={`${props.xLabel} e ${props.yLabel} per ogni persona. Il ${aboveShare}% sta sopra la diagonale.`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={frame.left}
            y={frame.top}
            width={frame.right - frame.left}
            height={frame.bottom - frame.top}
          />
        </clipPath>
      </defs>
      <g className="font-ui" fontSize={frame.fontSize}>
        <path
          d={`M${origin.x},${origin.y}L${end.x},${end.y}L${origin.x},${end.y}Z`}
          fill={reportPalette.accent}
          opacity={0.07}
        />

        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={frame.left}
              x2={frame.right}
              y1={scale.y(tick)}
              y2={scale.y(tick)}
              stroke="#000"
              strokeOpacity={tick === axis.minimum ? 1 : 0.1}
            />
            <line
              x1={scale.x(tick)}
              x2={scale.x(tick)}
              y1={frame.top}
              y2={frame.bottom}
              stroke="#000"
              strokeOpacity={tick === axis.minimum ? 1 : 0.1}
            />
            <text x={frame.left - 8} y={scale.y(tick) + 4} textAnchor="end" fill="rgba(0,0,0,.62)">
              {formatValue(tick, "")}
            </text>
            <text
              x={scale.x(tick)}
              y={frame.bottom + 18}
              textAnchor="middle"
              fill="rgba(0,0,0,.62)"
            >
              {formatValue(tick, "")}
            </text>
          </g>
        ))}

        <g clipPath={`url(#${clipId})`}>
          {guides.map((offset) => (
            <line
              key={offset}
              x1={scale.x(axis.minimum)}
              y1={scale.y(axis.minimum + offset)}
              x2={scale.x(axis.maximum - offset)}
              y2={scale.y(axis.maximum)}
              stroke="#000"
              strokeOpacity={0.28}
              strokeDasharray="3 4"
            />
          ))}
          <line x1={origin.x} y1={origin.y} x2={end.x} y2={end.y} stroke="#000" strokeWidth={1.5} />

          {points.map((point, index) => {
            const above = point.y > point.x;
            return (
              <circle
                key={index}
                cx={scale.x(point.x + jitter(index, jitterAmplitude))}
                cy={scale.y(point.y + jitter(index + 7919, jitterAmplitude))}
                r={frame.pointRadius}
                fill={above ? reportPalette.accent : "#8f877d"}
                fillOpacity={above ? 0.88 : 0.75}
                stroke="#f7f0e7"
                strokeWidth={1.4}
                data-tip={describePoint(point, props)}
              />
            );
          })}
        </g>

        {guides.map((offset) => (
          <text
            key={offset}
            {...haloProps}
            x={scale.x(axis.maximum - offset) - 6}
            y={frame.top + (frame.roomy ? 16 : 13)}
            fill="rgba(0,0,0,.62)"
            fontWeight={700}
            textAnchor="end"
          >
            {formatOffset(offset, unit)}
          </text>
        ))}
        <text
          {...haloProps}
          x={frame.right - 12}
          y={frame.bottom - 32}
          textAnchor="end"
          fontWeight={900}
          fill="#000"
        >
          Linea nera
        </text>
        <text
          {...haloProps}
          x={frame.right - 12}
          y={frame.bottom - 14}
          textAnchor="end"
          fill="#000"
        >
          valori uguali
        </text>

        <circle
          cx={medianX}
          cy={medianY}
          r={frame.roomy ? 11 : 8}
          fill="none"
          stroke="#000"
          strokeWidth={2.5}
        />
        <line
          x1={callout.lineStart.x}
          y1={callout.lineStart.y}
          x2={callout.lineEnd.x}
          y2={callout.lineEnd.y}
          stroke="#000"
          strokeWidth={1.5}
        />
        <text
          {...haloProps}
          x={callout.text.x}
          y={callout.text.y}
          textAnchor={callout.anchor}
          fontWeight={900}
          fill="#000"
        >
          Valori centrali
        </text>
        <text
          {...haloProps}
          x={callout.text.x}
          y={callout.text.y + 16}
          textAnchor={callout.anchor}
          fill="#000"
        >
          {formatValue(median.x, unit)} → {formatValue(median.y, unit)}
        </text>

        <text
          x={frame.left + 14}
          y={frame.top + (frame.roomy ? 28 : 20)}
          fontWeight={900}
          fontSize={frame.roomy ? 16 : 13}
          fill={reportPalette.accent}
        >
          {aboveShare}% sopra la linea nera
        </text>
        <text x={frame.left + 14} y={frame.top + (frame.roomy ? 48 : 36)} fill="rgba(0,0,0,.62)">
          {props.yLabel} oltre {props.xLabel.toLowerCase()}
        </text>

        <text
          x={(frame.left + frame.right) / 2}
          y={frame.height - 6}
          textAnchor="middle"
          fontWeight={800}
          letterSpacing="0.08em"
          fill="#000"
        >
          {props.xLabel.toUpperCase()} →
        </text>
        <text
          x={12}
          y={(frame.top + frame.bottom) / 2}
          textAnchor="middle"
          fontWeight={800}
          letterSpacing="0.08em"
          fill="#000"
          transform={`rotate(-90 12 ${(frame.top + frame.bottom) / 2})`}
        >
          {props.yLabel.toUpperCase()} →
        </text>
      </g>
    </svg>
  );
}

export function ReportScatter(props: ScatterProps) {
  return (
    <>
      <ScatterSvg {...props} frame={desktopFrame} className="hidden h-auto w-full md:block" />
      <ScatterSvg {...props} frame={mobileFrame} className="block h-auto w-full md:hidden" />
    </>
  );
}
