import type {
  CpuBus,
  CpuState,
  CpuTrace,
  CpuUnit,
} from '../../engine/cpu.ts'

interface CpuArchitectureViewProps {
  readonly state: CpuState
  readonly lastTrace: CpuTrace | null
  readonly editableRamIndices?: readonly number[]
  readonly onChangeRamByte?: (addr: number, value: number) => void
  readonly maxCyclesWarning?: boolean
}

function formatHex2(value: number): string {
  return `0x${(value & 0xff).toString(16).toUpperCase().padStart(2, '0')}`
}

function formatBin8(value: number): string {
  return (value & 0xff).toString(2).padStart(8, '0')
}

function describeTraceFa(trace: CpuTrace | null): string {
  if (!trace) {
    return 'آماده برای اجرا — دکمهٔ «قدم بعدی (Step)» یا «اجرا» را بزنید.'
  }
  return trace.actionSummary
}

export function CpuArchitectureView({
  state,
  lastTrace,
  editableRamIndices,
  onChangeRamByte,
  maxCyclesWarning = false,
}: CpuArchitectureViewProps) {
  const hasUnit = (u: CpuUnit) => lastTrace?.activeUnits.includes(u) ?? false
  const hasBus = (b: CpuBus) => lastTrace?.activeBuses.includes(b) ?? false

  const lastOutByte =
    state.outputBytes.length > 0
      ? state.outputBytes[state.outputBytes.length - 1]
      : null

  return (
    <div className="space-y-4">
      {/* Phase Strip & Cycle Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0F172A] px-4 py-3">
        <div dir="ltr" className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          {(['FETCH', 'DECODE', 'EXECUTE', 'WRITEBACK'] as const).map(
            (phase) => {
              const active = lastTrace !== null
              return (
                <span
                  key={phase}
                  className={`rounded-md border px-2 py-0.5 font-bold ${
                    active
                      ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-300'
                      : 'border-[#1E293B] bg-[#0B1220] text-slate-500'
                  }`}
                >
                  {phase}
                </span>
              )
            },
          )}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span
            dir="ltr"
            className="font-mono text-amber-300 tabular-nums"
          >
            Cycles: {state.cycles}
          </span>
          <span
            dir="ltr"
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
              state.halted
                ? 'bg-emerald-950 text-emerald-300'
                : 'bg-[#00629B]/40 text-sky-200'
            }`}
          >
            {state.halted ? 'HALTED' : 'READY'}
          </span>
        </div>
      </div>

      {/* Infinite Loop Guard Warning */}
      {maxCyclesWarning ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-2.5 text-xs leading-6 text-red-100"
        >
          حداکثر سیکل مجاز به پایان رسید! احتمالاً برنامه وارد حلقهٔ بی‌نهایت (مثل{' '}
          <span dir="ltr" className="font-mono font-bold">
            JMP
          </span>{' '}
          بدون شرط خروج) شده است و CPU برای جلوگیری از قفل شدن مرورگر متوقف شد.
        </div>
      ) : null}

      {/* Harvard CPU SVG Block Diagram + Live Buses */}
      <div className="bench-grid rounded-xl border border-[#1E293B] bg-[#0F172A] p-3">
        <svg
          viewBox="0 0 700 265"
          className="h-auto w-full select-none"
          role="img"
          aria-label="نمودار معماری هاروارد پردازندهٔ ۸ بیتی و گذرگاه‌های فعال"
        >
          {/* Buses */}
          {/* Address Bus */}
          <path
            d="M 155 58 L 220 58"
            fill="none"
            stroke={hasBus('address_bus') ? '#F59E0B' : '#334155'}
            strokeWidth={hasBus('address_bus') ? '2.5' : '1.75'}
          />
          {/* Instruction Bus */}
          <path
            d="M 355 58 L 410 58"
            fill="none"
            stroke={hasBus('instruction_bus') ? '#38BDF8' : '#334155'}
            strokeWidth={hasBus('instruction_bus') ? '2.5' : '1.75'}
          />
          {/* Control -> Registers / ALU */}
          <path
            d="M 480 95 L 480 132 L 260 132 L 260 155"
            fill="none"
            stroke={hasBus('data_bus') ? '#10B981' : '#334155'}
            strokeWidth={hasBus('data_bus') ? '2.25' : '1.75'}
          />
          {/* ALU Bus */}
          <path
            d="M 315 195 L 380 195"
            fill="none"
            stroke={hasBus('alu_bus') ? '#F59E0B' : '#334155'}
            strokeWidth={hasBus('alu_bus') ? '2.5' : '1.75'}
          />
          {/* RAM <-> Registers Data Bus */}
          <path
            d="M 150 195 L 205 195"
            fill="none"
            stroke={hasBus('data_bus') ? '#10B981' : '#334155'}
            strokeWidth={hasBus('data_bus') ? '2.5' : '1.75'}
          />
          {/* IO Bus */}
          <path
            d="M 495 195 L 545 195"
            fill="none"
            stroke={hasBus('io_bus') ? '#38BDF8' : '#334155'}
            strokeWidth={hasBus('io_bus') ? '2.5' : '1.75'}
          />

          {/* PC Block */}
          <rect
            x="25"
            y="28"
            width="130"
            height="62"
            rx="8"
            fill="#0B1220"
            stroke={hasUnit('pc') ? '#F59E0B' : '#475569'}
            strokeWidth="1.75"
          />
          <text
            x="90"
            y="52"
            textAnchor="middle"
            fill="#FCD34D"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="bold"
          >
            PC
          </text>
          <text
            x="90"
            y="74"
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="14"
            fontFamily="monospace"
            fontWeight="bold"
          >
            {state.pc}
          </text>

          {/* Instruction Memory */}
          <rect
            x="220"
            y="28"
            width="135"
            height="62"
            rx="8"
            fill="#0B1220"
            stroke={hasBus('instruction_bus') ? '#38BDF8' : '#475569'}
            strokeWidth="1.75"
          />
          <text
            x="287"
            y="51"
            textAnchor="middle"
            fill="#7DD3FC"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="bold"
          >
            INSTR ROM
          </text>
          <text
            x="287"
            y="72"
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="12"
            fontFamily="monospace"
          >
            {state.instructions.length} words
          </text>

          {/* IR & Control Decoder */}
          <rect
            x="410"
            y="28"
            width="265"
            height="66"
            rx="8"
            fill="#0B1220"
            stroke={hasUnit('ir') ? '#38BDF8' : '#475569'}
            strokeWidth="1.75"
          />
          <text
            x="542"
            y="50"
            textAnchor="middle"
            fill="#7DD3FC"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="bold"
          >
            IR / CONTROL UNIT
          </text>
          <text
            x="542"
            y="73"
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="12"
            fontFamily="monospace"
          >
            IR = 0x{state.ir.toString(16).toUpperCase().padStart(4, '0')}
          </text>

          {/* 32-Byte RAM */}
          <rect
            x="25"
            y="155"
            width="125"
            height="82"
            rx="8"
            fill="#0B1220"
            stroke={hasUnit('ram') ? '#10B981' : '#475569'}
            strokeWidth="1.75"
          />
          <text
            x="87"
            y="185"
            textAnchor="middle"
            fill="#34D399"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="bold"
          >
            DATA RAM
          </text>
          <text
            x="87"
            y="208"
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="11"
            fontFamily="monospace"
          >
            32 Bytes (0..31)
          </text>

          {/* Registers R0..R3 */}
          <rect
            x="205"
            y="155"
            width="110"
            height="82"
            rx="8"
            fill="#0B1220"
            stroke={hasUnit('registers') ? '#10B981' : '#475569'}
            strokeWidth="1.75"
          />
          <text
            x="260"
            y="182"
            textAnchor="middle"
            fill="#34D399"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="bold"
          >
            REGISTERS
          </text>
          <text
            x="260"
            y="205"
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="11"
            fontFamily="monospace"
          >
            R0..R3
          </text>

          {/* ALU + Flags */}
          <rect
            x="380"
            y="155"
            width="115"
            height="82"
            rx="8"
            fill="#0B1220"
            stroke={hasUnit('alu') ? '#F59E0B' : '#475569'}
            strokeWidth="1.75"
          />
          <text
            x="437"
            y="184"
            textAnchor="middle"
            fill="#FCD34D"
            fontSize="13"
            fontFamily="monospace"
            fontWeight="bold"
          >
            8-BIT ALU
          </text>
          <text
            x="437"
            y="209"
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="11"
            fontFamily="monospace"
          >
            Z={state.flags.zero ? 1 : 0} C={state.flags.carry ? 1 : 0}
          </text>

          {/* Console Output Port */}
          <rect
            x="545"
            y="155"
            width="130"
            height="82"
            rx="8"
            fill="#0B1220"
            stroke={hasUnit('output') ? '#38BDF8' : '#475569'}
            strokeWidth="1.75"
          />
          <text
            x="610"
            y="184"
            textAnchor="middle"
            fill="#7DD3FC"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="bold"
          >
            OUT PORT
          </text>
          <text
            x="610"
            y="209"
            textAnchor="middle"
            fill="#34D399"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="bold"
          >
            {lastOutByte !== null ? `${formatHex2(lastOutByte)}` : 'IDLE'}
          </text>
        </svg>

        <div
          dir="ltr"
          role="status"
          aria-live="polite"
          className="mt-2 rounded-lg border border-[#1E293B] bg-[#0B1220] px-3 py-2 font-mono text-xs text-sky-200"
        >
          {describeTraceFa(lastTrace)}
        </div>
      </div>

      {/* Live Registers, Instructions, RAM & CRT Output */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Registers + Instruction Listing */}
        <div className="space-y-4">
          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">رجیسترهای CPU</span>
              <span dir="ltr" className="font-mono text-amber-300">
                Flags: Z={state.flags.zero ? 1 : 0} C={state.flags.carry ? 1 : 0}
              </span>
            </div>
            <div dir="ltr" className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
              {state.registers.map((val, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#1E293B] bg-[#0B1220] px-3 py-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-300">R{idx}</span>
                    <span className="font-bold text-white">
                      {val} ({formatHex2(val)})
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    0b{formatBin8(val)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
            <div className="mb-2 text-xs font-bold text-slate-200">
              حافظهٔ دستورها (Instruction Memory)
            </div>
            <ol
              dir="ltr"
              className="max-h-48 space-y-1 overflow-y-auto font-mono text-xs tabular-nums"
            >
              {state.instructions.map((inst) => {
                const isCurrent = !state.halted && state.pc === inst.address
                const justExecuted = lastTrace?.pcBefore === inst.address
                return (
                  <li
                    key={inst.address}
                    className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 ${
                      isCurrent
                        ? 'border border-amber-400/60 bg-amber-950/40 text-amber-200'
                        : justExecuted
                          ? 'bg-emerald-950/40 text-emerald-200'
                          : 'bg-[#0B1220] text-slate-300'
                    }`}
                  >
                    <span className="truncate">
                      <span className="mr-2 text-slate-500">
                        {String(inst.address).padStart(2, '0')}:
                      </span>
                      {inst.source}
                    </span>
                    <span className="shrink-0 text-[10px] text-sky-300">
                      {inst.hex}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>

        {/* 32-Byte RAM Grid + CRT Output Console */}
        <div className="space-y-4">
          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">
                حافظهٔ RAM (۳۲ بایت)
              </span>
              <span dir="ltr" className="font-mono text-slate-400">
                Addr 00..31
              </span>
            </div>
            <div
              dir="ltr"
              className="grid grid-cols-4 gap-1.5 font-mono text-[11px] tabular-nums sm:grid-cols-8"
            >
              {state.ram.map((byte, addr) => {
                const isEditable = editableRamIndices?.includes(addr) ?? false
                const printable =
                  byte >= 0x20 && byte <= 0x7e
                    ? `'${String.fromCharCode(byte)}'`
                    : ''
                return (
                  <div
                    key={addr}
                    className={`rounded-md border px-1.5 py-1 text-center ${
                      byte !== 0
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                        : 'border-[#1E293B] bg-[#0B1220] text-slate-500'
                    }`}
                  >
                    <div className="text-[9px] text-slate-500">
                      [{String(addr).padStart(2, '0')}]
                    </div>
                    {isEditable && onChangeRamByte ? (
                      <input
                        type="number"
                        min={0}
                        max={255}
                        value={byte}
                        aria-label={`مقدار RAM در آدرس ${addr}`}
                        onChange={(e) =>
                          onChangeRamByte(
                            addr,
                            Math.max(
                              0,
                              Math.min(255, Number(e.target.value) || 0),
                            ),
                          )
                        }
                        className="mt-0.5 w-full rounded bg-slate-900 text-center font-mono text-[11px] font-bold text-amber-300"
                      />
                    ) : (
                      <div className="font-bold">
                        {byte}
                        {printable ? (
                          <span className="ml-0.5 text-[9px] text-sky-300">
                            {printable}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* CRT / Console Output */}
          <div className="rounded-xl border border-[#1E293B] bg-[#050A14] p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-300">
                کنسول خروجی (CRT Port)
              </span>
              {lastOutByte !== null ? (
                <span
                  dir="ltr"
                  className="animate-value-pop rounded bg-emerald-950 px-2 py-0.5 font-mono text-[11px] text-sky-300 tabular-nums"
                >
                  {formatHex2(lastOutByte)} ={' '}
                  {lastOutByte >= 0x20 && lastOutByte <= 0x7e
                    ? `'${String.fromCharCode(lastOutByte)}'`
                    : `${lastOutByte}`}
                </span>
              ) : null}
            </div>

            <div
              dir="ltr"
              className="min-h-14 rounded-lg border border-[#1E293B] bg-black/60 px-3 py-2 font-mono text-base font-bold tracking-wider text-emerald-400 tabular-nums"
            >
              {state.outputText.length > 0
                ? state.outputText
                : state.outputBytes.length > 0
                  ? state.outputBytes.join(', ')
                  : '— waiting for OUT —'}
            </div>

            {state.outputBytes.length > 0 ? (
              <div
                dir="ltr"
                className="mt-2 truncate font-mono text-[11px] text-slate-400 tabular-nums"
              >
                Raw bytes: [{state.outputBytes.join(', ')}]
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
