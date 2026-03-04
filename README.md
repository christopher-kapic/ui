# @kapic-ui — Custom shadcn Component Registry

A custom [shadcn/ui](https://ui.shadcn.com) component registry hosted on GitHub Pages.

## Usage

### Add the registry to your project

In your project's `components.json`, add the registry URL:

```json
{
  "registries": {
    "kapic-ui": {
      "url": "https://christopher-kapic.github.io/ui/r"
    }
  }
}
```

### Install components

```bash
npx shadcn@latest add kapic-ui/button
```

Or install directly via URL:

```bash
npx shadcn@latest add https://christopher-kapic.github.io/ui/r/button.json
```

## Available Components

| Component | Description |
|-----------|-------------|
| `button`  | A button component with multiple variants and sizes. |

## Adding New Components

1. Create your component in `registry/ui/your-component.tsx`
2. Add an entry to `registry.json` under `items`
3. Push to `main` — the GitHub Actions workflow builds and deploys automatically

## Local Development

```bash
npm install
npm run build
```

Built output goes to `public/r/`. Inspect `public/r/button.json` to verify the build.
