/** Dibujo de un puesto de mercado frente al mar: la imagen a pantalla completa del Plan sin compra armada. Va en el código: sin señal también se ve. */
const CAJAS = [
  { x: 8, fruta: '#d6402b', brillo: '#f0715a' },
  { x: 138, fruta: '#e58a1c', brillo: '#f8b04c' },
  { x: 268, fruta: '#5f8f2e', brillo: '#8dbb4f' },
]

export function PuestoMercado({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 64 390 408" preserveAspectRatio="xMidYMax slice" className={className}>
      <defs>
        <linearGradient id="pm-cielo" x2="0" y2="1"><stop stopColor="#2b8c93" /><stop offset=".62" stopColor="#f6c98b" /><stop offset="1" stopColor="#f7a266" /></linearGradient>
        <linearGradient id="pm-mar" x2="0" y2="1"><stop stopColor="#e9a36b" /><stop offset=".3" stopColor="#1f8088" /><stop offset="1" stopColor="#0f5b63" /></linearGradient>
        <linearGradient id="pm-caja" x2="0" y2="1"><stop stopColor="#b9743c" /><stop offset="1" stopColor="#7c451f" /></linearGradient>
        <radialGradient id="pm-sol"><stop stopColor="#fff3d0" /><stop offset=".28" stopColor="#ffe0a0" stopOpacity=".8" /><stop offset="1" stopColor="#ffd28a" stopOpacity="0" /></radialGradient>
      </defs>
      <path fill="url(#pm-cielo)" d="M-200-200h790v530h-790z" />
      <circle cx="262" cy="292" r="170" fill="url(#pm-sol)" />
      <circle cx="262" cy="292" r="34" fill="#fff6dc" />
      <path fill="url(#pm-mar)" d="M-200 320h790v160h-790z" />
      <path d="M226 336h72M214 352h98M234 368h58" stroke="#ffe7b8" strokeWidth="4" strokeLinecap="round" opacity=".7" />
      <path d="m40 332 40-6 26 6-8 12H52zM76 326v-50l26 46z" fill="#134e4a" />
      <path d="M28 150v320M362 150v320" stroke="#5b3417" strokeWidth="12" />
      <path d="M33 150v320M367 150v320" stroke="#a4693a" strokeWidth="3" />
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} fill={i % 2 ? '#fff4e2' : '#0f766e'} d={`M${2 + i * 41} 92h33l8 78v14a20.5 20.5 0 0 1-41 0v-14z`} />
      ))}
      <path d="M0 92h412v10H0z" fill="#0b4f4a" />
      <path d="M0 170h412v6H0z" fill="#0b4f4a" opacity=".22" />
      <path d="M84 184q-22 46 6 84 10 4 12-4-16-38-6-80z" fill="#f2c230" />
      <path d="M106 184q-22 60 6 98 10 4 12-4-16-38-6-80z" fill="#e8b01f" />
      <path d="M126 184q-22 42 6 80 10 4 12-4-16-38-6-80z" fill="#d99a14" />
      <path d="M80 176h54v14H80z" fill="#6b4a1c" />
      <path fill="#5b3417" d="M-200 448h790v24h-790z" />
      {CAJAS.map(({ x, fruta, brillo }) => (
        <g key={x} transform={`translate(${x} 416)`}>
          {[...[17, 37, 57, 77, 97].map((cx) => [cx, 0]), ...[27, 47, 67, 87].map((cx) => [cx, -17])].map(([cx, cy]) => (
            <g key={`${cx}`}>
              <circle cx={cx} cy={cy} r="14" fill={fruta} />
              <circle cx={cx + 4} cy={cy - 5} r="5" fill={brillo} />
            </g>
          ))}
          <path d="M0 4h114l-8 52H8z" fill="url(#pm-caja)" />
          <path d="M3 18h108M6 36h102" stroke="#5b3417" strokeWidth="3" />
        </g>
      ))}
    </svg>
  )
}
