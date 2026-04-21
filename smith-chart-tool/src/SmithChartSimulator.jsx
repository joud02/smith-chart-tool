import { useMemo, useState } from "react";

const SIZE = 700;
const CX = SIZE / 2;
const CY = SIZE / 2;
const RADIUS = SIZE * 0.42;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round(value, digits = 4) {
  if (!Number.isFinite(value)) return "—";
  const p = 10 ** digits;
  return Math.round(value * p) / p;
}

function complex(re, im) {
  return { re, im };
}

function cAdd(a, b) {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a, b) {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cDiv(a, b) {
  const den = b.re * b.re + b.im * b.im;
  if (den < 1e-12) return { re: Infinity, im: Infinity };
  return {
    re: (a.re * b.re + a.im * b.im) / den,
    im: (a.im * b.re - a.re * b.im) / den,
  };
}

function cAbs(a) {
  return Math.hypot(a.re, a.im);
}

function cAngle(a) {
  return Math.atan2(a.im, a.re);
}

function gammaFromImpedance(r, x) {
  const z = complex(r, x);
  return cDiv(cSub(z, complex(1, 0)), cAdd(z, complex(1, 0)));
}

function impedanceFromGamma(gamma) {
  return cDiv(cAdd(complex(1, 0), gamma), cSub(complex(1, 0), gamma));
}

function admittanceFromGamma(gamma) {
  const z = impedanceFromGamma(gamma);
  return cDiv(complex(1, 0), z);
}

function gammaToXY(gamma) {
  return {
    x: CX + gamma.re * RADIUS,
    y: CY - gamma.im * RADIUS,
  };
}

function xyToGamma(x, y) {
  return {
    re: clamp((x - CX) / RADIUS, -1, 1),
    im: clamp((CY - y) / RADIUS, -1, 1),
  };
}

function insideChart(gamma) {
  return cAbs(gamma) <= 1.0001;
}

function buildPath(points) {
  const valid = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!valid.length) return "";
  return valid.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
}

function generateResistanceCurve(r) {
  const pts = [];
  for (let x = -120; x <= 120; x += 0.5) {
    const gamma = gammaFromImpedance(r, x);
    if (insideChart(gamma)) pts.push(gammaToXY(gamma));
  }
  return buildPath(pts);
}

function generateReactanceCurve(xConst) {
  const pts = [];
  for (let r = 0; r <= 120; r += 0.2) {
    const gamma = gammaFromImpedance(r, xConst);
    if (insideChart(gamma)) pts.push(gammaToXY(gamma));
  }
  return buildPath(pts);
}

function generateSWRPath(mag) {
  const rr = clamp(mag, 0, 1) * RADIUS;
  return `M ${CX + rr} ${CY} A ${rr} ${rr} 0 1 0 ${CX - rr} ${CY} A ${rr} ${rr} 0 1 0 ${CX + rr} ${CY}`;
}

function formatComplex(z, digits = 4) {
  return `${round(z.re, digits)} ${z.im >= 0 ? "+" : "-"} j${Math.abs(Number(round(z.im, digits)))}`;
}

function LabelRow({ label }) {
  return <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{label}</div>;
}

function ToggleRow({ label, checked, onChange }) {
  return (
    <label
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        border: "1px solid #cbd5e1",
        borderRadius: 12,
        padding: 12,
      }}
    >
      <span style={{ fontSize: 14 }}>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function InfoBox({ title, value }) {
  return (
    <div
      style={{
        border: "1px solid #e2e8f0",
        background: "#f8fafc",
        borderRadius: 14,
        padding: 12,
        marginBottom: 10,
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 700, color: "#334155", marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 14, color: "#0f172a" }}>{value}</div>
    </div>
  );
}

function buttonStyle(active) {
  return {
    padding: "10px 14px",
    borderRadius: 12,
    border: "1px solid #cbd5e1",
    background: active ? "#0f172a" : "#f8fafc",
    color: active ? "white" : "#0f172a",
    cursor: "pointer",
  };
}

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid #cbd5e1",
  fontSize: 14,
};

const smallButton = {
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  cursor: "pointer",
};

export default function SmithChartSimulator() {
  const [mode, setMode] = useState("impedance");
  const [z0, setZ0] = useState(50);
  const [r, setR] = useState(1);
  const [x, setX] = useState(0.5);
  const [showAdmittance, setShowAdmittance] = useState(true);
  const [showSWR, setShowSWR] = useState(true);

  const gamma = useMemo(() => {
    if (mode === "impedance") return gammaFromImpedance(r, x);
    const y = complex(r, x);
    const z = cDiv(complex(1, 0), y);
    return cDiv(cSub(z, complex(1, 0)), cAdd(z, complex(1, 0)));
  }, [r, x, mode]);

  const zNorm = useMemo(() => impedanceFromGamma(gamma), [gamma]);
  const yNorm = useMemo(() => admittanceFromGamma(gamma), [gamma]);
  const zActual = useMemo(() => ({ re: zNorm.re * z0, im: zNorm.im * z0 }), [zNorm, z0]);

  const gammaMag = cAbs(gamma);
  const gammaAngDeg = (cAngle(gamma) * 180) / Math.PI;
  const vswr = gammaMag >= 0.999999 ? Infinity : (1 + gammaMag) / (1 - gammaMag);
  const returnLoss = gammaMag <= 1e-9 ? Infinity : -20 * Math.log10(gammaMag);

  function setFromGamma(g) {
    const z = impedanceFromGamma(g);
    const y = admittanceFromGamma(g);
    if (mode === "impedance") {
      setR(clamp(Number.isFinite(z.re) ? z.re : 10, 0, 10));
      setX(clamp(Number.isFinite(z.im) ? z.im : 0, -10, 10));
    } else {
      setR(clamp(Number.isFinite(y.re) ? y.re : 10, 0, 10));
      setX(clamp(Number.isFinite(y.im) ? y.im : 0, -10, 10));
    }
  }

  function handleChartClick(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const xPos = ((event.clientX - rect.left) / rect.width) * SIZE;
    const yPos = ((event.clientY - rect.top) / rect.height) * SIZE;
    const g = xyToGamma(xPos, yPos);
    if (insideChart(g)) setFromGamma(g);
  }

  const resistanceValues = [0, 0.2, 0.5, 1, 2, 5];
  const reactanceValues = [0.2, 0.5, 1, 2, 5];
  const point = gammaToXY(gamma);
  const yPoint = gammaToXY({ re: -gamma.re, im: -gamma.im });

  return (
    <div style={{ minHeight: "100vh", background: "#f1f5f9", padding: 24, fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 1300, margin: "0 auto", display: "grid", gridTemplateColumns: "1.35fr 0.65fr", gap: 24 }}>
        <div style={{ background: "white", borderRadius: 20, padding: 20, boxShadow: "0 10px 30px rgba(0,0,0,0.08)" }}>
          <h1 style={{ marginTop: 0 }}>Smith Chart Tool</h1>
          <p style={{ color: "#475569" }}>Interactive study version. Click inside the chart to place the point.</p>

          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            style={{ width: "100%", height: "auto", background: "white", borderRadius: 16, border: "1px solid #cbd5e1", cursor: "crosshair" }}
            onClick={handleChartClick}
          >
            <circle cx={CX} cy={CY} r={RADIUS} fill="#fff" stroke="#0f172a" strokeWidth="2.5" />
            <line x1={CX - RADIUS} y1={CY} x2={CX + RADIUS} y2={CY} stroke="#334155" strokeWidth="1.2" opacity="0.7" />

            {resistanceValues.map((rv) => (
              <path key={`r-${rv}`} d={generateResistanceCurve(rv)} fill="none" stroke="#94a3b8" strokeWidth="1" />
            ))}
            {reactanceValues.flatMap((rv) => [
              <path key={`xp-${rv}`} d={generateReactanceCurve(rv)} fill="none" stroke="#cbd5e1" strokeWidth="1" />,
              <path key={`xn-${rv}`} d={generateReactanceCurve(-rv)} fill="none" stroke="#cbd5e1" strokeWidth="1" />,
            ])}

            {showAdmittance &&
              resistanceValues.map((rv) => (
                <path
                  key={`ar-${rv}`}
                  d={generateResistanceCurve(rv)}
                  fill="none"
                  stroke="#16a34a"
                  strokeWidth="1"
                  opacity="0.35"
                  transform={`rotate(180 ${CX} ${CY})`}
                />
              ))}

            {showAdmittance &&
              reactanceValues.flatMap((rv) => [
                <path
                  key={`axp-${rv}`}
                  d={generateReactanceCurve(rv)}
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="1"
                  opacity="0.35"
                  transform={`rotate(180 ${CX} ${CY})`}
                />,
                <path
                  key={`axn-${rv}`}
                  d={generateReactanceCurve(-rv)}
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="1"
                  opacity="0.35"
                  transform={`rotate(180 ${CX} ${CY})`}
                />,
              ])}

            {showSWR && gammaMag > 0.001 && gammaMag < 1 && (
              <path d={generateSWRPath(gammaMag)} fill="none" stroke="#a855f7" strokeWidth="1.3" strokeDasharray="7 5" />
            )}

            <line x1={CX} y1={CY} x2={point.x} y2={point.y} stroke="#0ea5e9" strokeWidth="2" strokeDasharray="6 5" />
            <circle cx={point.x} cy={point.y} r="7.5" fill="#0f172a" />
            <circle cx={point.x} cy={point.y} r="13" fill="none" stroke="#0ea5e9" strokeWidth="2" opacity="0.9" />

            {showAdmittance && (
              <>
                <circle cx={yPoint.x} cy={yPoint.y} r="6" fill="#16a34a" opacity="0.85" />
                <text x={yPoint.x + 10} y={yPoint.y - 8} fontSize="12" fill="#166534" fontWeight="600">
                  y
                </text>
              </>
            )}

            <text x={CX} y={CY - RADIUS - 18} textAnchor="middle" fontSize="16" fontWeight="700" fill="#0f172a">
              Interactive Smith Chart
            </text>
          </svg>
        </div>

        <div style={{ background: "white", borderRadius: 20, padding: 20, boxShadow: "0 10px 30px rgba(0,0,0,0.08)" }}>
          <h2 style={{ marginTop: 0 }}>Controls</h2>

          <div style={{ marginBottom: 16 }}>
            <LabelRow label="Mode" />
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setMode("impedance")} style={buttonStyle(mode === "impedance")}>Impedance</button>
              <button onClick={() => setMode("admittance")} style={buttonStyle(mode === "admittance")}>Admittance</button>
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <LabelRow label="Characteristic Impedance Z₀ (Ω)" />
            <input type="number" value={z0} onChange={(e) => setZ0(clamp(Number(e.target.value) || 50, 1, 1000))} style={inputStyle} />
          </div>

          <div style={{ marginBottom: 16 }}>
            <LabelRow label={mode === "impedance" ? `Normalized resistance r = ${round(r, 4)}` : `Normalized conductance g = ${round(r, 4)}`} />
            <input type="range" min="0" max="10" step="0.01" value={r} onChange={(e) => setR(Number(e.target.value))} style={{ width: "100%" }} />
          </div>

          <div style={{ marginBottom: 16 }}>
            <LabelRow label={mode === "impedance" ? `Normalized reactance x = ${round(x, 4)}` : `Normalized susceptance b = ${round(x, 4)}`} />
            <input type="range" min="-10" max="10" step="0.01" value={x} onChange={(e) => setX(Number(e.target.value))} style={{ width: "100%" }} />
          </div>

          <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
            <ToggleRow label="Show admittance overlay" checked={showAdmittance} onChange={setShowAdmittance} />
            <ToggleRow label="Show SWR circle" checked={showSWR} onChange={setShowSWR} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
            <button onClick={() => { setMode("impedance"); setR(1); setX(0); }} style={smallButton}>Matched</button>
            <button onClick={() => { setMode("impedance"); setR(10); setX(0); }} style={smallButton}>Open</button>
            <button onClick={() => { setMode("impedance"); setR(0.001); setX(0); }} style={smallButton}>Short</button>
            <button onClick={() => { setMode("impedance"); setR(1.8); setX(1.6); }} style={smallButton}>Inductive</button>
          </div>

          <InfoBox title="Normalized impedance" value={`z = ${formatComplex(zNorm, 5)}`} />
          <InfoBox title="Normalized admittance" value={`y = ${formatComplex(yNorm, 5)}`} />
          <InfoBox title="Actual load impedance" value={`ZL = ${formatComplex(zActual, 4)} Ω`} />
          <InfoBox title="Reflection coefficient" value={`Γ = ${formatComplex(gamma, 5)}`} />
          <InfoBox title="Angle / VSWR" value={`∠Γ = ${round(gammaAngDeg, 2)}°   |   VSWR = ${Number.isFinite(vswr) ? round(vswr, 4) : "∞"}`} />
          <InfoBox title="Return loss" value={Number.isFinite(returnLoss) ? `${round(returnLoss, 3)} dB` : "∞"} />
        </div>
      </div>
    </div>
  );
}