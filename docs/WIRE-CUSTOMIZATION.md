در تب «بازی و صدا» بعد از تم نمایش:

```tsx
import { CardImagesPrefToggle } from '../modals/CardImagesPrefToggle';

<CardImagesPrefToggle
  enabled={Boolean(preferences.scenarioCardImagesEnabled)}
  onChange={(v) => onUpdatePreferences({ ...preferences, scenarioCardImagesEnabled: v })}
/>
```

در هدر ModeratorToolsScreen:

```tsx
<CardImagesPrefToggle compact ... />
```
