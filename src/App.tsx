import React, { useState, useEffect, useRef } from "react"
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
  const ITEM_HEIGHT = 64 // h-16 = 4rem = 64px

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = value * ITEM_HEIGHT
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const y = e.currentTarget.scrollTop
    const index = Math.round(y / ITEM_HEIGHT)
    if (index !== value && index >= 0 && index <= range) {
      onChange(index)
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="hide-scrollbar relative h-48 w-full snap-y snap-mandatory overflow-y-scroll scroll-smooth"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {/* Padding items to center the selection */}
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

      {/* Global styles for hiding webkit scrollbar specifically for this component */}
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  )
}

// --- MAIN APP ---

export default function App() {
  const { theme, setTheme } = useTheme()
  const [showSettings, setShowSettings] = useState<boolean>(false)

  const [hours, setHours] = useState<number>(0)
  const [minutes, setMinutes] = useState<number>(0)
  const [seconds, setSeconds] = useState<number>(0)

  const [status, setStatus] = useState<TimerStatus>("idle")
  const [timeLeft, setTimeLeft] = useState<number>(0)
  const [completedAt, setCompletedAt] = useState<number | null>(null)
  const [timeSinceCompletion, setTimeSinceCompletion] = useState<number>(0)

  // Timer Logic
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

  return (
    <div className="flex h-svh w-full flex-col overflow-hidden bg-white font-sans text-black antialiased transition-colors duration-500 selection:bg-neutral-200 dark:bg-black dark:text-white dark:selection:bg-neutral-800">
      {/* Top Bar Navigation */}
      <header className="relative z-50 flex justify-end p-6">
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
      </header>

      {/* Main Content Area */}
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center p-6">
        {/* IDLE VIEW */}
        <div
          className={`absolute flex w-full flex-col items-center transition-all duration-700 ease-in-out ${status === "idle" ? "relative z-10 translate-y-0 opacity-100" : "pointer-events-none -translate-y-8 opacity-0"}`}
        >
          {/* Swipeable Pickers */}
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

          {/* Quick Buttons */}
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

          <Button size="lg" className="w-full max-w-60" onClick={handleStart}>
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

          <div className="flex w-full max-w-60 flex-col gap-4">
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
      </main>
    </div>
  )
}
