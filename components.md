# Components

Registry URL: `https://christopher-kapic.github.io/ui/r`

---

## Stepper

A tiny, themeable, dependency-free fluid stepper/progress indicator with smooth enter/exit animations and optional windowing for large step counts.

### Install

```bash
npx shadcn@latest add https://christopher-kapic.github.io/ui/r/stepper.json
```

### Usage

```tsx
import { Stepper } from "@/components/ui/stepper"
import "@/components/ui/stepper.css"

function Demo() {
  const [active, setActive] = useState(0)

  return (
    <Stepper
      count={5}
      active={active}
      onStepClick={setActive}
    />
  )
}
```

#### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `count` | `number` | — | Total number of steps |
| `active` | `number` | — | Zero-based active step index |
| `onStepClick` | `(index: number) => void` | — | Click handler |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Layout direction |
| `maxVisible` | `number` | — | Enables windowing when count exceeds this |
| `transitionDuration` | `number` | `500` | Transition duration in ms |
| `easing` | `string` | — | CSS timing function override |
| `filling` | `boolean` | — | Show fill animation on active step |
| `fillDuration` | `number` | — | Fill animation duration in ms |
| `className` | `string` | — | Additional CSS class |

#### Theming

Override CSS custom properties on `.pasito-container` or via a wrapper:

```css
.my-stepper {
  --pill-active-bg: #3b82f6;
  --pill-bg: rgba(59, 130, 246, 0.2);
  --pill-container-bg: transparent;
  --pill-container-border: transparent;
}
```

### When to use

Use the Stepper for onboarding flows, multi-step forms, carousels, or any UI that needs a compact progress indicator. It handles animated step count changes gracefully, supports vertical layout, and windows automatically when you have many steps.

---

## useAutoPlay

A React hook that adds autoplay (timer-based progression) to the Stepper component.

### Install

```bash
npx shadcn@latest add https://christopher-kapic.github.io/ui/r/use-auto-play.json
```

This automatically installs the `stepper` dependency.

### Usage

```tsx
import { Stepper } from "@/components/ui/stepper"
import "@/components/ui/stepper.css"
import { useAutoPlay } from "@/hooks/use-auto-play"

function AutoPlayDemo() {
  const [active, setActive] = useState(0)

  const { playing, toggle, filling, fillDuration } = useAutoPlay({
    count: 5,
    active,
    onStepChange: setActive,
    stepDuration: 3000,
    loop: true,
  })

  return (
    <div>
      <Stepper
        count={5}
        active={active}
        onStepClick={setActive}
        filling={filling}
        fillDuration={fillDuration}
      />
      <button onClick={toggle}>
        {playing ? "Pause" : "Play"}
      </button>
    </div>
  )
}
```

### When to use

Use this alongside the Stepper when you want automatic step progression — image carousels, testimonial rotators, or timed onboarding sequences. It provides play/pause control and a fill animation that shows time remaining on the current step.

---

## Bloom Menu

A morphing menu component with fluid spring animations. Transforms a button into an expanded menu with support for submenus, overlays, and portals.

### Install

```bash
npx shadcn@latest add https://christopher-kapic.github.io/ui/r/bloom.json
```

### Usage

```tsx
import { BloomMenu } from "@/components/ui/bloom"

function Demo() {
  return (
    <BloomMenu.Root>
      <BloomMenu.Container buttonSize={48} menuWidth={220} menuRadius={16}>
        <BloomMenu.Trigger>
          <PlusIcon />
        </BloomMenu.Trigger>
        <BloomMenu.Content>
          <BloomMenu.Item onSelect={() => console.log("Edit")}>
            Edit
          </BloomMenu.Item>
          <BloomMenu.Item onSelect={() => console.log("Share")}>
            Share
          </BloomMenu.Item>
          <BloomMenu.Item onSelect={() => console.log("Delete")}>
            Delete
          </BloomMenu.Item>
        </BloomMenu.Content>
      </BloomMenu.Container>
    </BloomMenu.Root>
  )
}
```

#### With submenus

```tsx
<BloomMenu.Root>
  <BloomMenu.Container buttonSize={48} menuWidth={240}>
    <BloomMenu.Trigger>
      <MenuIcon />
    </BloomMenu.Trigger>
    <BloomMenu.Content>
      <BloomMenu.Item onSelect={() => {}}>Profile</BloomMenu.Item>
      <BloomMenu.SubMenu id="settings">
        <BloomMenu.SubMenuTrigger>
          {(isActive) => <span>Settings {isActive ? "▾" : "▸"}</span>}
        </BloomMenu.SubMenuTrigger>
        <BloomMenu.SubMenuContent>
          <BloomMenu.Item onSelect={() => {}}>Account</BloomMenu.Item>
          <BloomMenu.Item onSelect={() => {}}>Notifications</BloomMenu.Item>
        </BloomMenu.SubMenuContent>
      </BloomMenu.SubMenu>
    </BloomMenu.Content>
  </BloomMenu.Container>
</BloomMenu.Root>
```

#### Root props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | — | Controlled open state |
| `onOpenChange` | `(open: boolean) => void` | — | Open state callback |
| `defaultOpen` | `boolean` | `false` | Initial open state (uncontrolled) |
| `direction` | `"top" \| "bottom" \| "left" \| "right"` | `"top"` | Expansion direction |
| `anchor` | `"start" \| "center" \| "end"` | `"start"` | Alignment anchor |
| `visualDuration` | `number` | `0.25` | Spring duration in seconds |
| `bounce` | `number` | `0.2` | Spring bounce factor |
| `closeOnClickOutside` | `boolean` | `true` | Close on outside click |
| `closeOnEscape` | `boolean` | `true` | Close on Escape key |
| `modal` | `boolean` | `false` | Enable focus trapping |
| `animationConfig` | `DetailedAnimationConfig` | — | Fine-grained animation control |

### When to use

Use Bloom Menu for FAB-style actions, contextual menus, or any trigger that should morph into an expanded menu with spring animations. It works well for mobile-friendly action buttons, toolbar menus, and anywhere you want a polished open/close transition rather than a standard dropdown.
