"use client"

import {
  createContext,
  useContext,
  useRef,
  useState,
  useCallback,
  useMemo,
  useEffect,
  useLayoutEffect,
  type ReactNode,
  type RefObject,
  type MutableRefObject,
  type CSSProperties,
  type MouseEvent,
  type KeyboardEvent,
} from "react"
import { motion, AnimatePresence } from "framer-motion"
import { createPortal } from "react-dom"

// ============================================================================
// Types & Interfaces
// ============================================================================

export interface SpringConfig {
  stiffness: number
  damping: number
  mass?: number
}

export type Direction = "top" | "bottom" | "left" | "right"

export type Anchor = "start" | "center" | "end"

export interface DetailedAnimationConfig {
  /** Spring stiffness for shape morph */
  morphStiffness?: number
  /** Spring damping for shape morph */
  morphDamping?: number
  /** Spring stiffness for content fade */
  contentStiffness?: number
  /** Spring damping for content fade */
  contentDamping?: number
  /** Delay before content appears (seconds) */
  contentDelay?: number
  /** Scale when content is hidden */
  contentScale?: number
  /** Blur amount for trigger icon (px) */
  triggerBlur?: number
  /** Blur amount for content (px) */
  contentBlur?: number
}

export interface BloomRootProps {
  children: ReactNode
  /** Controlled open state */
  open?: boolean
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void
  /** Default open state for uncontrolled usage */
  defaultOpen?: boolean
  /** Detailed animation configuration (overrides preset) */
  animationConfig?: DetailedAnimationConfig
  /** Close when clicking outside the menu */
  closeOnClickOutside?: boolean
  /** Close when pressing Escape key */
  closeOnEscape?: boolean
  /** Enable modal behavior with focus trapping */
  modal?: boolean
  /** Direction the menu expands from trigger */
  direction?: Direction
  /** Anchor point alignment */
  anchor?: Anchor
  /** Spring animation duration in seconds (default: 0.3) */
  visualDuration?: number
  /** Spring animation bounce (default: 0.2) */
  bounce?: number
}

export interface BloomTriggerProps {
  children: ReactNode
  /** Merge props onto child element instead of wrapping */
  asChild?: boolean
  /** Disable the trigger */
  disabled?: boolean
  /** Additional class names */
  className?: string
  /** Additional styles */
  style?: CSSProperties
}

export interface BloomContentProps {
  children: ReactNode
  /** Additional class names */
  className?: string
  /** Additional styles */
  style?: CSSProperties
  /** Callback when content animation completes */
  onAnimationComplete?: () => void
}

export interface BloomItemProps {
  children: ReactNode
  /** Called when item is selected */
  onSelect?: () => void
  /** Disable the item */
  disabled?: boolean
  /** Close menu after selection */
  closeOnSelect?: boolean
  /** Additional class names */
  className?: string
  /** Additional styles */
  style?: CSSProperties
}

export interface BloomPortalProps {
  children: ReactNode
  /** Container element for the portal */
  container?: HTMLElement | null
}

export interface BloomOverlayProps {
  /** Additional class names */
  className?: string
  /** Additional styles */
  style?: CSSProperties
  /** Click handler (defaults to closing menu) */
  onClick?: () => void
}

export interface BloomSubMenuProps {
  children: ReactNode
  /** Unique identifier for this submenu */
  id: string
}

export interface BloomSubMenuTriggerProps {
  /** Static children or render prop receiving isActive state */
  children: ReactNode | ((isActive: boolean) => ReactNode)
  /** Additional class names */
  className?: string
  /** Additional styles */
  style?: CSSProperties
  /** Disable the trigger */
  disabled?: boolean
}

export interface BloomSubMenuContentProps {
  children: ReactNode
  /** Additional class names */
  className?: string
  /** Additional styles */
  style?: CSSProperties
}

export interface BloomContainerProps {
  children: ReactNode
  /** Size of the closed button state - number for square, or { width, height } for rectangular */
  buttonSize?: number | { width: number; height: number }
  /** Fixed width when open (if not set, sizes to content) */
  menuWidth?: number
  /** Border radius of the open menu state */
  menuRadius?: number
  /** Border radius of the closed button state (defaults to pill shape) */
  buttonRadius?: number
  /** Additional class names */
  className?: string
  /** Additional styles */
  style?: CSSProperties
}

interface BloomContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  triggerRef: RefObject<HTMLElement | null>
  contentRef: MutableRefObject<HTMLDivElement | null>
  animationConfig: DetailedAnimationConfig
  closeOnClickOutside: boolean
  closeOnEscape: boolean
  modal: boolean
  isOpenAnimationCompleteRef: MutableRefObject<boolean>
  direction: Direction
  anchor: Anchor
  activeSubmenu: string | null
  setActiveSubmenu: (id: string | null) => void
  visualDuration: number
  bounce: number
}

interface BloomSubMenuContextValue {
  id: string
  triggerRef: RefObject<HTMLDivElement>
}

// ============================================================================
// Animation Utils / Constants
// ============================================================================

type TransitionConfig = { type: "spring"; visualDuration: number; bounce: number }

const transitionConfig: TransitionConfig = {
  type: "spring",
  visualDuration: 0.25,
  bounce: 0.2,
}

const reducedMotionSpring: SpringConfig = {
  stiffness: 1000,
  damping: 100,
}

const CONTENT_BLUR = 8

// ============================================================================
// Hooks
// ============================================================================

interface UseControllableProps<T> {
  value?: T
  defaultValue: T
  onChange?: (value: T) => void
}

function useControllable<T>({
  value: controlledValue,
  defaultValue,
  onChange,
}: UseControllableProps<T>): [T, (value: T) => void] {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue)

  const isControlled = controlledValue !== undefined
  const value = isControlled ? controlledValue : uncontrolledValue

  const wasControlled = useRef(isControlled)

  useEffect(() => {
    if (wasControlled.current !== isControlled) {
      console.warn(
        "Bloom: A component is changing from",
        wasControlled.current ? "controlled" : "uncontrolled",
        "to",
        isControlled ? "controlled" : "uncontrolled",
        ". This is likely a bug."
      )
    }
    wasControlled.current = isControlled
  }, [isControlled])

  const setValue = useCallback(
    (newValue: T) => {
      if (!isControlled) {
        setUncontrolledValue(newValue)
      }
      onChange?.(newValue)
    },
    [isControlled, onChange]
  )

  return [value, setValue]
}

function useClickOutside(
  refs: RefObject<HTMLElement | null>[],
  handler: () => void,
  enabled: boolean = true
) {
  useEffect(() => {
    if (!enabled) return

    function handleClick(event: MouseEvent | TouchEvent) {
      const target = event.target as Node

      const isOutside = refs.every((ref) => {
        return !ref.current || !ref.current.contains(target)
      })

      if (isOutside) {
        handler()
      }
    }

    document.addEventListener("mousedown", handleClick as EventListener)
    document.addEventListener("touchstart", handleClick as EventListener)

    return () => {
      document.removeEventListener("mousedown", handleClick as EventListener)
      document.removeEventListener("touchstart", handleClick as EventListener)
    }
  }, [refs, handler, enabled])
}

function useEscapeKey(handler: () => void, enabled: boolean = true) {
  useEffect(() => {
    if (!enabled) return

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault()
        handler()
      }
    }

    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [handler, enabled])
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"

function getInitialReducedMotionState(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

function useReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    getInitialReducedMotionState
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY)
    setPrefersReducedMotion(mediaQuery.matches)

    function handleChange(event: MediaQueryListEvent) {
      setPrefersReducedMotion(event.matches)
    }

    mediaQuery.addEventListener("change", handleChange)

    return () => {
      mediaQuery.removeEventListener("change", handleChange)
    }
  }, [])

  return prefersReducedMotion
}

// ============================================================================
// Context
// ============================================================================

const BloomContext = createContext<BloomContextValue | null>(null)

function useBloomContext(): BloomContextValue {
  const context = useContext(BloomContext)
  if (!context) {
    throw new Error(
      "Bloom components must be used within a <BloomMenu.Root> component"
    )
  }
  return context
}

const SubMenuContext = createContext<BloomSubMenuContextValue | null>(null)

function useSubMenuContext(): BloomSubMenuContextValue {
  const context = useContext(SubMenuContext)
  if (!context) {
    throw new Error(
      "SubMenu components must be used within a <BloomMenu.SubMenu> component"
    )
  }
  return context
}

// ============================================================================
// Components
// ============================================================================

const defaultAnimationConfig: DetailedAnimationConfig = {
  morphStiffness: 382,
  morphDamping: 29,
  contentStiffness: 403,
  contentDamping: 36,
  contentDelay: 0.03,
  triggerBlur: 8,
  contentBlur: 10,
}

function Root({
  children,
  open: controlledOpen,
  onOpenChange,
  defaultOpen = false,
  animationConfig,
  closeOnClickOutside = true,
  closeOnEscape = true,
  modal = false,
  direction = "top",
  anchor: anchorProp = "start",
  visualDuration = transitionConfig.visualDuration,
  bounce = transitionConfig.bounce,
}: BloomRootProps): ReactNode {
  const anchor =
    direction === "left" || direction === "right" ? "center" : anchorProp
  const [open, setOpen] = useControllable({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  })

  const triggerRef = useRef<HTMLElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const isOpenAnimationCompleteRef = useRef(false)
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null)

  const handleSetOpen = useCallback(
    (newOpen: boolean) => {
      if (newOpen) {
        isOpenAnimationCompleteRef.current = false
      } else {
        setActiveSubmenu(null)
      }
      setOpen(newOpen)
    },
    [setOpen]
  )

  useClickOutside(
    [triggerRef, contentRef],
    () => handleSetOpen(false),
    open && closeOnClickOutside
  )

  useEscapeKey(() => handleSetOpen(false), open && closeOnEscape)

  const mergedAnimationConfig = useMemo(
    () => ({
      ...defaultAnimationConfig,
      ...animationConfig,
    }),
    [animationConfig]
  )

  const contextValue = useMemo(
    () => ({
      open,
      setOpen: handleSetOpen,
      triggerRef,
      contentRef,
      animationConfig: mergedAnimationConfig,
      closeOnClickOutside,
      closeOnEscape,
      modal,
      isOpenAnimationCompleteRef,
      direction,
      anchor,
      activeSubmenu,
      setActiveSubmenu,
      visualDuration,
      bounce,
    }),
    [
      open,
      handleSetOpen,
      mergedAnimationConfig,
      closeOnClickOutside,
      closeOnEscape,
      modal,
      direction,
      anchor,
      activeSubmenu,
      visualDuration,
      bounce,
    ]
  )

  return (
    <BloomContext.Provider value={contextValue}>
      {children}
    </BloomContext.Provider>
  )
}

// --- Container helpers ---

function getPositionStyles(direction: Direction): CSSProperties {
  const styles: CSSProperties = {
    position: "absolute",
  }

  switch (direction) {
    case "top":
      styles.bottom = 0
      styles.left = 0
      break
    case "bottom":
      styles.top = 0
      styles.left = 0
      break
    case "left":
      styles.right = 0
      styles.bottom = 0
      break
    case "right":
      styles.left = 0
      styles.bottom = 0
      break
  }

  return styles
}

function getAnchorOffset(
  direction: Direction,
  anchor: Anchor,
  menuWidth: number,
  menuHeight: number,
  buttonWidth: number,
  buttonHeight: number
) {
  if (anchor === "start") {
    return { x: 0, y: 0 }
  }

  const offsetAmount = anchor === "center" ? 0.5 : 1

  if (direction === "top" || direction === "bottom") {
    const xOffset = -(menuWidth - buttonWidth) * offsetAmount
    return { x: xOffset, y: 0 }
  } else {
    const yOffset = (menuHeight - buttonHeight) * offsetAmount
    return { x: 0, y: yOffset }
  }
}

function getTransformOrigin(direction: Direction, anchor: Anchor): string {
  const vertical =
    direction === "top" ? "bottom" : direction === "bottom" ? "top" : "center"
  const horizontal =
    direction === "left" ? "right" : direction === "right" ? "left" : "center"

  if (direction === "top" || direction === "bottom") {
    const h =
      anchor === "start" ? "left" : anchor === "end" ? "right" : "center"
    return `${h} ${vertical}`
  } else {
    const v =
      anchor === "start" ? "bottom" : anchor === "end" ? "top" : "center"
    return `${horizontal} ${v}`
  }
}

function getAnimationOffset(direction: Direction, amount: number) {
  switch (direction) {
    case "top":
      return { y: -amount }
    case "bottom":
      return { y: amount }
    case "left":
      return { x: -amount }
    case "right":
      return { x: amount }
  }
}

function Container({
  children,
  buttonSize = 40,
  menuWidth = 200,
  menuRadius = 24,
  buttonRadius,
  className = "",
  style,
}: BloomContainerProps): ReactNode {
  const {
    open,
    setOpen,
    direction,
    anchor,
    activeSubmenu,
    visualDuration,
    bounce,
  } = useBloomContext()
  const prefersReducedMotion = useReducedMotion()
  const contentRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)

  const buttonWidth =
    typeof buttonSize === "number" ? buttonSize : buttonSize.width
  const buttonHeight =
    typeof buttonSize === "number" ? buttonSize : buttonSize.height
  const [measuredHeight, setMeasuredHeight] = useState<number>(buttonHeight)

  const [submenuStylesActive, setSubmenuStylesActive] = useState(false)
  const wasSubmenuActiveRef = useRef(false)

  useEffect(() => {
    if (activeSubmenu) {
      wasSubmenuActiveRef.current = true
      setSubmenuStylesActive(true)
    } else if (wasSubmenuActiveRef.current) {
      const timeout = setTimeout(() => {
        setSubmenuStylesActive(false)
        wasSubmenuActiveRef.current = false
      }, visualDuration * 1000)
      return () => clearTimeout(timeout)
    }
  }, [activeSubmenu, visualDuration])

  const springConfig = prefersReducedMotion
    ? { type: "spring" as const, ...reducedMotionSpring }
    : { type: "spring" as const, visualDuration, bounce }

  useLayoutEffect(() => {
    if (open && measureRef.current) {
      const height = measureRef.current.offsetHeight
      setMeasuredHeight(height)
    }
  }, [open])

  const handleClick = useCallback(
    (event: MouseEvent) => {
      if (!open) {
        event.preventDefault()
        setOpen(true)
      }
    },
    [open, setOpen]
  )

  const closedRadius =
    buttonRadius ?? Math.min(buttonWidth, buttonHeight) / 2
  const positionStyles = getPositionStyles(direction)
  const transformOrigin = getTransformOrigin(direction, anchor)
  const liftAmount = buttonHeight * 0.75
  const directionOffset = getAnimationOffset(direction, liftAmount)
  const anchorOffset = getAnchorOffset(
    direction,
    anchor,
    menuWidth,
    measuredHeight,
    buttonWidth,
    buttonHeight
  )

  const openOffset = {
    x: (directionOffset.x || 0) + anchorOffset.x,
    y: (directionOffset.y || 0) + anchorOffset.y,
  }

  return (
    <div
      style={{
        position: "relative",
        width: buttonWidth,
        height: buttonHeight,
      }}
    >
      <motion.div
        ref={contentRef}
        onClick={handleClick}
        initial={false}
        animate={{
          width: open ? menuWidth : buttonWidth,
          height: open ? measuredHeight : buttonHeight,
          borderRadius: open ? menuRadius : closedRadius,
          x: open ? openOffset.x : 0,
          y: open ? openOffset.y : 0,
          scale: activeSubmenu ? 0.96 : 1,
          boxShadow: open
            ? "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)"
            : "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
        }}
        transition={springConfig}
        className={className}
        style={{
          ...positionStyles,
          overflow: submenuStylesActive ? "visible" : "hidden",
          cursor: open ? "default" : "pointer",
          transformOrigin: submenuStylesActive
            ? "center center"
            : transformOrigin,
          zIndex: open ? 50 : "auto",
          willChange: "transform",
          ...style,
        }}
      >
        <div ref={measureRef}>{children}</div>
      </motion.div>
    </div>
  )
}

function Trigger({
  children,
  disabled = false,
  className = "",
  style,
}: Omit<BloomTriggerProps, "asChild">): ReactNode {
  const {
    open,
    setOpen,
    triggerRef,
    animationConfig,
    visualDuration,
    bounce,
  } = useBloomContext()
  const prefersReducedMotion = useReducedMotion()

  const springConfig = prefersReducedMotion
    ? { type: "spring" as const, ...reducedMotionSpring }
    : {
        type: "spring" as const,
        visualDuration: visualDuration * 0.85,
        bounce,
      }

  const handleClick = useCallback(
    (event: MouseEvent) => {
      if (disabled) return
      event.preventDefault()
      event.stopPropagation()
      setOpen(!open)
    },
    [disabled, setOpen, open]
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (disabled) return
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault()
        setOpen(!open)
      }
      if (event.key === "ArrowDown" && !open) {
        event.preventDefault()
        setOpen(true)
      }
    },
    [disabled, setOpen, open]
  )

  const triggerContentVariants = {
    visible: {
      opacity: 1,
      filter: "blur(0px)",
    },
    hidden: {
      opacity: 0,
      filter: prefersReducedMotion
        ? "blur(0px)"
        : `blur(${animationConfig.triggerBlur}px)`,
    },
  }

  return (
    <AnimatePresence initial={false}>
      {!open && (
        <motion.div
          ref={triggerRef as RefObject<HTMLDivElement>}
          key="trigger-icon"
          layout={false}
          initial="hidden"
          animate="visible"
          exit="hidden"
          variants={triggerContentVariants}
          transition={springConfig}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-disabled={disabled}
          className={className}
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: disabled ? "not-allowed" : "pointer",
            ...style,
          }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Content({
  children,
  className = "",
  style,
  onAnimationComplete,
}: BloomContentProps): ReactNode {
  const {
    open,
    contentRef,
    animationConfig,
    isOpenAnimationCompleteRef,
    direction,
    visualDuration,
    bounce,
  } = useBloomContext()

  const prefersReducedMotion = useReducedMotion()

  const springConfig = prefersReducedMotion
    ? { type: "spring" as const, ...reducedMotionSpring }
    : {
        type: "spring" as const,
        visualDuration: visualDuration * 0.85,
        bounce,
      }

  const getOffset = (amount: number) => {
    switch (direction) {
      case "top":
        return { x: 0, y: amount }
      case "bottom":
        return { x: 0, y: -amount }
      case "left":
        return { x: amount, y: 0 }
      case "right":
        return { x: -amount, y: 0 }
    }
  }

  const hiddenOffset = getOffset(8)
  const exitOffset = getOffset(30)

  const contentVariants = {
    visible: {
      opacity: 1,
      scale: 1,
      x: 0,
      y: 0,
      filter: "blur(0px)",
      transition: {
        ...springConfig,
        delay: prefersReducedMotion ? 0 : animationConfig.contentDelay,
      },
    },
    hidden: {
      opacity: 0,
      scale: 0.95,
      ...hiddenOffset,
      filter: prefersReducedMotion
        ? "blur(0px)"
        : `blur(${animationConfig.contentBlur}px)`,
    },
    exit: {
      opacity: 0,
      scale: 0.9,
      ...exitOffset,
      filter: prefersReducedMotion
        ? "blur(0px)"
        : `blur(${animationConfig.contentBlur}px)`,
      transition: {
        duration: 0.2,
        ease: [0.4, 0, 1, 1],
      },
    },
  }

  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      contentRef.current = node
    },
    [contentRef]
  )

  const handleAnimationComplete = useCallback(
    (definition: string) => {
      if (definition === "visible") {
        isOpenAnimationCompleteRef.current = true
      }
      onAnimationComplete?.()
    },
    [isOpenAnimationCompleteRef, onAnimationComplete]
  )

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={setRef}
          key="bloom-content"
          role="menu"
          initial="hidden"
          animate="visible"
          exit="exit"
          variants={contentVariants}
          transition={{
            ...springConfig,
            delay: prefersReducedMotion ? 0 : animationConfig.contentDelay,
          }}
          onAnimationComplete={handleAnimationComplete}
          className={className}
          style={{ position: "relative", ...style }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Item({
  children,
  onSelect,
  disabled = false,
  closeOnSelect = true,
  className = "",
  style,
}: BloomItemProps): ReactNode {
  const {
    setOpen,
    isOpenAnimationCompleteRef,
    activeSubmenu,
    visualDuration,
    bounce,
  } = useBloomContext()
  const subMenuContext = useContext(SubMenuContext)
  const [isHovered, setIsHovered] = useState(false)
  const prefersReducedMotion = useReducedMotion()

  const isInsideActiveSubmenu =
    subMenuContext && activeSubmenu === subMenuContext.id
  const shouldDim = activeSubmenu !== null && !isInsideActiveSubmenu

  const springConfig = prefersReducedMotion
    ? { type: "spring" as const, ...reducedMotionSpring }
    : { type: "spring" as const, visualDuration, bounce }

  const handleClick = useCallback(
    (event: MouseEvent) => {
      if (disabled) return
      event.preventDefault()
      onSelect?.()
      if (closeOnSelect) {
        setOpen(false)
      }
    },
    [disabled, onSelect, closeOnSelect, setOpen]
  )

  const handleMouseEnter = useCallback(() => {
    if (!isOpenAnimationCompleteRef.current) return
    if (!disabled) {
      setIsHovered(true)
    }
  }, [disabled, isOpenAnimationCompleteRef])

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false)
  }, [])

  return (
    <motion.div
      role="menuitem"
      aria-disabled={disabled}
      data-disabled={disabled || undefined}
      data-highlighted={isHovered || undefined}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={className}
      animate={{
        opacity: shouldDim ? 0.5 : 1,
      }}
      transition={springConfig}
      style={{
        cursor: disabled ? "not-allowed" : "pointer",
        transformOrigin: "center center",
        userSelect: "none",
        ...style,
      }}
    >
      {children}
    </motion.div>
  )
}

function Portal({ children, container }: BloomPortalProps): ReactNode {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    return () => setMounted(false)
  }, [])

  if (!mounted) {
    return null
  }

  const portalContainer = container ?? document.body

  return createPortal(children, portalContainer)
}

function Overlay({
  className = "",
  style,
  onClick,
}: BloomOverlayProps): ReactNode {
  const { open, setOpen, visualDuration, bounce } = useBloomContext()
  const prefersReducedMotion = useReducedMotion()

  const springConfig = prefersReducedMotion
    ? { type: "spring" as const, ...reducedMotionSpring }
    : { type: "spring" as const, visualDuration, bounce }

  const handleClick = useCallback(
    (event: MouseEvent) => {
      event.preventDefault()
      if (onClick) {
        onClick()
      } else {
        setOpen(false)
      }
    },
    [onClick, setOpen]
  )

  const overlayVariants = {
    visible: { opacity: 1 },
    hidden: { opacity: 0 },
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="bloom-overlay"
          initial="hidden"
          animate="visible"
          exit="hidden"
          variants={overlayVariants}
          transition={springConfig}
          onClick={handleClick}
          className={className}
          style={{
            position: "fixed",
            inset: 0,
            ...style,
          }}
          aria-hidden="true"
        />
      )}
    </AnimatePresence>
  )
}

function SubMenu({ children, id }: BloomSubMenuProps): ReactNode {
  const triggerRef = useRef<HTMLDivElement>(null)

  const contextValue = useMemo(() => ({ id, triggerRef }), [id])

  return (
    <SubMenuContext.Provider value={contextValue}>
      {children}
    </SubMenuContext.Provider>
  )
}

function SubMenuTrigger({
  children,
  className = "",
  style,
  disabled = false,
}: BloomSubMenuTriggerProps): ReactNode {
  const {
    setActiveSubmenu,
    isOpenAnimationCompleteRef,
    activeSubmenu,
    visualDuration,
    bounce,
  } = useBloomContext()
  const { id, triggerRef } = useSubMenuContext()
  const prefersReducedMotion = useReducedMotion()

  const isActive = activeSubmenu === id

  const springConfig = prefersReducedMotion
    ? { type: "spring" as const, ...reducedMotionSpring }
    : { type: "spring" as const, visualDuration, bounce }

  // Scale to pop forward to 1.06 visual (Container is at 0.96, so 0.96 * 1.104 ≈ 1.06)
  const openScale = 1.06 / 0.96 // ≈ 1.104

  const [isElevated, setIsElevated] = useState(false)
  const wasActiveRef = useRef(false)

  useEffect(() => {
    if (isActive) {
      wasActiveRef.current = true
      setIsElevated(true)
    } else if (wasActiveRef.current) {
      const timeout = setTimeout(() => {
        setIsElevated(false)
        wasActiveRef.current = false
      }, visualDuration * 1000)
      return () => clearTimeout(timeout)
    }
  }, [isActive, visualDuration])

  const handleClick = useCallback(
    (event: MouseEvent) => {
      event.preventDefault()
      event.stopPropagation()
      if (!disabled) {
        setActiveSubmenu(isActive ? null : id)
      }
    },
    [disabled, setActiveSubmenu, id, isActive]
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (disabled) return
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault()
        setActiveSubmenu(isActive ? null : id)
      } else if (event.key === "ArrowRight" && !isActive) {
        event.preventDefault()
        setActiveSubmenu(id)
      } else if (
        (event.key === "ArrowLeft" || event.key === "Escape") &&
        isActive
      ) {
        event.preventDefault()
        setActiveSubmenu(null)
      }
    },
    [disabled, setActiveSubmenu, id, isActive]
  )

  const content =
    typeof children === "function" ? children(isActive) : children

  return (
    <motion.div
      ref={triggerRef}
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={isActive}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      data-active={isActive || undefined}
      data-elevated={isElevated || undefined}
      className={className}
      initial={false}
      animate={{
        scale: isActive ? openScale : 1,
      }}
      transition={springConfig}
      style={{
        ...style,
        position: "relative",
        zIndex: isElevated ? 20 : undefined,
        transformOrigin: "top center",
        userSelect: "none",
      }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      {content}
    </motion.div>
  )
}

function SubMenuContent({
  children,
  className = "",
  style,
}: BloomSubMenuContentProps): ReactNode {
  const {
    activeSubmenu,
    setActiveSubmenu,
    contentRef: mainContentRef,
    visualDuration,
    bounce,
  } = useBloomContext()
  const { id, triggerRef } = useSubMenuContext()
  const prefersReducedMotion = useReducedMotion()
  const subMenuRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)

  const [triggerTop, setTriggerTop] = useState(0)
  const [triggerHeight, setTriggerHeight] = useState(44)
  const [contentHeight, setContentHeight] = useState(triggerHeight)

  const isActive = activeSubmenu === id

  useLayoutEffect(() => {
    if (isActive && triggerRef.current) {
      setTriggerTop(triggerRef.current.offsetTop)
      setTriggerHeight(triggerRef.current.offsetHeight)
    }
  }, [isActive, triggerRef])

  useLayoutEffect(() => {
    if (isActive && measureRef.current) {
      setContentHeight(measureRef.current.offsetHeight)
    }
  }, [isActive, children, triggerHeight])

  useEffect(() => {
    if (!isActive) return

    const handleClickOutside = (event: globalThis.MouseEvent) => {
      const target = event.target as Node

      if (subMenuRef.current?.contains(target)) {
        return
      }

      if (triggerRef.current?.contains(target)) {
        return
      }

      if (mainContentRef.current?.contains(target)) {
        event.stopPropagation()
        setActiveSubmenu(null)
        return
      }

      setActiveSubmenu(null)
    }

    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside, true)
    }, 0)

    return () => {
      clearTimeout(timeoutId)
      document.removeEventListener("mousedown", handleClickOutside, true)
    }
  }, [isActive, setActiveSubmenu, mainContentRef])

  const springConfig = prefersReducedMotion
    ? { type: "spring" as const, ...reducedMotionSpring }
    : { type: "spring" as const, visualDuration, bounce }

  const contentSpringConfig = prefersReducedMotion
    ? { type: "spring" as const, ...reducedMotionSpring }
    : {
        type: "spring" as const,
        visualDuration: visualDuration * 0.85,
        bounce,
      }

  const contentVariants = {
    hidden: {
      opacity: 0,
      filter: prefersReducedMotion ? "blur(0px)" : `blur(${CONTENT_BLUR}px)`,
    },
    visible: {
      opacity: 1,
      filter: "blur(0px)",
      transition: {
        ...contentSpringConfig,
        delay: 0.05,
      },
    },
    exit: {
      opacity: 0,
      filter: prefersReducedMotion ? "blur(0px)" : `blur(${CONTENT_BLUR}px)`,
      transition: {
        duration: 0.15,
      },
    },
  }

  // Scale to pop forward to 1.06 visual (Container is at 0.96, so 0.96 * 1.104 ≈ 1.06)
  const openScale = 1.06 / 0.96 // ≈ 1.104

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          ref={subMenuRef}
          className={className}
          initial={{
            height: triggerHeight,
            scale: 1,
            opacity: 1,
            pointerEvents: "auto" as const,
          }}
          animate={{
            height: contentHeight,
            scale: openScale,
            opacity: 1,
            pointerEvents: "auto" as const,
          }}
          exit={{
            height: triggerHeight,
            scale: 1,
            opacity: 0,
            pointerEvents: "none" as const,
          }}
          transition={{
            height: springConfig,
            scale: springConfig,
            opacity: { duration: 0.15 },
          }}
          style={{
            ...style,
            position: "absolute",
            top: triggerTop,
            left: 0,
            right: 0,
            zIndex: 10,
            overflow: "hidden",
            transformOrigin: "top center",
            willChange: "transform, height, opacity",
            boxSizing: "content-box",
          }}
        >
          <div ref={measureRef}>
            <div style={{ height: triggerHeight }} aria-hidden="true" />
            <motion.div
              initial="hidden"
              animate="visible"
              exit="exit"
              variants={contentVariants}
            >
              {children}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ============================================================================
// Compound Export
// ============================================================================

export const BloomMenu = {
  Root,
  Container,
  Trigger,
  Content,
  Item,
  Portal,
  Overlay,
  SubMenu,
  SubMenuTrigger,
  SubMenuContent,
}

export {
  Root,
  Container,
  Trigger,
  Content,
  Item,
  Portal,
  Overlay,
  SubMenu,
  SubMenuTrigger,
  SubMenuContent,
}
