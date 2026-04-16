import React, { useState, useEffect, useRef, useMemo } from "react"
import {
  Settings,
  Sun,
  Moon,
  Monitor,
  Play,
  Square,
  RotateCcw,
  ArrowLeft,
  Pause,
  History,
} from "lucide-react"
import { useTheme } from "@/components/theme-provider"

// --- TYPES ---

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "outline"
  size?: "default" | "sm" | "icon" | "lg"
}

interface WheelPickerProps {
  range: number
  value: number
  onChange: (value: number) => void
  label: string
}

type TimerStatus = "idle" | "running" | "paused" | "completed"
type AppView = "timer" | "history"

interface TimerLog {
  id: string
  duration: number // in seconds
  startedAt: number // timestamp
}

// --- CUSTOM HOOKS ---

function useTimerHistory() {
  const [history, setHistory] = useState<TimerLog[]>([])

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem("timer-history")
    if (stored) {
      try {
        setHistory(JSON.parse(stored))
      } catch (e) {
        console.error("Failed to parse timer history", e)
      }
    }
  }, [])

  const addLog = (duration: number) => {
    const newLog: TimerLog = {
      id: crypto.randomUUID(),
      duration,
      startedAt: Date.now(),
    }
    const newHistory = [newLog, ...history]
    setHistory(newHistory)
    localStorage.setItem("timer-history", JSON.stringify(newHistory))
  }

  return { history, addLog }
}

// --- UTILS ---

function getOrdinalSuffix(day: number) {
  if (day > 3 && day < 21) return "th"
  switch (day % 10) {
    case 1:
      return "st"
    case 2:
      return "nd"
    case 3:
      return "rd"
    default:
      return "th"
  }
}

// --- SHADCN-INSPIRED UI COMPONENTS ---

const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "default",
  className = "",
  ...props
}) => {
  const baseStyle =
    "inline-flex items-center justify-center font-medium transition-all duration-300 ease-out focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]"
  const variants = {
    primary:
      "bg-black text-white dark:bg-white dark:text-black hover:opacity-90 rounded-full",
    secondary:
      "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-full",
    ghost:
      "bg-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-full",
    outline:
      "border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-full",
  }
  const sizes = {
    default: "h-12 px-6 text-base",
    sm: "h-10 px-4 text-sm",
    icon: "h-12 w-12",
    lg: "h-16 px-8 text-lg",
  }

  return (
    <button
      className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  )
}

// --- SWIPEABLE WHEEL PICKER ---

const WheelPicker: React.FC<WheelPickerProps> = ({
  range,
  value,
  onChange,
  label,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null)
  const hasInitializedScroll = useRef(false)
  const isProgrammaticScroll = useRef(false)
  const ITEM_HEIGHT = 64

  useEffect(() => {
    const picker = scrollRef.current
    if (!picker) return

    const top = value * ITEM_HEIGHT

    if (!hasInitializedScroll.current) {
      picker.scrollTop = top
      hasInitializedScroll.current = true
      return
    }

    if (Math.abs(picker.scrollTop - top) < 1) return

    isProgrammaticScroll.current = true
    picker.scrollTo({ top, behavior: "smooth" })
  }, [value])

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const y = e.currentTarget.scrollTop
    const index = Math.round(y / ITEM_HEIGHT)

    if (isProgrammaticScroll.current) {
      // Keep auto-scroll locked until it reaches the target's nearest snap option.
      if (index === value) {
        isProgrammaticScroll.current = false
      }
      return
    }

    if (index !== value && index >= 0 && index <= range) {
      onChange(index)
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="hide-scrollbar relative h-[192px] w-full snap-y snap-mandatory overflow-y-scroll scroll-smooth"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        <div className="h-16 w-full snap-center"></div>
        {Array.from({ length: range + 1 }).map((_, i) => (
          <div
            key={i}
            className={`flex h-16 w-full snap-center items-center justify-center text-4xl font-light tracking-tight transition-all duration-300 ${
              value === i
                ? "scale-110 text-black dark:text-white"
                : "scale-90 text-neutral-300 dark:text-neutral-600"
            }`}
          >
            {i.toString().padStart(2, "0")}
          </div>
        ))}
        <div className="h-16 w-full snap-center"></div>
      </div>
      <span className="mt-2 text-xs font-medium tracking-widest text-neutral-500 uppercase">
        {label}
      </span>

      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  )
}

// --- MAIN APP ---

export default function App() {
  const { theme, setTheme } = useTheme()

  // View & UI State
  const [view, setView] = useState<AppView>("timer")
  const [showSettings, setShowSettings] = useState<boolean>(false)

  // Timer Setting State
  const [hours, setHours] = useState<number>(0)
  const [minutes, setMinutes] = useState<number>(0)
  const [seconds, setSeconds] = useState<number>(0)

  // Timer Execution State
  const [status, setStatus] = useState<TimerStatus>("idle")
  const [timeLeft, setTimeLeft] = useState<number>(0)
  const [completedAt, setCompletedAt] = useState<number | null>(null)
  const [timeSinceCompletion, setTimeSinceCompletion] = useState<number>(0)

  // Custom Hooks
  const { history, addLog } = useTimerHistory()

  // --- Logic & Effects ---

  // Timer Tick
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>
    if (status === "running" && timeLeft > 0) {
      interval = setInterval(() => setTimeLeft((prev) => prev - 1), 1000)
    } else if (status === "running" && timeLeft === 0) {
      setStatus("completed")
      setCompletedAt(Date.now())
    }
    return () => clearInterval(interval)
  }, [status, timeLeft])

  // Completed "Ago" Logic
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>
    if (status === "completed" && completedAt) {
      interval = setInterval(() => {
        setTimeSinceCompletion(Math.floor((Date.now() - completedAt) / 1000))
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [status, completedAt])

  const handleStart = () => {
    const totalSeconds = hours * 3600 + minutes * 60 + seconds
    if (totalSeconds > 0) {
      setTimeLeft(totalSeconds)
      setStatus("running")
      addLog(totalSeconds)
    }
  }

  const handleQuickSet = (mins: number) => {
    setHours(0)
    setMinutes(mins)
    setSeconds(0)
  }

  const resetTimer = () => {
    setStatus("idle")
    setTimeLeft(0)
    setCompletedAt(null)
    setTimeSinceCompletion(0)
  }

  // --- Formatting Helpers ---

  const formatTime = (totalSeconds: number): string => {
    const h = Math.floor(totalSeconds / 3600)
    const m = Math.floor((totalSeconds % 3600) / 60)
    const s = totalSeconds % 60
    if (h > 0)
      return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
  }

  const formatAgo = (totalSeconds: number): string => {
    const m = Math.floor(totalSeconds / 60)
    const s = totalSeconds % 60
    if (m === 0) return `${s} seconds ago`
    return `${m} min ${s} sec ago`
  }

  // Group history by date
  const groupedHistory = useMemo(() => {
    const groups: Record<string, TimerLog[]> = {}

    history.forEach((log) => {
      const d = new Date(log.startedAt)
      const dayName = d
        .toLocaleDateString("en-US", { weekday: "long" })
        .toUpperCase()
      const monthName = d
        .toLocaleDateString("en-US", { month: "long" })
        .toUpperCase()
      const dateNum = d.getDate()
      const year = d.getFullYear()

      const dateLabel = `${dayName}, ${monthName} ${dateNum}${getOrdinalSuffix(dateNum)} ${year}`

      if (!groups[dateLabel]) groups[dateLabel] = []
      groups[dateLabel].push(log)
    })

    return groups
  }, [history])

  return (
    <div className="flex h-[100svh] w-full flex-col overflow-hidden bg-white font-sans text-black antialiased transition-colors duration-500 selection:bg-neutral-200 dark:bg-black dark:text-white dark:selection:bg-neutral-800">
      {/* Top Bar Navigation */}
      <header className="relative z-50 -ml-4 flex h-24 shrink-0 items-center justify-between p-6">
        {/* Back Button (Only visible in History View) */}
        <div
          className={`transition-all duration-500 ease-in-out ${view === "history" ? "translate-x-0 opacity-100" : "pointer-events-none absolute -translate-x-4 opacity-0"}`}
        >
          <Button variant="ghost" size="icon" onClick={() => setView("timer")}>
            <ArrowLeft className="h-6 w-6 stroke-[1.5]" />
          </Button>
        </div>

        {/* Action Icons (Only visible in Timer View AND when Timer is Idle) */}
        <div
          className={`ml-auto flex gap-2 transition-all duration-500 ease-in-out ${view === "timer" && status === "idle" ? "translate-y-0 opacity-100" : "pointer-events-none absolute right-6 -translate-y-4 opacity-0"}`}
        >
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setView("history")}
          >
            <History className="h-6 w-6 stroke-[1.5]" />
          </Button>

          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings className="h-6 w-6 stroke-[1.5]" />
            </Button>

            {/* Settings Popover */}
            <div
              className={`absolute top-14 right-0 flex origin-top-right gap-2 rounded-2xl border border-neutral-200 bg-white/80 p-2 shadow-xl backdrop-blur-xl transition-all duration-300 dark:border-neutral-800 dark:bg-neutral-900/80 ${showSettings ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}
            >
              <Button
                variant={theme === "system" ? "secondary" : "ghost"}
                size="icon"
                className="h-10 w-10"
                onClick={() => {
                  setTheme("system")
                  setShowSettings(false)
                }}
              >
                <Monitor className="h-5 w-5 stroke-[1.5]" />
              </Button>
              <Button
                variant={theme === "light" ? "secondary" : "ghost"}
                size="icon"
                className="h-10 w-10"
                onClick={() => {
                  setTheme("light")
                  setShowSettings(false)
                }}
              >
                <Sun className="h-5 w-5 stroke-[1.5]" />
              </Button>
              <Button
                variant={theme === "dark" ? "secondary" : "ghost"}
                size="icon"
                className="h-10 w-10"
                onClick={() => {
                  setTheme("dark")
                  setShowSettings(false)
                }}
              >
                <Moon className="h-5 w-5 stroke-[1.5]" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative mx-auto flex w-full max-w-md flex-1 justify-center">
        {/* TIMER VIEW WRAPPER */}
        <div
          className={`absolute inset-0 flex w-full flex-col items-center justify-center p-6 transition-all duration-700 ease-in-out ${view === "timer" ? "z-10 scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}
        >
          {/* IDLE VIEW */}
          <div
            className={`absolute flex w-full flex-col items-center transition-all duration-700 ease-in-out ${status === "idle" ? "relative z-10 translate-y-0 opacity-100" : "pointer-events-none -translate-y-8 opacity-0"}`}
          >
            <div className="relative mb-12 flex w-full justify-between px-4 before:absolute before:inset-y-1/2 before:right-0 before:left-0 before:-z-10 before:-mt-11 before:h-16 before:rounded-2xl before:bg-neutral-100/50 dark:before:bg-neutral-800/50">
              <WheelPicker
                range={23}
                value={hours}
                onChange={setHours}
                label="Hours"
              />
              <WheelPicker
                range={59}
                value={minutes}
                onChange={setMinutes}
                label="Min"
              />
              <WheelPicker
                range={59}
                value={seconds}
                onChange={setSeconds}
                label="Sec"
              />
            </div>

            <div className="mb-16 flex gap-4">
              {[5, 10, 15].map((mins) => (
                <Button
                  key={mins}
                  variant="secondary"
                  size="sm"
                  onClick={() => handleQuickSet(mins)}
                >
                  {mins} min
                </Button>
              ))}
            </div>

            <Button
              size="lg"
              className="w-full max-w-[240px]"
              onClick={handleStart}
            >
              <Play className="mr-2 h-5 w-5 fill-current" /> Start Timer
            </Button>
          </div>

          {/* RUNNING / PAUSED VIEW */}
          <div
            className={`absolute flex w-full flex-col items-center justify-center transition-all duration-700 ease-in-out ${status === "running" || status === "paused" ? "relative z-10 translate-y-0 opacity-100" : "pointer-events-none translate-y-8 opacity-0"}`}
          >
            <div className="mb-16 text-[5.5rem] font-extralight tracking-tighter tabular-nums">
              {formatTime(timeLeft)}
            </div>

            <div className="flex gap-6">
              <Button
                variant="secondary"
                size="icon"
                className="h-16 w-16"
                onClick={resetTimer}
              >
                <Square className="h-6 w-6 fill-current" />
              </Button>
              <Button
                size="icon"
                className="h-16 w-16"
                onClick={() =>
                  setStatus(status === "running" ? "paused" : "running")
                }
              >
                {status === "running" ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="ml-1 h-6 w-6 fill-current" />
                )}
              </Button>
            </div>
          </div>

          {/* COMPLETED VIEW */}
          <div
            className={`absolute flex w-full flex-col items-center justify-center transition-all duration-700 ease-in-out ${status === "completed" ? "relative z-10 translate-y-0 opacity-100" : "pointer-events-none translate-y-8 opacity-0"}`}
          >
            <div className="mb-4 text-6xl font-light tracking-tighter text-neutral-300 dark:text-neutral-700">
              00:00
            </div>
            <p className="mb-16 animate-pulse text-lg font-medium text-black dark:text-white">
              Completed {formatAgo(timeSinceCompletion)}
            </p>

            <div className="flex w-full max-w-[240px] flex-col gap-4">
              <Button size="lg" className="w-full" onClick={handleStart}>
                <RotateCcw className="mr-2 h-5 w-5" /> Restart
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="w-full"
                onClick={resetTimer}
              >
                <ArrowLeft className="mr-2 h-5 w-5" /> Back
              </Button>
            </div>
          </div>
        </div>

        {/* HISTORY VIEW WRAPPER */}
        <div
          className={`hide-scrollbar absolute inset-0 w-full overflow-y-auto px-6 pb-12 transition-all duration-700 ease-in-out ${view === "history" ? "z-20 translate-x-0 opacity-100" : "pointer-events-none translate-x-12 opacity-0"}`}
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          <h2 className="mb-8 text-3xl font-medium tracking-tight">History</h2>

          {Object.keys(groupedHistory).length === 0 ? (
            <p className="mt-12 text-center text-neutral-400 dark:text-neutral-500">
              No timers recorded yet.
            </p>
          ) : (
            Object.entries(groupedHistory).map(([dateLabel, logs]) => (
              <div key={dateLabel} className="mb-10">
                <h3 className="mb-4 text-[10px] font-bold tracking-widest text-neutral-400 uppercase dark:text-neutral-500">
                  {dateLabel}
                </h3>
                <div className="flex flex-col gap-3">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between rounded-2xl bg-neutral-50 px-5 py-4 dark:bg-neutral-900"
                    >
                      <span className="text-lg font-medium tracking-tight">
                        {formatTime(log.duration)}
                      </span>
                      <span className="text-sm font-medium text-neutral-400 dark:text-neutral-500">
                        {new Date(log.startedAt).toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  )
}
